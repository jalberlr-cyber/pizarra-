import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePassword,
  validatePasswordForLogin,
  normalizePassword,
  INVALID_CREDENTIALS_MESSAGE,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH
} from '../src/utils/passwordValidation.ts';
import {
  hashPassword,
  verifyPassword,
  isPasswordHash
} from '../src/server/passwordHash.ts';

const API_BASE = process.env.TEST_API_BASE || 'http://127.0.0.1:3000/api';

describe('Validación y hashing seguro de contraseñas', () => {
  const complexPasswords = [
    'ClaveSegura2026!',
    'Árbol Ñandú #42 Café',
    '  Espacio Inicio y Fin 99$  ',
    'Múltiples   Espacios & Símbolos @€¿¡789',
    'ContraseñaLargaConAcentosYEspacios_1234567890_ABCDEFGHIJKLMNOPQRSTUVWXYZ_áéíóúñü_!@#$%^&*()'
  ];

  it('valida de forma idéntica en registro e inicio de sesión contraseñas con mayúsculas, números, símbolos, tildes y espacios', () => {
    for (const pwd of complexPasswords) {
      const regRes = validatePassword(pwd);
      const loginRes = validatePasswordForLogin(pwd);
      assert.equal(regRes.valid, true, `Debe aceptar en registro: ${pwd}`);
      assert.equal(loginRes.valid, true, `Debe aceptar en login: ${pwd}`);
      assert.equal(regRes.normalized, loginRes.normalized);
      // Must NOT trim leading/trailing spaces
      assert.equal(regRes.normalized, normalizePassword(pwd));
    }
  });

  it('rechaza de forma consistente contraseñas vacías, solo espacios, menores a 8 caracteres o excesivamente largas', () => {
    const invalidInputs = [
      '',
      '       ',
      '        ',
      'Abc12!',
      '1234567',
      'a'.repeat(PASSWORD_MAX_LENGTH + 1)
    ];

    for (const bad of invalidInputs) {
      assert.equal(validatePassword(bad).valid, false);
      assert.equal(validatePasswordForLogin(bad).valid, false);
    }
    assert.equal(PASSWORD_MIN_LENGTH, 8);
  });

  it('genera hashes scrypt únicos con sal y verifica correctamente incluyendo variantes Unicode NFC/NFD', () => {
    for (const pwd of complexPasswords) {
      const hash1 = hashPassword(pwd);
      const hash2 = hashPassword(pwd);

      assert.equal(isPasswordHash(hash1), true);
      assert.notEqual(hash1, hash2, 'Cada hash debe usar una sal aleatoria diferente');
      assert.equal(hash1.includes(pwd), false, 'El hash nunca debe contener texto plano');

      assert.equal(verifyPassword(pwd, hash1), true);
      assert.equal(verifyPassword(pwd.normalize('NFD'), hash1), true, 'Debe coincidir entre NFD y NFC');
      assert.equal(verifyPassword(pwd.normalize('NFC'), hash1), true);

      // Must reject wrong password, case mismatch, trimmed mismatch, or extra char
      assert.equal(verifyPassword(`${pwd}x`, hash1), false);
      assert.equal(verifyPassword(pwd.toLowerCase(), hash1), false);
      if (pwd !== pwd.trim()) {
        assert.equal(verifyPassword(pwd.trim(), hash1), false, 'No debe recortar espacios');
      }
    }
  });
});

describe('Flujo completo API: registro → cierre de sesión → inicio de sesión y rechazo de errores', () => {
  const createdUserIds: string[] = [];
  const runId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  after(async () => {
    for (const id of createdUserIds) {
      try {
        await fetch(`${API_BASE}/users/${id}`, { method: 'DELETE' });
      } catch {
        // Ignore cleanup failures
      }
    }
  });

  async function apiPost(endpoint: string, body: Record<string, unknown>) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  it('rechaza contraseñas inválidas (<8 caracteres o solo espacios) en ambos endpoints de registro', async () => {
    const shortPass = 'Ab1!567';
    const r1 = await apiPost('/auth/register', {
      name: 'Prueba Corta Uno',
      email: `short1.${runId}@sena.edu.co`,
      password: shortPass,
      documentNumber: `991${runId.slice(-6)}`,
      userType: 'instructor'
    });
    assert.equal(r1.status, 400);

    const r2 = await apiPost('/users/characterize', {
      name: 'Prueba Corta Dos',
      email: `short2.${runId}@sena.edu.co`,
      password: '        ',
      documentNumber: `992${runId.slice(-6)}`,
      userType: 'instructor'
    });
    assert.equal(r2.status, 400);
  });

  it('permite registro → cierre de sesión → inicio de sesión con mayúsculas, números, símbolos, tildes y espacios (/api/auth/register)', async () => {
    const email = `auth.reg.${runId}@sena.edu.co`;
    const doc = `CC-REG-${runId.slice(-6)}`;
    const password = '  Clave Ñandú 2026! #Muro Café  ';

    const reg = await apiPost('/auth/register', {
      name: 'Usuario Prueba Registro',
      email,
      password,
      documentNumber: doc,
      userType: 'instructor'
    });
    assert.equal(reg.status, 201, `Registro falló: ${JSON.stringify(reg.data)}`);
    assert.ok(reg.data.user?.id);
    createdUserIds.push(reg.data.user.id);

    // Must never expose password or passwordHash
    assert.equal('password' in reg.data.user, false);
    assert.equal('passwordHash' in reg.data.user, false);

    // Logout
    const logout = await apiPost('/auth/logout', {});
    assert.equal(logout.status, 200);

    // Login with exact same password by email
    const loginEmail = await apiPost('/auth/login', { identifier: email, password });
    assert.equal(loginEmail.status, 200, `Login por correo falló: ${JSON.stringify(loginEmail.data)}`);
    assert.equal(loginEmail.data.user.id, reg.data.user.id);
    assert.equal('passwordHash' in loginEmail.data.user, false);

    // Login with NFD-decomposed accented password & lowercase document number
    const loginDocNfd = await apiPost('/auth/login', {
      identifier: doc.toLowerCase(),
      password: password.normalize('NFD')
    });
    assert.equal(loginDocNfd.status, 200, `Login por documento + NFD falló: ${JSON.stringify(loginDocNfd.data)}`);
    assert.equal(loginDocNfd.data.user.id, reg.data.user.id);

    // Reject wrong password, trimmed password, empty password, and legacy backdoor
    for (const wrongPassword of [password.trim(), 'ClaveIncorrecta2026!', '', 'sena2026']) {
      const badLogin = await apiPost('/auth/login', { identifier: email, password: wrongPassword });
      assert.equal(badLogin.status, 401);
      assert.equal(badLogin.data.error, INVALID_CREDENTIALS_MESSAGE);
    }

    // Reject unknown user with the exact same generic message
    const unknownLogin = await apiPost('/auth/login', {
      identifier: `noexiste.${runId}@sena.edu.co`,
      password
    });
    assert.equal(unknownLogin.status, 401);
    assert.equal(unknownLogin.data.error, INVALID_CREDENTIALS_MESSAGE);
  });

  it('permite registro vía portal (/api/users/characterize) → cierre de sesión → inicio de sesión y recuperación segura', async () => {
    const email = `auth.portal.${runId}@sena.edu.co`;
    const doc = `DOC${runId.slice(-7)}`;
    const password = 'Ágil Muro 2026 @SENA!';

    const reg = await apiPost('/users/characterize', {
      name: 'Instructor Portal Prueba',
      email,
      password,
      documentNumber: doc,
      userType: 'instructor'
    });
    assert.equal(reg.status, 201, `Registro portal falló: ${JSON.stringify(reg.data)}`);
    createdUserIds.push(reg.data.user.id);

    await apiPost('/auth/logout', {});

    const login = await apiPost('/auth/login', { identifier: email, password });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.id, reg.data.user.id);

    // Password recovery flow
    const recovery = await apiPost('/auth/recover-password', { identifier: email });
    assert.equal(recovery.status, 200);
    assert.ok(recovery.data.recoveryCode);

    // Hardcoded master code SENA2026 must be rejected
    const badMaster = await apiPost('/auth/reset-password', {
      identifier: email,
      verificationCode: 'SENA2026',
      newPassword: 'Nueva Clave Ñ 2026!'
    });
    assert.equal(badMaster.status, 400);

    // Valid recovery code succeeds with accented + spaced password
    const newPassword = 'Nueva Clave Éxito 2026!';
    const reset = await apiPost('/auth/reset-password', {
      identifier: email,
      verificationCode: recovery.data.recoveryCode,
      newPassword
    });
    assert.equal(reset.status, 200);

    await apiPost('/auth/logout', {});

    // Old password rejected, new password accepted
    const oldPassLogin = await apiPost('/auth/login', { identifier: email, password });
    assert.equal(oldPassLogin.status, 401);

    const newPassLogin = await apiPost('/auth/login', { identifier: email, password: newPassword });
    assert.equal(newPassLogin.status, 200);
    assert.equal(newPassLogin.data.user.id, reg.data.user.id);
  });
});
