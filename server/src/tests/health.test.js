import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('ChowkConnect API Foundation (Phase 1)', () => {
  const app = createApp();

  it('GET / returns service metadata', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('ChowkConnect API');
    expect(res.body.version).toBe('v1');
  });

  it('GET /api/v1/health returns liveness status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('chowkconnect-api');
  });

  it('GET /api/v1/health/ready reports dependency status without crashing', async () => {
    const res = await request(app).get('/api/v1/health/ready');
    expect([200, 503]).toContain(res.statusCode);
    expect(res.body.data.dependencies).toHaveProperty('mongodb');
    expect(res.body.data.dependencies).toHaveProperty('redis');
    expect(res.body.data.dependencies).toHaveProperty('integrations');
  });

  it('returns 404 JSON error on unknown route', async () => {
    const res = await request(app).get('/api/v1/non-existent');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
  });
});
