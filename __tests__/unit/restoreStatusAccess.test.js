import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import crypto from 'crypto';
import { restoreStatusAccess, activeRestores } from '../../src/controllers/restoreController.js';

describe('restoreStatusAccess middleware', () => {
  const testRestoreId = 'restore-test-12345';
  const validStatusToken = crypto.randomBytes(24).toString('base64url');

  let req;
  let res;
  let next;

  beforeEach(() => {
    // Reset activeRestores
    activeRestores.clear();

    // Register active restore with valid token
    activeRestores.set(testRestoreId, {
      backupId: 'backup-001',
      status: 'IN_PROGRESS',
      statusToken: validStatusToken,
    });

    req = {
      params: { id: testRestoreId },
      query: {},
      isAuthenticated: jest.fn().mockReturnValue(false),
      user: null,
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      redirect: jest.fn().mockReturnThis(),
    };

    next = jest.fn();
  });

  afterEach(() => {
    activeRestores.clear();
  });

  describe('1. Super Admin Session Path', () => {
    test('allows access if session user is SUPER_ADMIN even without statusToken', () => {
      req.isAuthenticated.mockReturnValue(true);
      req.user = { id: 1, role: 'SUPER_ADMIN' };

      restoreStatusAccess(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
    });

    test('rejects access if session user is not SUPER_ADMIN and no valid token provided', () => {
      req.isAuthenticated.mockReturnValue(true);
      req.user = { id: 2, role: 'ADMIN' }; // regular admin, not super admin

      restoreStatusAccess(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
      expect(res.redirect).not.toHaveBeenCalled();
    });
  });

  describe('2. In-Memory statusToken Path', () => {
    test('allows access when valid statusToken matches active restore entry without session', () => {
      req.isAuthenticated.mockReturnValue(false);
      req.user = null;
      req.query = { statusToken: validStatusToken };

      restoreStatusAccess(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
    });

    test('allows access when req.isAuthenticated is undefined (e.g., session middleware bypassed)', () => {
      delete req.isAuthenticated;
      req.user = null;
      req.query = { statusToken: validStatusToken };

      restoreStatusAccess(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });

  describe('3. Unauthorized & Error Cases (Must return 401 JSON without redirect)', () => {
    test('returns 401 JSON when statusToken is missing in query', () => {
      req.query = {};

      restoreStatusAccess(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
      expect(res.redirect).not.toHaveBeenCalled();
    });

    test('returns 401 JSON when restoreId is not found in activeRestores', () => {
      req.params = { id: 'non-existent-restore' };
      req.query = { statusToken: validStatusToken };

      restoreStatusAccess(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
      expect(res.redirect).not.toHaveBeenCalled();
    });

    test('returns 401 JSON when restore entry exists but has no statusToken', () => {
      activeRestores.set('no-token-restore', {
        backupId: 'backup-002',
        status: 'IN_PROGRESS',
      });
      req.params = { id: 'no-token-restore' };
      req.query = { statusToken: validStatusToken };

      restoreStatusAccess(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
      expect(res.redirect).not.toHaveBeenCalled();
    });

    test('returns 401 JSON when token has matching length but different content', () => {
      // Same length as validStatusToken, but corrupted characters
      const wrongToken = validStatusToken.slice(0, -1) + (validStatusToken.endsWith('a') ? 'b' : 'a');
      expect(wrongToken.length).toBe(validStatusToken.length);

      req.query = { statusToken: wrongToken };

      restoreStatusAccess(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
      expect(res.redirect).not.toHaveBeenCalled();
    });

    test('returns 401 JSON safely without crash when token length differs', () => {
      const shorterToken = validStatusToken.slice(0, 10);
      req.query = { statusToken: shorterToken };

      expect(() => {
        restoreStatusAccess(req, res, next);
      }).not.toThrow();

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
      expect(res.redirect).not.toHaveBeenCalled();

      const longerToken = validStatusToken + 'extra-chars-123456';
      req.query = { statusToken: longerToken };

      expect(() => {
        restoreStatusAccess(req, res, next);
      }).not.toThrow();

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Unauthorized' });
    });

    test('handles non-string statusToken safely (arrays, objects, numbers)', () => {
      req.query = { statusToken: ['token1', 'token2'] };
      restoreStatusAccess(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);

      req.query = { statusToken: { value: validStatusToken } };
      restoreStatusAccess(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);

      req.query = { statusToken: 12345 };
      restoreStatusAccess(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);

      expect(next).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
    });
  });
});
