import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError } from './app-error';

export const ALLOWED_REPORT_MIME_TYPES = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
]);

export const MAX_REPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface StoredFileMetadata {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface FileStorageProvider {
  save(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folder?: string;
  }): Promise<StoredFileMetadata>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
  exists(storageKey: string): Promise<boolean>;
}

function validateFileSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return false;
}

export function validateReportUploadFile(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): void {
  if (!ALLOWED_REPORT_MIME_TYPES.has(file.mimetype)) {
    throw AppError.badRequest(
      'Unsupported file type. Allowed types: PDF, PNG, JPEG',
    );
  }

  if (file.size <= 0 || file.size > MAX_REPORT_FILE_SIZE_BYTES) {
    throw AppError.badRequest('File size must be between 1 byte and 10 MB');
  }

  if (!validateFileSignature(file.buffer, file.mimetype)) {
    throw AppError.badRequest('File content does not match the declared MIME type');
  }
}

/**
 * Local filesystem storage provider for development.
 * Designed behind `FileStorageProvider` so S3/GCS adapters can be swapped in without
 * changing diagnostic services or controllers.
 */
export class LocalFileStorageProvider implements FileStorageProvider {
  private readonly baseDir: string;

  constructor(baseDir = path.resolve(process.cwd(), 'uploads')) {
    this.baseDir = baseDir;
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = path.normalize(storageKey).replace(/^(\.\.[/\\])+/, '');
    const resolved = path.resolve(this.baseDir, normalized);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw AppError.badRequest('Invalid storage key');
    }
    return resolved;
  }

  async save(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folder?: string;
  }): Promise<StoredFileMetadata> {
    const ext = ALLOWED_REPORT_MIME_TYPES.get(params.mimeType);
    if (!ext) {
      throw AppError.badRequest('Unsupported file type');
    }

    const folder = (params.folder ?? 'reports').replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${randomUUID()}${ext}`;
    const storageKey = `${folder}/${fileName}`;
    const fullPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);

    return {
      storageKey,
      originalName: path.basename(params.originalName),
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  async read(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(fullPath);
    } catch {
      throw AppError.notFound('Report attachment file not found');
    }
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    await fs.rm(fullPath, { force: true });
  }

  async exists(storageKey: string): Promise<boolean> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }
}

export const fileStorage: FileStorageProvider = new LocalFileStorageProvider();
