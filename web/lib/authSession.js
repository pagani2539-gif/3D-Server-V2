export const AUTH_TOKEN_KEY = '3d-scanner-token';

export function decodeJwtPayload(token) {
  try {
    const encoded = String(token || '').replace(/^Bearer\s+/i, '').split('.')[1];
    if (!encoded || typeof globalThis.atob !== 'function') return null;
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(encoded.length / 4) * 4, '=');
    return JSON.parse(decodeURIComponent(Array.from(globalThis.atob(normalized), (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`).join('')));
  } catch (_error) {
    return null;
  }
}

export function tokenRequiresPasswordChange(token) {
  return decodeJwtPayload(token)?.mustChangePassword === true;
}

export function isTokenExpired(token, now = Date.now()) {
  const payload = decodeJwtPayload(token);
  return Number.isFinite(Number(payload?.exp)) && Number(payload.exp) * 1000 <= now + 30000;
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
}

export function getStoredToken() {
  if (typeof window === 'undefined') return '';
  const stores = [window.localStorage, window.sessionStorage];
  for (const storage of stores) {
    const token = storage.getItem(AUTH_TOKEN_KEY) || '';
    if (!token) continue;
    if (!isTokenExpired(token)) return token;
    storage.removeItem(AUTH_TOKEN_KEY);
  }
  return '';
}

export function storeAuthToken(token, remember) {
  clearAuthSession();
  const storage = remember ? window.localStorage : window.sessionStorage;
  storage.setItem(AUTH_TOKEN_KEY, token);
}

export function notifyAuthExpired() {
  clearAuthSession();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('3d-auth-expired'));
}
