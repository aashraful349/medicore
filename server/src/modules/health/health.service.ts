import { env } from '../../config/env';
import { healthRepository, type HealthRepository } from './health.repository';
import type { DatabaseHealthStatus, HealthCheckResult } from './health.types';

export class HealthService {
  constructor(private readonly repository: HealthRepository = healthRepository) {}

  async getHealthStatus(checkDb = true): Promise<HealthCheckResult> {
    let databaseStatus: DatabaseHealthStatus = 'skipped';

    if (checkDb) {
      const isConnected = await this.repository.pingDatabase();
      databaseStatus = isConnected ? 'connected' : 'disconnected';
    }

    const isHealthy = databaseStatus !== 'disconnected';

    return {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'medicore-server',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      checks: {
        database: databaseStatus,
      },
    };
  }
}

export const healthService = new HealthService();
