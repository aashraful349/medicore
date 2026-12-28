import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { healthService, type HealthService } from './health.service';
import type { HealthQueryInput } from './health.validation';

export class HealthController {
  constructor(private readonly service: HealthService = healthService) {}

  check = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as HealthQueryInput;
    const checkDb = query.checkDb ?? true;
    const result = await this.service.getHealthStatus(checkDb);
    const statusCode = result.status === 'ok' ? 200 : 503;

    sendSuccess(
      res,
      result,
      result.status === 'ok' ? 'MediCore API is healthy' : 'MediCore API is degraded',
      statusCode,
    );
  };
}

export const healthController = new HealthController();
