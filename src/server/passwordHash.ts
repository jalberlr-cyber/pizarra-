import crypto from 'crypto';
import { normalizePassword } from '../utils/passwordValidation.ts';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const HASH_PREFIX = 'scrypt';

const HASH_PATTERN = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([0-9a-f]+)\$([0-9a-f]+)$/i;

/**
 * Checks whether a stored string is already encoded in our scrypt hash format.
 */
export function isPasswordHash(stored: unknown): stored is string {
  return typeof stored === 'string' && HASH_PATTERN.test(stored);
}

/**
 * Hashes a validated password using Node's native memory-hard scrypt KDF
 * with a unique 16-byte cryptographic salt per password.
 * Preserves spaces, accents, symbols, and passwords longer than 72 bytes.
 */
export function hashPassword(rawPassword: string): string {
  const normalized = normalizePassword(rawPassword);
  const salt = crypto.randomBytes(SALT_BYTES);
  const derivedKey = crypto.scryptSync(
    Buffer.from(normalized, 'utf8'),
    salt,
    KEY_LENGTH,
    { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }
  );
  return `${HASH_PREFIX}$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
}

/**
 * Precomputed dummy hash used to equalize response timing when a user is not found.
 */
const DUMMY_HASH = hashPassword('dummy-timing-equalizer-password-2026!');

/**
 * Verifies a candidate password against a stored scrypt hash in constant time.
 * Never throws on malformed hashes or unexpected inputs.
 */
export function verifyPassword(rawPassword: string, storedHash: string | undefined | null): boolean {
  if (typeof rawPassword !== 'string' || !rawPassword) {
    return false;
  }

  const normalized = normalizePassword(rawPassword);

  if (!storedHash || typeof storedHash !== 'string') {
    // Perform a dummy scrypt computation to avoid timing side-channels
    verifyPassword(normalized, DUMMY_HASH);
    return false;
  }

  const match = HASH_PATTERN.exec(storedHash);
  if (!match) {
    return false;
  }

  try {
    const N = Number(match[1]);
    const r = Number(match[2]);
    const p = Number(match[3]);
    const salt = Buffer.from(match[4], 'hex');
    const expectedKey = Buffer.from(match[5], 'hex');

    if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || expectedKey.length === 0) {
      return false;
    }

    const derivedKey = crypto.scryptSync(
      Buffer.from(normalized, 'utf8'),
      salt,
      expectedKey.length,
      { N, r, p }
    );

    if (derivedKey.length !== expectedKey.length) {
      return false;
    }

    return crypto.timingSafeEqual(derivedKey, expectedKey);
  } catch {
    return false;
  }
}

/**
 * Runs a constant-time dummy verification when an account lookup misses,
 * preventing timing-based user enumeration.
 */
export function equalizeUnknownUserTiming(rawPassword: string): void {
  try {
    verifyPassword(rawPassword || 'fallback-timing-input', DUMMY_HASH);
  } catch {
    // Ignore
  }
}

/**
 * Generates a cryptographically random temporary password (>= 10 characters)
 * for admin-assisted resets when no explicit password is provided.
 */
export function generateSecureTempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(8);
  const randomSegment = Array.from(bytes)
    .map((b) => alphabet[b % alphabet.length])
    .join('');
  return `Sena-${randomSegment}*`;
}
