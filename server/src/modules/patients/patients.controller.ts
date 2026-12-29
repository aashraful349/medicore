import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { patientService, type PatientService } from './patients.service';
import type {
  CreatePatientInput,
  PatientAppointmentsQuery,
  SearchPatientsQuery,
  UpdatePatientInput,
} from './patients.types';

export class PatientController {
  constructor(private readonly service: PatientService = patientService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const input = req.body as CreatePatientInput;
    const patient = await this.service.registerPatient(input, req.user.sub);
    sendSuccess(res, patient, 'Patient registered successfully', 201);
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as SearchPatientsQuery;
    const result = await this.service.searchPatients(query);
    sendSuccess(res, result.items, 'Patients retrieved successfully', 200, result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const patientId = req.params['patientId'] as string;
    const patient = await this.service.getPatientById(patientId);
    sendSuccess(res, patient, 'Patient profile retrieved successfully');
  };

  update = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const patientId = req.params['patientId'] as string;
    const input = req.body as UpdatePatientInput;
    const updated = await this.service.updatePatient(
      patientId,
      input,
      req.user.sub,
      req.user.role,
    );
    sendSuccess(res, updated, 'Patient profile updated successfully');
  };

  appointments = async (req: Request, res: Response): Promise<void> => {
    const patientId = req.params['patientId'] as string;
    const query = req.query as unknown as PatientAppointmentsQuery;
    const result = await this.service.getPatientAppointments(patientId, query);
    sendSuccess(res, result.items, 'Patient appointment history retrieved', 200, result.meta);
  };
}

export const patientController = new PatientController();
