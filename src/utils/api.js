import config from '../config';

export class ApiError extends Error {
  constructor(message, { status = 0, kind = 'unknown' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
  }
}

export async function apiFetch(path, { method = 'GET', body, params, timeoutMs = 20000 } = {}) {
  // Item 16.2: base URL allows both absolute (http://...) and relative (/api) values
  const url = new URL(`${config.API_URL}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) url.searchParams.set(k, v);
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = '';
      try {
        const d = (await res.json())?.detail;
        detail = typeof d === 'string' ? d : '';
      } catch { /* ignore */ }
      const message =
        res.status === 429 ? 'Too many requests. Please wait a minute and try again.' :
        res.status >= 500 ? 'The server had a problem. Please try again shortly.' :
        detail || `Request failed (${res.status}).`;
      throw new ApiError(message, { status: res.status, kind: 'http' });
    }
    try {
      return await res.json();
    } catch {
      throw new ApiError('Unexpected response from the server.', { kind: 'parse' });
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') throw new ApiError('The request timed out. Please try again.', { kind: 'timeout' });
    throw new ApiError('Cannot reach the server. Check your connection and try again.', { kind: 'network' });
  } finally {
    clearTimeout(timer);
  }
}