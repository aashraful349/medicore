import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import * as database from '../src/config/database';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt';

describe('Health endpoint', () => {
  it('returns 200 and connected database status when DB is reachable', async () => {
    vi.spyOn(database, 'checkDatabaseConnection').mockResolvedValueOnce(true);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.service).toBe('medicore-server');
    expect(response.body.data.checks.database).toBe('connected');
  });

  it('returns 503 and degraded status when DB is unreachable', async () => {
    vi.spyOn(database, 'checkDatabaseConnection').mockResolvedValueOnce(false);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('degraded');
    expect(response.body.data.checks.database).toBe('disconnected');
  });

  it('skips database check when checkDb=false', async () => {
    const spy = vi.spyOn(database, 'checkDatabaseConnection');

    const response = await request(app).get('/api/v1/health?checkDb=false');

    expect(response.status).toBe(200);
    expect(response.body.data.checks.database).toBe('skipped');
    expect(spy).not.toHaveBeenCalled();
  });

  it('returns 400 when checkDb query parameter is invalid', async () => {
    const response = await request(app).get('/api/v1/health?checkDb=invalid');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.code).toBe('BAD_REQUEST');
    expect(Array.isArray(response.body.errors)).toBe(true);
  });
});

describe('Middleware behavior', () => {
  it('returns structured 404 for unknown routes', async () => {
    const response = await request(app).get('/api/v1/non-existent-route');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.code).toBe('NOT_FOUND');
    expect(response.body.message).toContain('/api/v1/non-existent-route');
    expect(response.body.requestId).toBeDefined();
  });

  it('returns 400 for malformed JSON body', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"invalid": json}');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.code).toBe('INVALID_JSON');
  });

  it('allows configured CORS origin', async () => {
    vi.spyOn(database, 'checkDatabaseConnection').mockResolvedValueOnce(true);

    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('rejects disallowed CORS origin', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://malicious.example.com');

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.code).toBe('FORBIDDEN');
  });
});

describe('JWT utilities', () => {
  it('signs and verifies an access token payload', () => {
    const token = signAccessToken({
      sub: 'user-123',
      role: 'DOCTOR',
      email: 'doctor@medicore.local',
    });

    const decoded = verifyAccessToken(token);

    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe('DOCTOR');
    expect(decoded.email).toBe('doctor@medicore.local');
  });

  it('throws on invalid access token', () => {
    expect(() => verifyAccessToken('not-a-valid-token')).toThrow('Invalid or expired access token');
  });
});
