import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { doctorService, type DoctorService } from './doctors.service';
import type {
  AssignDoctorBranchInput,
  CreateDoctorInput,
  CreateDoctorScheduleInput,
  CreateSpecializationInput,
  DoctorAppointmentsQuery,
  DoctorAvailabilityQuery,
  ListDoctorsQuery,
  UpdateDoctorInput,
  UpdateDoctorScheduleInput,
  UpdateSpecializationInput,
} from './doctors.types';

export class DoctorController {
  constructor(private readonly service: DoctorService = doctorService) {}

  listSpecializations = async (req: Request, res: Response): Promise<void> => {
    const includeInactive = req.query['includeInactive'] === 'true';
    const items = await this.service.listSpecializations(includeInactive);
    sendSuccess(res, items, 'Specializations retrieved successfully');
  };

  createSpecialization = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as CreateSpecializationInput;
    const item = await this.service.createSpecialization(input);
    sendSuccess(res, item, 'Specialization created successfully', 201);
  };

  updateSpecialization = async (req: Request, res: Response): Promise<void> => {
    const id = req.params['specializationId'] as string;
    const input = req.body as UpdateSpecializationInput;
    const item = await this.service.updateSpecialization(id, input);
    sendSuccess(res, item, 'Specialization updated successfully');
  };

  create = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const input = req.body as CreateDoctorInput;
    const doctor = await this.service.createDoctor(input, req.user.sub);
    sendSuccess(res, doctor, 'Doctor profile created successfully', 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as ListDoctorsQuery;
    const result = await this.service.listDoctors(query, req.user?.role ?? '');
    sendSuccess(res, result.items, 'Doctors retrieved successfully', 200, result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const doctorId = req.params['doctorId'] as string;
    const doctor = await this.service.getDoctorById(doctorId);
    sendSuccess(res, doctor, 'Doctor profile retrieved successfully');
  };

  update = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const doctorId = req.params['doctorId'] as string;
    const input = req.body as UpdateDoctorInput;
    const doctor = await this.service.updateDoctor(doctorId, input, req.user.sub);
    sendSuccess(res, doctor, 'Doctor profile updated successfully');
  };

  assignBranch = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const doctorId = req.params['doctorId'] as string;
    const input = req.body as AssignDoctorBranchInput;
    const assignment = await this.service.assignBranch(doctorId, input, req.user.sub);
    sendSuccess(res, assignment, 'Doctor assigned to branch successfully', 201);
  };

  removeBranch = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const doctorId = req.params['doctorId'] as string;
    const branchId = req.params['branchId'] as string;
    await this.service.removeBranch(doctorId, branchId, req.user.sub);
    sendSuccess(res, null, 'Doctor branch assignment removed');
  };

  listSchedules = async (req: Request, res: Response): Promise<void> => {
    const doctorId = req.params['doctorId'] as string;
    const branchId = typeof req.query['branchId'] === 'string' ? req.query['branchId'] : undefined;
    const dayOfWeek =
      typeof req.query['dayOfWeek'] === 'string' ? Number(req.query['dayOfWeek']) : undefined;
    const schedules = await this.service.listSchedules(doctorId, branchId, dayOfWeek);
    sendSuccess(res, schedules, 'Doctor schedules retrieved successfully');
  };

  createSchedule = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const doctorId = req.params['doctorId'] as string;
    const input = req.body as CreateDoctorScheduleInput;
    const schedule = await this.service.createSchedule(doctorId, input, req.user.sub);
    sendSuccess(res, schedule, 'Doctor schedule created successfully', 201);
  };

  updateSchedule = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const doctorId = req.params['doctorId'] as string;
    const scheduleId = req.params['scheduleId'] as string;
    const input = req.body as UpdateDoctorScheduleInput;
    const schedule = await this.service.updateSchedule(
      doctorId,
      scheduleId,
      input,
      req.user.sub,
      req.user.role,
    );
    sendSuccess(res, schedule, 'Doctor schedule updated successfully');
  };

  availability = async (req: Request, res: Response): Promise<void> => {
    const doctorId = req.params['doctorId'] as string;
    const query = req.query as unknown as DoctorAvailabilityQuery;
    const slots = await this.service.getAvailability(doctorId, query);
    sendSuccess(res, slots, 'Doctor availability retrieved successfully');
  };

  appointments = async (req: Request, res: Response): Promise<void> => {
    const doctorId = req.params['doctorId'] as string;
    const query = req.query as unknown as DoctorAppointmentsQuery;
    const result = await this.service.getDoctorAppointments(doctorId, query);
    sendSuccess(res, result.items, 'Doctor appointment history retrieved', 200, result.meta);
  };
}

export const doctorController = new DoctorController();
