import { randomBytes } from 'node:crypto';
import { RoleName } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import { patientRepository, type PatientRepository } from './patients.repository';
import type {
  CreatePatientInput,
  PatientAppointmentsQuery,
  SearchPatientsQuery,
  UpdatePatientInput,
} from './patients.types';

export class PatientService {
  constructor(private readonly repository: PatientRepository = patientRepository) {}

  private generatePatientCode(): string {
    const year = new Date().getUTCFullYear();
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return `MC-P-${year}-${suffix}`;
  }

  async registerPatient(input: CreatePatientInput, actorId: string) {
    if (input.registeredBranchId) {
      const branch = await this.repository.findActiveBranchById(input.registeredBranchId);
      if (!branch) {
        throw AppError.badRequest('Registered branch does not exist or is inactive');
      }
    }

    if (input.userId) {
      const user = await this.repository.findUserById(input.userId);
      if (!user) {
        throw AppError.badRequest('Linked user account not found or inactive');
      }
      const existingProfile = await this.repository.findByUserId(input.userId);
      if (existingProfile) {
        throw AppError.conflict('User already has a patient profile');
      }
    }

    return this.repository.create(input, this.generatePatientCode(), actorId);
  }

  async getPatientById(patientId: string) {
    const patient = await this.repository.findById(patientId);
    if (!patient) {
      throw AppError.notFound('Patient not found');
    }
    return patient;
  }

  async updatePatient(
    patientId: string,
    input: UpdatePatientInput,
    actorId: string,
    actorRole: string,
  ) {
    const existing = await this.repository.findById(patientId);
    if (!existing) {
      throw AppError.notFound('Patient not found');
    }

    // Patients cannot self-modify administrative status or registered branch.
    const sanitizedInput: UpdatePatientInput =
      actorRole === RoleName.PATIENT
        ? {
            ...input,
            registeredBranchId: undefined,
            isActive: undefined,
          }
        : input;

    if (sanitizedInput.registeredBranchId) {
      const branch = await this.repository.findActiveBranchById(sanitizedInput.registeredBranchId);
      if (!branch) {
        throw AppError.badRequest('Registered branch does not exist or is inactive');
      }
    }

    return this.repository.update(patientId, sanitizedInput, actorId);
  }

  async searchPatients(query: SearchPatientsQuery) {
    const { items, total } = await this.repository.search(query);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getPatientAppointments(patientId: string, query: PatientAppointmentsQuery) {
    const existing = await this.repository.findById(patientId);
    if (!existing) {
      throw AppError.notFound('Patient not found');
    }

    const { items, total } = await this.repository.findAppointments(patientId, query);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}

export const patientService = new PatientService();
