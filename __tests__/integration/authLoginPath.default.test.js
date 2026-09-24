// Default login path behaviour (Backlog Item #10 regression guard):
// without ADMIN_LOGIN_PATH everything must work exactly as before.
delete process.env.ADMIN_LOGIN_PATH;

import { describe, it, expect } from '@jest/globals';
import request from 'supertest';

const { default: app } = await import('../../src/app.js');

describe('Default admin login path (ADMIN_LOGIN_PATH unset)', () => {
  it('serves the login form at /login (200)', async () => {
    const res = await request(app).get('/login');
    expect(res.status).toBe(200);
    expect(res.text).toContain('action="/login"');
    expect(res.text).toContain('name="username"');
    expect(res.text).toContain('name="password"');
  });

  it('returns 404 for an unconfigured custom path', async () => {
    const res = await request(app).get('/portal-internal/masuk');
    expect(res.status).toBe(404);
  });

  it('robots.txt disallows the default /login path', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Disallow: /login');
  });
});
