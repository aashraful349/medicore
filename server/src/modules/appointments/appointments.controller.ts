import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { appointmentService, type AppointmentService } from './appointments.service';
import type {
  AppointmentActorContext,
  BookAppointmentInput,
  CancelAppointmentInput,
  ListAppointmentsQuery,
  RescheduleAppointmentInput,
  UpdateAppointmentStatusInput,
} from './appointments.types';

function getActor(req: Request): AppointmentActorContext {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }
  return { userId: req.user.sub, role: req.user.role };
}

export class AppointmentController {
  constructor(private readonly service: AppointmentService = appointmentService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as BookAppointmentInput;
    const appointment = await this.service.bookAppointment(input, actor);
    sendSuccess(res, appointment, 'Appointment booked successfully', 201);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListAppointmentsQuery;
    const result = await this.service.listAppointments(query, actor);
    sendSuccess(res, result.items, 'Appointments retrieved successfully', 200, result.meta);
  };

  byPatient = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListAppointmentsQuery;
    const patientId = req.params['patientId'] as string;
    const result = await this.service.listAppointments({ ...query, patientId }, actor);
    sendSuccess(res, result.items, 'Patient appointments retrieved', 200, result.meta);
  };

  byDoctor = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListAppointmentsQuery;
    const doctorId = req.params['doctorId'] as string;
    const result = await this.service.listAppointments({ ...query, doctorId }, actor);
    sendSuccess(res, result.items, 'Doctor appointments retrieved', 200, result.meta);
  };

  byBranch = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListAppointmentsQuery;
    const branchId = req.params['branchId'] as string;
    const result = await this.service.listAppointments({ ...query, branchId }, actor);
    sendSuccess(res, result.items, 'Branch appointments retrieved', 200, result.meta);
  };

  byDate = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListAppointmentsQuery;
    const date = req.params['date'] as string;
    const result = await this.service.listAppointments({ ...query, date }, actor);
    sendSuccess(res, result.items, 'Appointments for date retrieved', 200, result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const appointmentId = req.params['appointmentId'] as string;
    const appointment = await this.service.getAppointmentById(appointmentId, actor);
    sendSuccess(res, appointment, 'Appointment retrieved successfully');
  };

  confirm = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const appointmentId = req.params['appointmentId'] as string;
    const appointment = await this.service.confirmAppointment(appointmentId, actor);
    sendSuccess(res, appointment, 'Appointment confirmed successfully');
  };

  reschedule = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const appointmentId = req.params['appointmentId'] as string;
    const input = req.body as RescheduleAppointmentInput;
    const appointment = await this.service.rescheduleAppointment(appointmentId, input, actor);
    sendSuccess(res, appointment, 'Appointment rescheduled successfully');
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const appointmentId = req.params['appointmentId'] as string;
    const input = req.body as CancelAppointmentInput;
    const appointment = await this.service.cancelAppointment(appointmentId, input, actor);
    sendSuccess(res, appointment, 'Appointment cancelled successfully');
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const appointmentId = req.params['appointmentId'] as string;
    const input = req.body as UpdateAppointmentStatusInput;
    const appointment = await this.service.updateAppointmentStatus(appointmentId, input, actor);
    sendSuccess(res, appointment, 'Appointment status updated successfully');
  };
}

export const appointmentController = new AppointmentController();
