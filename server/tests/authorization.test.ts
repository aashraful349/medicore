import { RoleName } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const BRANCH_NORTH_ID = '22222222-2222-4222-8222-222222222222';
const BRANCH_REVOKED_ID = '33333333-3333-4333-8333-333333333333';

const DOCTOR_USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PATIENT_USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_PATIENT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ADMIN_USER_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const branchAccessTable = [
  {
    userId: DOCTOR_USER_ID,
    branchId: BRANCH_HQ_ID,
    revokedAt: null,
    branch: { isActive: true },
  },
  {
    userId: DOCTOR_USER_ID,
    branchId: BRANCH_REVOKED_ID,
    revokedAt: new Date('2026-12-01T00:00:00.000Z'),
    branch: { isActive: true },
  },
];

vi.mock('../src/config/database', () => ({
  prisma: {
    userBranchAccess: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { userId_branchId: { userId: string; branchId: string } };
        }) => {
          const match = branchAccessTable.find(
            (row) =>
              row.userId === where.userId_branchId.userId &&
              row.branchId === where.userId_branchId.branchId,
          );
          return match ?? null;
        },
      ),
    },
  },
  checkDatabaseConnection: vi.fn(async () => true),
}));

import {
  authenticate,
  authorize,
  requireBranchAccess,
  requireSelfOrRoles,
} from '../src/middleware/auth.middleware';
import { errorHandler } from '../src/middleware/error.middleware';
import { signAccessToken } from '../src/utils/jwt';

function buildProtectedTestApp() {
  const testApp = express();
  testApp.use(express.json());

  // Role-restricted route (only DOCTOR and LAB_REVIEWER)
  testApp.get(
    '/clinical-only',
    authenticate,
    authorize(RoleName.DOCTOR, RoleName.LAB_REVIEWER),
    (_req, res) => {
      res.status(200).json({ success: true });
    },
  );

  // Branch-restricted route
  testApp.get(
    '/branches/:branchId/queue',
    authenticate,
    authorize(RoleName.DOCTOR, RoleName.RECEPTIONIST, RoleName.ADMIN),
    requireBranchAccess({ source: 'params', field: 'branchId' }),
    (req, res) => {
      res.status(200).json({ success: true, branchId: req.branchId });
    },
  );

  // Resource-level authorization route (patient owns their record, or DOCTOR/ADMIN)
  testApp.get(
    '/patients/:userId/records',
    authenticate,
    requireSelfOrRoles(
      (req) => (typeof req.params['userId'] === 'string' ? req.params['userId'] : null),
      RoleName.DOCTOR,
      RoleName.ADMIN,
    ),
    (_req, res) => {
      res.status(200).json({ success: true });
    },
  );

  testApp.use(errorHandler);
  return testApp;
}

describe('Authorization Middleware (RBAC, Branch, Resource)', () => {
  const testApp = buildProtectedTestApp();

  const doctorToken = signAccessToken({ sub: DOCTOR_USER_ID, role: RoleName.DOCTOR });
  const patientToken = signAccessToken({ sub: PATIENT_USER_ID, role: RoleName.PATIENT });
  const adminToken = signAccessToken({ sub: ADMIN_USER_ID, role: RoleName.ADMIN });

  it('enforces role restrictions across endpoints', async () => {
    const allowed = await request(testApp)
      .get('/clinical-only')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(allowed.status).toBe(200);

    const forbidden = await request(testApp)
      .get('/clinical-only')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');
  });

  it('allows access to assigned active branch and denies unassigned or revoked branches', async () => {
    const assigned = await request(testApp)
      .get(`/branches/${BRANCH_HQ_ID}/queue`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(assigned.status).toBe(200);
    expect(assigned.body.branchId).toBe(BRANCH_HQ_ID);

    const unassigned = await request(testApp)
      .get(`/branches/${BRANCH_NORTH_ID}/queue`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(unassigned.status).toBe(403);
    expect(unassigned.body.message).toContain('branch');

    const revoked = await request(testApp)
      .get(`/branches/${BRANCH_REVOKED_ID}/queue`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(revoked.status).toBe(403);

    const invalidId = await request(testApp)
      .get('/branches/not-a-uuid/queue')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(invalidId.status).toBe(400);
  });

  it('allows ADMIN to bypass branch-level restriction', async () => {
    const adminAccess = await request(testApp)
      .get(`/branches/${BRANCH_NORTH_ID}/queue`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminAccess.status).toBe(200);
    expect(adminAccess.body.branchId).toBe(BRANCH_NORTH_ID);
  });

  it('enforces resource-level ownership for patients while allowing privileged roles', async () => {
    const ownRecord = await request(testApp)
      .get(`/patients/${PATIENT_USER_ID}/records`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(ownRecord.status).toBe(200);

    const otherRecord = await request(testApp)
      .get(`/patients/${OTHER_PATIENT_ID}/records`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(otherRecord.status).toBe(403);

    const doctorAccess = await request(testApp)
      .get(`/patients/${OTHER_PATIENT_ID}/records`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(doctorAccess.status).toBe(200);
  });
});
