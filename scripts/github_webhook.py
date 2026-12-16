"""
Lightweight GitHub Webhook listener for auto-pulling RentVision updates on push to main.

Usage:
    1. Set GITHUB_WEBHOOK_SECRET in .env (or environment variable).
    2. Start the listener:
         python scripts/github_webhook.py
    3. Expose port 9000 via a tunnel (e.g. cloudflared tunnel --url http://127.0.0.1:9000)
       and configure https://<tunnel-url>/webhook in GitHub Repo Settings -> Webhooks.
"""

import hashlib
import hmac
import json
import logging
import os
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env")
load_dotenv(REPO_ROOT / "backend" / ".env")

HOST = os.getenv("WEBHOOK_HOST", "127.0.0.1")
PORT = int(os.getenv("WEBHOOK_PORT", "9000"))
TARGET_REF = os.getenv("WEBHOOK_BRANCH_REF", "refs/heads/main")
SECRET = os.getenv("GITHUB_WEBHOOK_SECRET", "").strip()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("github-webhook")
PULL_LOCK = threading.Lock()


def verify_signature(payload_bytes: bytes, signature_header: str, secret: str) -> bool:
    """Verify GitHub's X-Hub-Signature-256 HMAC-SHA256 digest."""
    if not secret or not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(
        secret.encode("utf-8"),
        payload_bytes,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header)


def run_git_pull() -> tuple[int, str]:
    """Safely fast-forward pull origin/main if the working tree has no local changes."""
    with PULL_LOCK:
        status = subprocess.run(
            ["git", "status", "--porcelain"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
        )
        if status.returncode != 0:
            return 500, f"git status failed: {status.stderr.strip()}"
        if status.stdout.strip():
            return 409, "Skipped auto-pull: local working tree has uncommitted changes."

        pull = subprocess.run(
            ["git", "pull", "--ff-only", "origin", "main"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
        )
        if pull.returncode != 0:
            return 500, f"git pull failed: {pull.stderr.strip() or pull.stdout.strip()}"
        return 200, pull.stdout.strip() or "Already up to date."


class WebhookHandler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self._send_json(200, {"status": "ok", "secret_configured": bool(SECRET)})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/webhook":
            self._send_json(404, {"error": "Not found"})
            return

        if not SECRET:
            logger.error("GITHUB_WEBHOOK_SECRET is not set; rejecting webhook.")
            self._send_json(500, {"error": "Server webhook secret is not configured."})
            return

        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0 or length > 2_000_000:
            self._send_json(400, {"error": "Invalid Content-Length"})
            return

        raw_body = self.rfile.read(length)
        sig = self.headers.get("X-Hub-Signature-256", "")
        if not verify_signature(raw_body, sig, SECRET):
            logger.warning("Rejected webhook with invalid signature from %s", self.client_address[0])
            self._send_json(401, {"error": "Invalid signature"})
            return

        event = self.headers.get("X-GitHub-Event", "")
        if event == "ping":
            logger.info("Received GitHub ping event.")
            self._send_json(200, {"status": "pong"})
            return

        if event != "push":
            self._send_json(200, {"status": "ignored", "event": event})
            return

        try:
            data = json.loads(raw_body.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON payload"})
            return

        ref = data.get("ref", "")
        if ref != TARGET_REF:
            logger.info("Ignoring push to non-target ref: %s", ref)
            self._send_json(200, {"status": "ignored", "ref": ref})
            return

        code, message = run_git_pull()
        logger.info("Push to %s -> HTTP %s: %s", ref, code, message)
        self._send_json(code, {"status": "pulled" if code == 200 else "skipped", "detail": message})

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        # Route BaseHTTPRequestHandler default logs through our logger
        logger.debug(format, *args)


def main() -> None:
    if not SECRET:
        logger.warning("GITHUB_WEBHOOK_SECRET is empty. Set it in .env before accepting webhooks.")
    server = ThreadingHTTPServer((HOST, PORT), WebhookHandler)
    logger.info("Listening for GitHub webhooks on http://%s:%s/webhook", HOST, PORT)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down webhook listener.")
        server.server_close()


if __name__ == "__main__":
    main()
