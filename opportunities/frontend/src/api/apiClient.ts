export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;
  constructor(status: number, data: unknown, message?: string) {
    super(message ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// ── Cookie helpers (port-isolated: gile_public_* for this portal) ────

const _MAX_AGE = 30 * 24 * 3600;

function _setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; SameSite=Lax; max-age=${_MAX_AGE}`;
}
function _getCookie(name: string): string {
  const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : '';
}
function _delCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0`;
}

// ── Token storage helpers ────────────────────────────────────────────

export const tokens = {
  getAccess:  (): string => _getCookie('gile_public_access'),
  getRefresh: (): string => _getCookie('gile_public_refresh'),
  setAccess:  (t: string) => _setCookie('gile_public_access', t),
  set: (a: string, r: string) => {
    _setCookie('gile_public_access', a);
    _setCookie('gile_public_refresh', r);
  },
  clear: () => {
    _delCookie('gile_public_access');
    _delCookie('gile_public_refresh');
  },
  isExpired: (token: string): boolean => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 < Date.now() + 30_000; // 30s buffer
    } catch { return true; }
  },
  decode: (token: string): Record<string, unknown> | null => {
    try { return JSON.parse(atob(token.split('.')[1])); }
    catch { return null; }
  },
};

// ── Token refresh (de-duplicated) ────────────────────────────────────

let _refreshPromise: Promise<string> | null = null;

async function _doRefresh(): Promise<string> {
  const refresh = tokens.getRefresh();
  if (!refresh) throw new Error('No refresh token');
  const res = await fetch('/api/auth/token/refresh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) {
    tokens.clear();
    window.location.href = '/login';
    throw new Error('Session expired');
  }
  const data = await res.json();
  if (data.refresh) tokens.set(data.access, data.refresh);
  else tokens.setAccess(data.access);
  return data.access;
}

export function refreshAccessToken(): Promise<string> {
  if (!_refreshPromise) {
    _refreshPromise = _doRefresh().finally(() => { _refreshPromise = null; });
  }
  return _refreshPromise;
}

// ── Core request function ────────────────────────────────────────────

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function request<T>(method: HttpMethod, path: string, body?: unknown): Promise<T> {
  let accessToken = tokens.getAccess();

  // Proactively refresh when close to expiry
  if (accessToken && tokens.isExpired(accessToken)) {
    try { accessToken = await refreshAccessToken(); }
    catch { /* redirect already handled in _doRefresh */ }
  }

  const headers: Record<string, string> = { 'Accept': 'application/json' };
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;

  let init: RequestInit = { method, headers };

  if (body instanceof FormData) {
    init = { ...init, body };
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init = { ...init, body: JSON.stringify(body) };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  init = { ...init, signal: controller.signal };

  let res: Response;
  try {
    res = await fetch(path, init);
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(0, null, 'Request timed out. Check your connection and try again.');
    }
    throw new ApiError(0, null, 'Network error. Check your connection and try again.');
  }
  clearTimeout(timeout);

  // 401 mid-flight → try one refresh then retry
  if (res.status === 401 && tokens.getRefresh()) {
    try {
      const newToken = await refreshAccessToken();
      headers['Authorization'] = `Bearer ${newToken}`;
      const retryController = new AbortController();
      const retryTimeout = setTimeout(() => retryController.abort(), 20_000);
      try {
        res = await fetch(path, { ...init, headers, signal: retryController.signal });
      } finally {
        clearTimeout(retryTimeout);
      }
    } catch {
      throw new ApiError(401, null, 'Your session has expired. Please sign in again.');
    }
  }

  if (res.status === 204) return undefined as unknown as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      res.status === 400 ? ((data as Record<string, unknown>)?.detail as string) || 'Invalid request. Please check your input.' :
      res.status === 401 ? 'Your session has expired. Please sign in again.' :
      res.status === 403 ? 'You don\'t have permission to do that.' :
      res.status === 404 ? 'The requested resource was not found.' :
      res.status >= 500  ? 'A server error occurred. Please try again later.' :
      `Request failed (${res.status})`;
    throw new ApiError(res.status, data, msg);
  }
  return data as T;
}

// ── Public API ───────────────────────────────────────────────────────

const apiClient = {
  get:      <T>(path: string)                => request<T>('GET', path),
  post:     <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch:    <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete:   <T = void>(path: string)         => request<T>('DELETE', path),
  postForm: <T>(path: string, fd: FormData)  => request<T>('POST', path, fd),
  patchForm:<T>(path: string, fd: FormData)  => request<T>('PATCH', path, fd),

  // No-op — kept so existing call sites don't need changes.
  // CSRF is no longer needed; JWT Bearer replaces cookie auth.
  async initCsrf() {},
};

export default apiClient;
