export type DatabaseHealthStatus = 'connected' | 'disconnected' | 'skipped';

export interface HealthCheckResult {
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  checks: {
    database: DatabaseHealthStatus;
  };
}
