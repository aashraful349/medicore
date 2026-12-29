import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { branchService, type BranchService } from './branches.service';
import type {
  AssignUserBranchInput,
  CreateBranchInput,
  ListBranchesQuery,
  UpdateBranchInput,
} from './branches.types';

export class BranchController {
  constructor(private readonly service: BranchService = branchService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as ListBranchesQuery;
    const role = req.user?.role ?? '';
    const result = await this.service.listBranches(query, role);
    sendSuccess(res, result.items, 'Branches retrieved successfully', 200, result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const branchId = req.params['branchId'] as string;
    const branch = await this.service.getBranchById(branchId);
    sendSuccess(res, branch, 'Branch retrieved successfully');
  };

  create = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const input = req.body as CreateBranchInput;
    const branch = await this.service.createBranch(input, req.user.sub);
    sendSuccess(res, branch, 'Branch created successfully', 201);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const branchId = req.params['branchId'] as string;
    const input = req.body as UpdateBranchInput;
    const branch = await this.service.updateBranch(branchId, input, req.user.sub);
    sendSuccess(res, branch, 'Branch updated successfully');
  };

  listUsers = async (req: Request, res: Response): Promise<void> => {
    const branchId = req.params['branchId'] as string;
    const users = await this.service.listBranchUsers(branchId);
    sendSuccess(res, users, 'Branch user assignments retrieved successfully');
  };

  assignUser = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const branchId = req.params['branchId'] as string;
    const input = req.body as AssignUserBranchInput;
    const assignment = await this.service.assignUserToBranch(branchId, input, req.user.sub);
    sendSuccess(res, assignment, 'User assigned to branch successfully', 201);
  };

  revokeUser = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized('Authentication required');
    const branchId = req.params['branchId'] as string;
    const userId = req.params['userId'] as string;
    await this.service.revokeUserFromBranch(branchId, userId, req.user.sub);
    sendSuccess(res, null, 'User branch access revoked successfully');
  };
}

export const branchController = new BranchController();
