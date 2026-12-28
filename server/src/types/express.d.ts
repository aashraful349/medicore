import type { JwtUserPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
      branchId?: string;
    }
  }
}

export {};
