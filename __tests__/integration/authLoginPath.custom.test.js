// Custom admin login path (Backlog Item #10): env must be set BEFORE app import
// because auth routes are registered at module load time.
process.env.ADMIN_LOGIN_PATH = '/portal-internal/masuk';

import { describe, it, expect } from '@jest/globals';
import request from 'supertest';

const { default: app } = await import('../../src/app.js');

describe('Custom admin login path (ADMIN_LOGIN_PATH set)', () => {
  it('serves the login form at the custom path (200)', async () => {
    const res = await request(app).get('/portal-internal/masuk');
    expect(res.status).toBe(200);
    expect(res.text).toContain('action="/portal-internal/masuk"');
    expect(res.text).toContain('name="username"');
    expect(res.text).toContain('name="password"');
  });

  it('redirects GET /login to the homepage (302)', async () => {
    const res = await request(app).get('/login');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');
  });

  it('redirects POST /login to the homepage (302)', async () => {
    const res = await request(app)
      .post('/login')
      .type('form')
      .send({ username: 'x', password: 'y' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');
  });

  it('robots.txt disallows the custom login path', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Disallow: /portal-internal/masuk');
  });
});
