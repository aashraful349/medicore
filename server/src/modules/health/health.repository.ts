import { checkDatabaseConnection } from '../../config/database';

export class HealthRepository {
  async pingDatabase(): Promise<boolean> {
    return checkDatabaseConnection();
  }
}

export const healthRepository = new HealthRepository();
