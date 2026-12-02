import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('Phase 6 Security Headers, Sanitization & OpenAPI Docs', () => {
  const app = createApp();

  it('serves OpenAPI 3.0 specification at GET /api/v1/docs.json', async () => {
    const res = await request(app).get('/api/v1/docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.info.title).toBe('ChowkConnect API');
    expect(res.body.paths).toHaveProperty('/auth/request-otp');
    expect(res.body.paths).toHaveProperty('/payments/webhook');
    expect(res.body.paths).toHaveProperty('/sos');
  });

  it('applies Helmet security headers and disables x-powered-by', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('strips MongoDB $ operators from body payloads (NoSQL injection protection)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/request-otp')
      .send({ phone: { $ne: null } });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
