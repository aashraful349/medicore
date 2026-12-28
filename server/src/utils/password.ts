import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt';
const SALT_BYTES = 16;
const KEY_LENGTH = 64;

/**
 * Hashes a plain-text password using Node's built-in scrypt with a random salt.
 */
export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(SALT_BYTES).toString('hex');
  const derivedKey = scryptSync(plainPassword, salt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}:${salt}:${derivedKey}`;
}

/**
 * Verifies a plain-text password against a stored scrypt hash in constant time.
 */
export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3) {
    return false;
  }

  const [prefix, salt, expectedHex] = parts;
  if (prefix !== SCRYPT_PREFIX || !salt || !expectedHex) {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  const derivedBuffer = scryptSync(plainPassword, salt, KEY_LENGTH);

  if (expectedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, derivedBuffer);
}

/**
 * Produces a deterministic SHA-256 hex digest for storing refresh/reset tokens safely.
 */
export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Generates a cryptographically secure random hex token.
 */
export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}
