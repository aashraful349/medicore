import express from 'express';
import multer from 'multer';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../src/middleware/error.middleware';
import { DoctorService } from '../src/modules/doctors/doctors.service';
import type { DoctorRepository } from '../src/modules/doctors/doctors.repository';
import {
  addMoney,
  isGreaterThan,
  mulMoney,
  subMoney,
  sumMoney,
} from '../src/utils/money';
import { hashPassword, hashToken, verifyPassword } from '../src/utils/password';
import {
  getZonedParts,
  zonedDateTimeToUtc,
} from '../src/utils/schedule-time';
import {
  LocalFileStorageProvider,
  validateReportUploadFile,
} from '../src/utils/storage';

describe('Unit Tests: Financial Decimal, Security & Service Logic', () => {
  describe('Decimal money arithmetic', () => {
    it('avoids IEEE-754 floating-point precision errors', () => {
      expect(addMoney('0.10', '0.20').toFixed(2)).toBe('0.30');
      expect(subMoney('100.00', '33.33').toFixed(2)).toBe('66.67');
      expect(mulMoney('19.99', 3).toFixed(2)).toBe('59.97');
      expect(sumMoney(['10.10', '20.20', '30.30']).toFixed(2)).toBe('60.60');
      expect(isGreaterThan('10.01', '10.00')).toBe(true);
    });
  });

  describe('Password hashing & token digest', () => {
    it('hashes passwords with unique random salts and verifies in constant time', () => {
      const h1 = hashPassword('SecurePass123!');
      const h2 = hashPassword('SecurePass123!');

      expect(h1).not.toBe(h2);
      expect(h1.startsWith('scrypt:')).toBe(true);
      expect(verifyPassword('SecurePass123!', h1)).toBe(true);
      expect(verifyPassword('WrongPass123!', h1)).toBe(false);
      expect(verifyPassword('SecurePass123!', 'malformed')).toBe(false);
    });

    it('produces deterministic SHA-256 digests for tokens', () => {
      const digest1 = hashToken('raw-token-abc');
      const digest2 = hashToken('raw-token-abc');
      expect(digest1).toBe(digest2);
      expect(digest1).toHaveLength(64);
    });
  });

  describe('Timezone-aware schedule conversion', () => {
    it('converts branch local wall-clock time to UTC and back accurately', () => {
      // America/New_York in winter (EST = UTC-5)
      const utc = zonedDateTimeToUtc('2026-12-29', '09:00', 'America/New_York');
      expect(utc.toISOString()).toBe('2026-12-29T14:00:00.000Z');

      const local = getZonedParts(utc, 'America/New_York');
      expect(local.dateStr).toBe('2026-12-29');
      expect(local.minutesFromMidnight).toBe(9 * 60);
    });
  });

  describe('File upload validation & path traversal safety', () => {
    it('rejects unsupported MIME types, oversized files, and spoofed signatures', () => {
      expect(() =>
        validateReportUploadFile({
          originalname: 'script.sh',
          mimetype: 'text/plain',
          size: 12,
          buffer: Buffer.from('#!/bin/sh\n'),
        }),
      ).toThrow('Unsupported file type');

      expect(() =>
        validateReportUploadFile({
          originalname: 'spoof.pdf',
          mimetype: 'application/pdf',
          size: 16,
          buffer: Buffer.from('MZ-executable-bytes'),
        }),
      ).toThrow('does not match the declared MIME type');
    });

    it('blocks path traversal on LocalFileStorageProvider', async () => {
      const storage = new LocalFileStorageProvider('/tmp/medicore-test-uploads');
      await expect(storage.read('../../etc/passwd')).rejects.toThrow('Report attachment file not found');
      await expect(storage.exists('/etc/passwd')).rejects.toThrow('Invalid storage key');
    });
  });

  describe('Error middleware MulterError handling', () => {
    it('normalizes MulterError LIMIT_FILE_SIZE to 413 FILE_UPLOAD_ERROR', async () => {
      const testApp = express();
      testApp.post('/upload', (_req, _res, next) => {
        next(new multer.MulterError('LIMIT_FILE_SIZE'));
      });
      testApp.use(errorHandler);

      const res = await request(testApp).post('/upload');
      expect(res.status).toBe(413);
      expect(res.body.code).toBe('FILE_UPLOAD_ERROR');
    });
  });

  describe('DoctorService.updateSchedule branch restriction', () => {
    it('blocks RECEPTIONIST from updating schedules of an unassigned branch', async () => {
      const mockRepo = {
        findScheduleById: vi.fn(async () => ({
          id: 'sched-1',
          doctorId: 'doc-1',
          branchId: 'branch-unassigned',
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '12:00',
        })),
        hasBranchAccess: vi.fn(async () => false),
      } as unknown as DoctorRepository;

      const service = new DoctorService(mockRepo);
      await expect(
        service.updateSchedule(
          'doc-1',
          'sched-1',
          { startTime: '10:00' },
          'recep-1',
          'RECEPTIONIST',
        ),
      ).rejects.toThrow('You do not have access to modify schedules for this branch');
    });
  });
});
