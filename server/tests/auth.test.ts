import { RoleName } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory store backing the Prisma mock so AuthRepository, AuthService,
// AuthController, cookies, Zod validation, and JWT all execute real code.
const store = vi.hoisted(() => ({
  users: [] as Array<{
    id: string;
    roleId: string;
    email: string;
    phone: string | null;
    passwordHash: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    emailVerifiedAt: Date | null;
    lastLoginAt: Date | null;
    deletedAt: Date | null;
    patientProfile: { id: string } | null;
    doctorProfile: { id: string } | null;
    branchAccess: Array<{
      isPrimary: boolean;
      revokedAt: Date | null;
      branch: { id: string; code: string; name: string; isActive: boolean };
    }>;
  }>,
  roles: [
    { id: 'role-patient', name: 'PATIENT' as RoleName },
    { id: 'role-doctor', name: 'DOCTOR' as RoleName },
    { id: 'role-admin', name: 'ADMIN' as RoleName },
  ],
  refreshTokens: [] as Array<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
    replacedByTokenId: string | null;
    ipAddress?: string;
    userAgent?: string;
  }>,
  auditLogs: [] as Array<Record<string, unknown>>,
  idSeq: 1,
}));

function buildUserInclude(user: (typeof store.users)[number]) {
  const role = store.roles.find((r) => r.id === user.roleId)!;
  return {
    ...user,
    role: { name: role.name },
    branchAccess: user.branchAccess
      .filter((a) => a.revokedAt === null && a.branch.isActive)
      .map((a) => ({
        isPrimary: a.isPrimary,
        branch: {
          id: a.branch.id,
          code: a.branch.code,
          name: a.branch.name,
        },
      })),
  };
}

vi.mock('../src/config/database', () => {
  const prismaMock = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string; phone?: string } }) => {
        const user = store.users.find(
          (u) =>
            (where.id && u.id === where.id) ||
            (where.email && u.email === where.email) ||
            (where.phone && u.phone === where.phone),
        );
        return user ? buildUserInclude(user) : null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = `00000000-0000-4000-8000-${String(store.idSeq++).padStart(12, '0')}`;
        const roleConnect = data.role as { connect: { id: string } };
        const patientCreate = data.patientProfile as { create: Record<string, unknown> } | undefined;
        const user = {
          id,
          roleId: roleConnect.connect.id,
          email: data.email as string,
          phone: (data.phone as string | undefined) ?? null,
          passwordHash: data.passwordHash as string,
          firstName: data.firstName as string,
          lastName: data.lastName as string,
          isActive: true,
          emailVerifiedAt: null,
          lastLoginAt: null,
          deletedAt: null,
          patientProfile: patientCreate ? { id: `patient-${id}` } : null,
          doctorProfile: null,
          branchAccess: [],
        };
        store.users.push(user);
        return buildUserInclude(user);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const user = store.users.find((u) => u.id === where.id);
        if (!user) throw new Error('User not found');
        Object.assign(user, data);
        return buildUserInclude(user);
      }),
    },
    role: {
      findUnique: vi.fn(async ({ where }: { where: { name: RoleName } }) => {
        return store.roles.find((r) => r.name === where.name) ?? null;
      }),
    },
    branch: {
      findFirst: vi.fn(async () => null),
    },
    refreshToken: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const record = {
          id: `rt-${store.idSeq++}`,
          userId: data.userId as string,
          tokenHash: data.tokenHash as string,
          expiresAt: data.expiresAt as Date,
          revokedAt: null,
          replacedByTokenId: null,
        };
        store.refreshTokens.push(record);
        return record;
      }),
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
        const token = store.refreshTokens.find((t) => t.tokenHash === where.tokenHash);
        if (!token) return null;
        const user = store.users.find((u) => u.id === token.userId);
        if (!user) return null;
        return {
          ...token,
          user: buildUserInclude(user),
        };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const token = store.refreshTokens.find((t) => t.id === where.id);
        if (!token) throw new Error('Token not found');
        Object.assign(token, data);
        return token;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { tokenHash?: string; userId?: string; revokedAt?: null }; data: Record<string, unknown> }) => {
        let count = 0;
        for (const token of store.refreshTokens) {
          const matchesHash = !where.tokenHash || token.tokenHash === where.tokenHash;
          const matchesUser = !where.userId || token.userId === where.userId;
          const matchesRevoked = where.revokedAt === undefined || token.revokedAt === null;
          if (matchesHash && matchesUser && matchesRevoked) {
            Object.assign(token, data);
            count += 1;
          }
        }
        return { count };
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        store.auditLogs.push(data);
        return data;
      }),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prismaMock)),
  };

  return {
    prisma: prismaMock,
    checkDatabaseConnection: vi.fn(async () => true),
  };
});

import { app } from '../src/app';
import { env } from '../src/config/env';

function extractRefreshCookie(setCookieHeader: string[] | string | undefined): string {
  const cookies = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  const refreshCookie = cookies.find((c) => c.startsWith('medicore_refresh_token='));
  if (!refreshCookie) {
    throw new Error('Refresh cookie not found in Set-Cookie header');
  }
  return refreshCookie.split(';')[0]!;
}

describe('Authentication API (/api/v1/auth)', () => {
  beforeEach(() => {
    store.users = [];
    store.refreshTokens = [];
    store.auditLogs = [];
    store.idSeq = 1;
  });

  const validRegistrationPayload = {
    email: 'jane.doe@example.com',
    password: 'Password123!',
    firstName: 'Jane',
    lastName: 'Doe',
    phone: '+1-617-555-9001',
    dateOfBirth: '1990-05-15',
    gender: 'FEMALE',
    role: 'ADMIN', // Should be ignored; server must force PATIENT
  };

  it('registers a patient, forces PATIENT role, sets HTTP-only cookie, and omits passwordHash', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistrationPayload);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.accessToken).toBeTypeOf('string');
    expect(response.body.data.user.email).toBe('jane.doe@example.com');
    expect(response.body.data.user.role).toBe('PATIENT');
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.user.patientId).toBeTruthy();

    const setCookie = response.headers['set-cookie'] as unknown as string[] | undefined;
    expect(setCookie?.some((c) => c.includes('medicore_refresh_token=') && c.includes('HttpOnly'))).toBe(true);
    expect(store.refreshTokens).toHaveLength(1);
  });

  it('rejects duplicate registration with 409 CONFLICT', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistrationPayload);

    const duplicate = await request(app)
      .post('/api/v1/auth/register')
      .send({
        ...validRegistrationPayload,
        phone: '+1-617-555-9002',
      });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.success).toBe(false);
    expect(duplicate.body.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials and returns access token + refresh cookie', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistrationPayload);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'jane.doe@example.com', password: 'Password123!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTypeOf('string');
    expect(loginRes.body.data.user.email).toBe('jane.doe@example.com');
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();
    expect(extractRefreshCookie(loginRes.headers['set-cookie'])).toContain('medicore_refresh_token=');
  });

  it('rejects invalid credentials with 401 UNAUTHORIZED', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistrationPayload);

    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'jane.doe@example.com', password: 'WrongPassword123' });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.code).toBe('UNAUTHORIZED');

    const unknownUser = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password123!' });

    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.code).toBe('UNAUTHORIZED');
  });

  it('rejects unauthorized access and expired access/refresh tokens consistently', async () => {
    const noAuthRes = await request(app).get('/api/v1/auth/me');
    expect(noAuthRes.status).toBe(401);
    expect(noAuthRes.body.code).toBe('UNAUTHORIZED');

    const expiredAccessToken = jwt.sign(
      { sub: 'user-1', role: 'PATIENT' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: -10 },
    );

    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredAccessToken}`);

    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.message).toBe('Access token has expired');

    const expiredRefreshToken = jwt.sign(
      { sub: 'user-1', role: 'PATIENT' },
      env.JWT_REFRESH_SECRET,
      { expiresIn: -10 },
    );

    const expiredRefreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `medicore_refresh_token=${expiredRefreshToken}`);

    expect(expiredRefreshRes.status).toBe(401);
    expect(expiredRefreshRes.body.message).toBe('Refresh token has expired');
  });

  it('rotates refresh tokens and revokes all sessions on token reuse', async () => {
    const registerRes = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistrationPayload);

    const firstCookie = extractRefreshCookie(registerRes.headers['set-cookie']);

    // Rotate once
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');
    const secondCookie = extractRefreshCookie(refreshRes.headers['set-cookie']);
    expect(secondCookie).not.toBe(firstCookie);
    expect(store.refreshTokens[0]?.revokedAt).not.toBeNull();
    expect(store.refreshTokens[0]?.replacedByTokenId).toBe(store.refreshTokens[1]?.id);

    // Replay the already-rotated firstCookie -> reuse detection revokes all sessions
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie);

    expect(replayRes.status).toBe(401);
    expect(replayRes.body.message).toContain('reuse detected');
    expect(store.refreshTokens.every((t) => t.revokedAt !== null)).toBe(true);

    // Even secondCookie is now revoked
    const afterReuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', secondCookie);

    expect(afterReuseRes.status).toBe(401);
  });

  it('revokes refresh token and clears cookie on logout', async () => {
    const registerRes = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistrationPayload);

    const refreshCookie = extractRefreshCookie(registerRes.headers['set-cookie']);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', refreshCookie);

    expect(logoutRes.status).toBe(200);
    expect(store.refreshTokens[0]?.revokedAt).not.toBeNull();

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);

    expect(refreshAfterLogout.status).toBe(401);
  });

  it('returns current user profile on GET /api/v1/auth/me', async () => {
    const registerRes = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistrationPayload);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.data.accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('jane.doe@example.com');
    expect(meRes.body.data.role).toBe('PATIENT');
    expect(meRes.body.data.passwordHash).toBeUndefined();
  });

  it('supports forgot-password and reset-password workflow', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistrationPayload);

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'jane.doe@example.com' });

    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.devResetToken as string;
    expect(resetToken).toBeTypeOf('string');

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'NewPassword456!' });

    expect(resetRes.status).toBe(200);
    expect(store.refreshTokens.every((t) => t.revokedAt !== null)).toBe(true);

    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'jane.doe@example.com', password: 'Password123!' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'jane.doe@example.com', password: 'NewPassword456!' });
    expect(newLogin.status).toBe(200);
  });
});
