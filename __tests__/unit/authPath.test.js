import { describe, it, expect, afterEach } from '@jest/globals';
import { resolveLoginPath, getLoginPath } from '../../src/config/authPath.js';

describe('authPath config (Backlog Item #10)', () => {
  afterEach(() => {
    delete process.env.ADMIN_LOGIN_PATH;
  });

  describe('resolveLoginPath', () => {
    it('falls back to /login when unset, empty, or whitespace', () => {
      expect(resolveLoginPath(undefined)).toBe('/login');
      expect(resolveLoginPath('')).toBe('/login');
      expect(resolveLoginPath('   ')).toBe('/login');
    });

    it('returns /login when explicitly set to /login', () => {
      expect(resolveLoginPath('/login')).toBe('/login');
    });

    it('accepts and normalizes a valid custom path', () => {
      expect(resolveLoginPath('/portal-internal/masuk')).toBe('/portal-internal/masuk');
      expect(resolveLoginPath('/portal-internal/masuk/')).toBe('/portal-internal/masuk');
      expect(resolveLoginPath('  /admin_gate-01  ')).toBe('/admin_gate-01');
    });

    it('rejects root path and values without leading slash', () => {
      expect(resolveLoginPath('/')).toBe('/login');
      expect(resolveLoginPath('portal-internal/masuk')).toBe('/login');
    });

    it('rejects paths with unsafe characters', () => {
      expect(resolveLoginPath('/login?debug=1')).toBe('/login');
      expect(resolveLoginPath('/portal internal')).toBe('/login');
      expect(resolveLoginPath('/..\\admin')).toBe('/login');
      expect(resolveLoginPath('https://evil.example/login')).toBe('/login');
    });
  });

  describe('getLoginPath', () => {
    it('reads ADMIN_LOGIN_PATH from the environment', () => {
      process.env.ADMIN_LOGIN_PATH = '/portal-internal/masuk';
      expect(getLoginPath()).toBe('/portal-internal/masuk');
    });

    it('defaults to /login when ADMIN_LOGIN_PATH is not set', () => {
      delete process.env.ADMIN_LOGIN_PATH;
      expect(getLoginPath()).toBe('/login');
    });
  });
});
