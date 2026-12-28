import { RoleName } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import { branchRepository, type BranchRepository } from './branches.repository';
import type {
  AssignUserBranchInput,
  CreateBranchInput,
  ListBranchesQuery,
  UpdateBranchInput,
} from './branches.types';

export class BranchService {
  constructor(private readonly repository: BranchRepository = branchRepository) {}

  async listBranches(query: ListBranchesQuery, callerRole: string) {
    const effectiveQuery: ListBranchesQuery = {
      ...query,
      includeInactive: callerRole === RoleName.ADMIN ? Boolean(query.includeInactive) : false,
    };

    const { items, total } = await this.repository.list(effectiveQuery);
    return {
      items,
      meta: {
        page: effectiveQuery.page,
        limit: effectiveQuery.limit,
        total,
        totalPages: Math.ceil(total / effectiveQuery.limit),
      },
    };
  }

  async getBranchById(branchId: string) {
    const branch = await this.repository.findById(branchId);
    if (!branch) {
      throw AppError.notFound('Branch not found');
    }
    return branch;
  }

  async createBranch(input: CreateBranchInput, actorId: string) {
    const existing = await this.repository.findByCode(input.code);
    if (existing) {
      throw AppError.conflict(`Branch with code '${input.code}' already exists`);
    }

    return this.repository.create(input, actorId);
  }

  async updateBranch(branchId: string, input: UpdateBranchInput, actorId: string) {
    const existing = await this.repository.findById(branchId);
    if (!existing) {
      throw AppError.notFound('Branch not found');
    }

    return this.repository.update(branchId, input, actorId);
  }

  async listBranchUsers(branchId: string) {
    const branch = await this.repository.findById(branchId);
    if (!branch) {
      throw AppError.notFound('Branch not found');
    }

    return this.repository.listBranchUsers(branchId);
  }

  async assignUserToBranch(
    branchId: string,
    input: AssignUserBranchInput,
    actorId: string,
  ) {
    const branch = await this.repository.findById(branchId);
    if (!branch || !branch.isActive) {
      throw AppError.notFound('Active branch not found');
    }

    const user = await this.repository.findUserById(input.userId);
    if (!user || !user.isActive || user.deletedAt !== null) {
      throw AppError.notFound('Active user not found');
    }

    return this.repository.assignUser({
      branchId,
      userId: input.userId,
      isPrimary: input.isPrimary ?? false,
      grantedById: actorId,
    });
  }

  async revokeUserFromBranch(branchId: string, userId: string, actorId: string) {
    const revoked = await this.repository.revokeUser(branchId, userId, actorId);
    if (!revoked) {
      throw AppError.notFound('Active branch assignment not found for this user');
    }
    return revoked;
  }
}

export const branchService = new BranchService();
