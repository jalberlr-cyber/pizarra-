/**
 * Shared password validation and Unicode normalization rules used consistently
 * across registration, login, initial password setup, and password recovery.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const INVALID_CREDENTIALS_MESSAGE =
  'Credenciales incorrectas. Verifica tu correo o documento y tu contraseña.';

export interface PasswordValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Normalizes Unicode representation to NFC so accented characters (á, é, ñ, etc.)
 * match identically across macOS/iOS (NFD) and Windows/Linux/Android (NFC).
 * Intentionally does NOT trim whitespace or alter character casing.
 */
export function normalizePassword(raw: string): string {
  return raw.normalize('NFC');
}

/**
 * Validates a password when creating, registering, setting up, or resetting it.
 * Enforces 8..128 characters, allows uppercase, lowercase, numbers, symbols,
 * accents/Unicode, and spaces, while rejecting empty or all-whitespace passwords.
 */
export function validatePassword(raw: unknown): PasswordValidationResult {
  if (typeof raw !== 'string' || raw.length === 0) {
    return {
      valid: false,
      normalized: '',
      error: 'Debes ingresar una contraseña.'
    };
  }

  if (raw.trim().length === 0) {
    return {
      valid: false,
      normalized: '',
      error: 'La contraseña no puede estar compuesta únicamente por espacios.'
    };
  }

  const normalized = normalizePassword(raw);
  const charCount = Array.from(normalized).length;

  if (charCount < PASSWORD_MIN_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres (se permiten mayúsculas, números, símbolos, tildes y espacios).`
    };
  }

  if (charCount > PASSWORD_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`
    };
  }

  return {
    valid: true,
    normalized
  };
}

/**
 * Applies the exact same normalization and structural rules during login.
 * Rejects empty, whitespace-only, too-short, or excessively long passwords
 * without mutating spaces, casing, symbols, or accents.
 */
export function validatePasswordForLogin(raw: unknown): PasswordValidationResult {
  return validatePassword(raw);
}
