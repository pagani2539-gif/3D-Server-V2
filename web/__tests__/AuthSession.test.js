import {
  clearAuthSession,
  getStoredToken,
  isTokenExpired,
  storeAuthToken,
} from '../lib/authSession';

function tokenWithExpiry(exp) {
  const encode = (value) => window.btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'none' })}.${encode({ exp })}.signature`;
}

describe('authentication session storage', () => {
  beforeEach(() => clearAuthSession());

  it('removes an expired token instead of restoring it', () => {
    const token = tokenWithExpiry(Math.floor(Date.now() / 1000) - 60);
    window.localStorage.setItem('3d-scanner-token', token);

    expect(isTokenExpired(token)).toBe(true);
    expect(getStoredToken()).toBe('');
    expect(window.localStorage.getItem('3d-scanner-token')).toBeNull();
  });

  it('keeps only one selected storage location', () => {
    storeAuthToken('session-token', false);
    expect(window.sessionStorage.getItem('3d-scanner-token')).toBe('session-token');
    storeAuthToken('persistent-token', true);
    expect(window.sessionStorage.getItem('3d-scanner-token')).toBeNull();
    expect(window.localStorage.getItem('3d-scanner-token')).toBe('persistent-token');
  });
});
