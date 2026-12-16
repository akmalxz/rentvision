import json, sys, pathlib

before = pathlib.Path("before")
after  = pathlib.Path("after")

before_files = {p.name for p in before.glob("*.json")}
after_files  = {p.name for p in after.glob("*.json")}

only_before = before_files - after_files
only_after  = after_files - before_files
if only_before:
    print("Files missing from after:", sorted(only_before)); sys.exit(1)
if only_after:
    print("Files only in after:", sorted(only_after)); sys.exit(1)

def diff_json(a, b, path=""):
    """Return list of (path, before_value, after_value) for every difference."""
    out = []
    if type(a) != type(b):
        return [(path, a, b)]
    if isinstance(a, dict):
        for k in sorted(set(a) | set(b)):
            out += diff_json(a.get(k, "<missing>"), b.get(k, "<missing>"), f"{path}.{k}")
    elif isinstance(a, list):
        if len(a) != len(b):
            out.append((f"{path} (length)", len(a), len(b)))
        for i, (x, y) in enumerate(zip(a, b)):
            out += diff_json(x, y, f"{path}[{i}]")
    else:
        # For floats, allow a tiny epsilon to avoid 1-ULP noise
        if isinstance(a, float) and isinstance(b, float):
            if abs(a - b) > 1e-9:
                out.append((path, a, b))
        elif a != b:
            out.append((path, a, b))
    return out

total_diffs = 0
for name in sorted(before_files):
    a = json.loads((before / name).read_text())
    b = json.loads((after  / name).read_text())
    d = diff_json(a, b, path=name)
    if d:
        print(f"\n=== {name}: {len(d)} difference(s) ===")
        for p, x, y in d[:50]:
            print(f"  {p}\n    before: {x!r}\n    after:  {y!r}")
        total_diffs += len(d)

if total_diffs == 0:
    print("PASS — before/after snapshots are identical in every file.")
else:
    print(f"\nFAIL — {total_diffs} total differences across {len(before_files)} files.")
    sys.exit(1)