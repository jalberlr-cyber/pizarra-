import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  User,
  Board,
  Post,
  Comment,
  BoardTemplate,
  LearningMaterial,
  RegisterRequest,
  CharacterizeUserRequest,
  CharacterizationStats,
  UserType,
  UserRole,
  FirebaseStorageStats,
  StorageCategoryStats,
  AppNotification,
  NotificationType
} from '../types/index.ts';
import {
  validatePassword,
  validatePasswordForLogin,
  INVALID_CREDENTIALS_MESSAGE
} from '../utils/passwordValidation.ts';
import {
  hashPassword,
  verifyPassword,
  isPasswordHash,
  equalizeUnknownUserTiming,
  generateSecureTempPassword
} from './passwordHash.ts';

export type AuthErrorCode = 'INVALID_CREDENTIALS' | 'PASSWORD_SETUP_REQUIRED' | 'VALIDATION_ERROR';

export class AuthError extends Error {
  code: AuthErrorCode;
  statusCode: number;

  constructor(message: string, code: AuthErrorCode, statusCode: number) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function sanitizeUser(user: User): User {
  const {
    password: _password,
    passwordHash: _passwordHash,
    recoveryCode: _recoveryCode,
    recoveryExpires: _recoveryExpires,
    ...safeUser
  } = user as User & { recoveryCode?: string; recoveryExpires?: number };
  return safeUser as User;
}

function migrateLegacyUserPassword(user: User): boolean {
  let changed = false;
  if (typeof user.password === 'string' && user.password.length > 0) {
    if (!user.passwordHash) {
      user.passwordHash = isPasswordHash(user.password)
        ? user.password
        : hashPassword(user.password);
    }
    delete user.password;
    changed = true;
  } else if ('password' in user) {
    delete user.password;
    changed = true;
  }
  return changed;
}

const RUNTIME_DATA_DIR = process.env.STORE_DATA_DIR || path.join(os.tmpdir(), 'sena-wall-data');
const STORE_FILE_PATH = path.resolve(RUNTIME_DATA_DIR, 'store.json');

export function isInstitutionalEmail(email: string): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return (
    clean.endsWith('@sena.edu.co') ||
    clean.endsWith('@misena.edu.co') ||
    clean.endsWith('@soy.sena.edu.co')
  );
}

export const INITIAL_USERS: User[] = [
  {
    id: 'user-instructor-1794403030854',
    name: 'Jalver Jair Lizarazo Rangel',
    email: 'jalberlr@gmail.com',
    userType: 'admin',
    role: 'admin',
    documentType: 'CC',
    documentNumber: '1092837465',
    regional: 'Regional Distrito Capital',
    center: 'Dirección General SENA - Supervisión Nacional de Muros',
    phone: '3104589201',
    instructorVinculacion: 'Planta',
    academicLevel: 'Especialista en Entornos Virtuales y Plataformas SENA',
    knowledgeNetwork: 'Tecnologías de la Información, Telecomunicaciones y Redes',
    competencies: 'Administración Global de Muros, Supervisión de Evidencias y Usuarios',
    assignedFichas: ['2721450', '2693481'],
    isInstitutionalEmailVerified: true,
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=JalverLizarazo&backgroundColor=00324d',
    createdAt: '2026-03-01T08:00:00.000Z'
  }
];

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: 'tpl-sustainable-cities',
    name: 'Aula de Ciudades Sostenibles (Tutorial Padlet T53_56)',
    subject: 'Sostenibilidad Ambiental & Urbanismo',
    description: 'Estructura idéntica al repositorio Padlet de alfredang: Planificación Urbana, Transporte Verde, Energías Renovables, Residuos, Smart Cities y Agua.',
    layoutType: 'columns',
    tags: ['Sostenibilidad', 'Urbanismo Verde', 'Padlet alfredang'],
    coverColor: '#059669',
    columns: [
      'Planificación Urbana',
      'Transporte Verde',
      'Energías Renovables',
      'Gestión de Residuos',
      'Ciudades Inteligentes',
      'Sostenibilidad Hídrica'
    ]
  },
  {
    id: 'tpl-science',
    name: 'Portafolio de Ciencias & Laboratorio',
    subject: 'Ciencias Naturales / Física / Química',
    description: 'Estructura por fases experimentales para entrega de hipótesis, muestras y conclusiones.',
    layoutType: 'columns',
    tags: ['Laboratorio', 'Método Científico', 'Evidencias'],
    coverColor: '#0284c7',
    columns: ['1. Planteamiento & Hipótesis', '2. Evidencias & Observación', '3. Análisis & Conclusiones']
  },
  {
    id: 'tpl-literary',
    name: 'Muro de Lectura & Reseñas',
    subject: 'Lenguaje y Literatura',
    description: 'Cuadrícula visual abierta para reseñas de libros, ensayos cortos y fragmentos comentados.',
    layoutType: 'grid',
    tags: ['Lectura', 'Ensayo', 'Debate'],
    coverColor: '#d97706',
    columns: ['En Proceso', 'Entregas Finales']
  },
  {
    id: 'tpl-stem-free',
    name: 'Bitácora Libre STEM & Robótica',
    subject: 'Tecnología e Informática',
    description: 'Lienzo libre estilo pizarra interactiva donde ubicar componentes y esquemas arrastrables.',
    layoutType: 'free',
    tags: ['Proyectos STEM', 'Prototipos', 'Lienzo'],
    coverColor: '#059669',
    columns: ['General']
  },
  {
    id: 'tpl-timeline',
    name: 'Línea de Tiempo Histórica',
    subject: 'Historia y Ciencias Sociales',
    description: 'Organización cronológica continua para secuenciar fuentes primarias y análisis históricos.',
    layoutType: 'timeline',
    tags: ['Historia', 'Cronología', 'Fuentes'],
    coverColor: '#7c3aed',
    columns: ['Secuencia Temporal']
  }
];

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes).map((b) => ALPHABET[b % 32]).join("");
}

export const INITIAL_MATERIALS: LearningMaterial[] = [];


export const INITIAL_NOTIFICATIONS: AppNotification[] = [];


export const INITIAL_BOARDS: Board[] = [
  {
    id: 'board-1794403446534',
    title: 'Evaluar impactos ambientales según procedimiento técnico y normativa en Colombia',
    subject: 'Ciencias Ambientales & Normativa Técnica · SENA',
    description: 'Muro institucional para evaluar impactos ambientales según procedimiento técnico y normativa en Colombia.',
    coverColor: '#00324D',
    coverPattern: 'dots',
    layoutType: 'columns',
    privacy: 'code',
    accessCode: 'B49CGL',
    creatorId: 'user-instructor-1794403030854',
    creatorName: 'Jalver Jair Lizarazo Rangel',
    createdAt: '2026-11-11T13:24:06.858Z',
    tags: ['Ambiente', 'SENA', 'Normativa'],
    columns: [
      { id: 'col-1', title: '1. Fase Análisis', order: 1 },
      { id: 'col-2', title: '2. Fase Planeación', order: 2 },
      { id: 'col-3', title: '3. Fase Ejecución', order: 3 },
      { id: 'col-4', title: '4. Fase Evaluación', order: 4 }
    ],
    allowedEvidenceTypes: ['text', 'image', 'video', 'link', 'document', 'audio'],
    isDemo: false
  },
  {
    id: 'board-1793981917238',
    title: 'HERRAMIENTAS PEDAGOGICAS CON IA',
    subject: 'Pedagogía & Tecnologías Emergentes · SENA',
    description: 'Espacio de colaboración pedagógica con herramientas de inteligencia artificial aplicadas a la formación.',
    coverColor: '#39A900',
    coverPattern: 'grid',
    layoutType: 'columns',
    privacy: 'code',
    accessCode: 'FP13Y9',
    creatorId: 'user-instructor-1794403030854',
    creatorName: 'Jalver Jair Lizarazo Rangel',
    createdAt: '2026-11-06T16:18:37.564Z',
    tags: ['IA', 'Pedagogía', 'SENA'],
    columns: [
      { id: 'col-ia-1', title: '1. Fase Análisis', order: 1 },
      { id: 'col-ia-2', title: '2. Fase Planeación', order: 2 },
      { id: 'col-ia-3', title: '3. Fase Ejecución', order: 3 },
      { id: 'col-ia-4', title: '4. Fase Evaluación', order: 4 }
    ],
    allowedEvidenceTypes: ['text', 'image', 'video', 'link', 'document', 'audio'],
    isDemo: false
  }
];

export const INITIAL_POSTS: Post[] = [];

export const INITIAL_COMMENTS: Comment[] = [];

// In-Memory Database Store Class with Disk and Database Hydration
class DataStore {
  private users: User[] = [...INITIAL_USERS];
  private boards: Board[] = [...INITIAL_BOARDS];
  private posts: Post[] = INITIAL_POSTS.map(p => ({
    ...p,
    likes: (p as any).likes || ['user-docente-1', 'user-estudiante-1'],
    linkUrls: p.externalLink ? [p.externalLink] : [],
    imageDataUrls: p.mediaUrl ? [p.mediaUrl] : []
  }));
  private comments: Comment[] = [...INITIAL_COMMENTS];
  private materials: LearningMaterial[] = [...INITIAL_MATERIALS];
  private notifications: AppNotification[] = [...INITIAL_NOTIFICATIONS];
  private currentUserId: string = 'user-instructor-1794403030854'; // Real Admin/Instructor
  private deletedBoardIds: string[] = [];
  private deletedMaterialIds: string[] = [];
  private deletedPostIds: string[] = [];
  private visitedBoardsByUser: Record<string, string[]> = {};

  constructor() {
    this.loadFromDisk();
  }

  getDeletedBoardIds(): string[] {
    return [...this.deletedBoardIds];
  }

  getDeletedMaterialIds(): string[] {
    return [...this.deletedMaterialIds];
  }

  getDeletedPostIds(): string[] {
    return [...this.deletedPostIds];
  }

  getAllPosts(): Post[] {
    return [...this.posts];
  }

  getAllComments(): Comment[] {
    return [...this.comments];
  }

  getRawUsers(): User[] {
    return [...this.users];
  }

  saveToDisk(): void {
    try {
      const dir = path.dirname(STORE_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const data = {
        users: this.users,
        boards: this.boards,
        posts: this.posts,
        comments: this.comments,
        materials: this.materials,
        notifications: this.notifications,
        deletedBoardIds: this.deletedBoardIds,
        deletedMaterialIds: this.deletedMaterialIds,
        deletedPostIds: this.deletedPostIds,
        visitedBoardsByUser: this.visitedBoardsByUser,
        savedAt: new Date().toISOString()
      };
      fs.writeFileSync(STORE_FILE_PATH, JSON.stringify(data), 'utf-8');
    } catch (e: any) {
      console.warn('⚠️ No se pudo guardar en disco local:', e.message);
    }
  }

  loadFromDisk(): void {
    try {
      if (fs.existsSync(STORE_FILE_PATH)) {
        const raw = fs.readFileSync(STORE_FILE_PATH, 'utf-8');
        const data = JSON.parse(raw);
        if (Array.isArray(data.deletedBoardIds)) {
          this.deletedBoardIds = data.deletedBoardIds;
        }
        if (Array.isArray(data.deletedMaterialIds)) {
          this.deletedMaterialIds = data.deletedMaterialIds;
        }
        if (Array.isArray(data.deletedPostIds)) {
          this.deletedPostIds = data.deletedPostIds;
        }
        const FAKE_USER_IDS = new Set([
          'user-admin-1',
          'user-docente-1',
          'user-docente-2',
          'user-estudiante-1',
          'user-estudiante-2',
          'user-estudiante-3',
          'user-estudiante-4'
        ]);
        const FAKE_EMAILS = new Set([
          'admin@sena.edu.co',
          'instructor.garcia@sena.edu.co',
          'elena.ramos@sena.edu.co',
          'lmorales@misena.edu.co',
          'mrodriguez@misena.edu.co',
          'svalenzuela@misena.edu.co',
          'cbenitez@misena.edu.co'
        ]);
        const FAKE_BOARD_IDS = new Set([
          'board-sustainable-cities',
          'board-adso-software',
          'board-ciencias-1',
          'board-literatura-2',
          'board-stem-3',
          'board-historia-4'
        ]);

        if (Array.isArray(data.users) && data.users.length > 0) {
          const map = new Map<string, User>();
          INITIAL_USERS.forEach(u => map.set(u.id, u));
          data.users.forEach((u: User) => {
            if (FAKE_USER_IDS.has(u.id) || (u.email && FAKE_EMAILS.has(u.email.toLowerCase()))) {
              return; // Skip fake demo users
            }
            const isUserAdmin = u.email === 'jalberlr@gmail.com' || u.id === 'user-instructor-1794403030854' || u.role === 'admin' || u.userType === 'admin';
            map.set(u.id, {
              ...u,
              ...(isUserAdmin ? { role: 'admin' as UserRole, userType: 'admin' as UserType } : {})
            });
          });
          let migratedAnyPassword = false;
          this.users = Array.from(map.values())
            .filter(u => !FAKE_USER_IDS.has(u.id) && !(u.email && FAKE_EMAILS.has(u.email.toLowerCase())))
            .map(u => {
              const clone = { ...u };
              if (migrateLegacyUserPassword(clone)) {
                migratedAnyPassword = true;
              }
              return clone;
            });
          if (migratedAnyPassword) {
            this.saveToDisk();
          }
          const registeredInstructor = this.users.find(u => u.id === 'user-instructor-1794403030854' || u.email === 'jalberlr@gmail.com');
          if (registeredInstructor) {
            this.currentUserId = registeredInstructor.id;
          }
        }
        if (Array.isArray(data.boards)) {
          this.boards = data.boards
            .filter((b: Board) => !this.deletedBoardIds.includes(b.id) && !FAKE_BOARD_IDS.has(b.id))
            .map((b: Board) => ({
              ...b,
              isDemo: false
            }));
          if (this.boards.length === 0) {
            this.boards = [...INITIAL_BOARDS];
          }
        }
        if (Array.isArray(data.posts)) {
          this.posts = data.posts.filter((p: Post) => !(p.boardId && FAKE_BOARD_IDS.has(p.boardId)));
        }
        if (Array.isArray(data.materials)) {
          this.materials = data.materials.filter((m: LearningMaterial) => !this.deletedMaterialIds.includes(m.id) && !(m.boardId && FAKE_BOARD_IDS.has(m.boardId)));
        }
        if (Array.isArray(data.comments)) {
          this.comments = data.comments;
        }
        if (Array.isArray(data.notifications)) {
          this.notifications = data.notifications;
        }
        if (data.visitedBoardsByUser && typeof data.visitedBoardsByUser === 'object') {
          this.visitedBoardsByUser = data.visitedBoardsByUser;
        }
      }
    } catch (e: any) {
      console.warn('⚠️ No se pudo leer de disco local:', e.message);
    }
  }

  hydrateFromDatabase(dbData: {
    users?: User[];
    boards?: Board[];
    posts?: Post[];
    comments?: Comment[];
    materials?: LearningMaterial[];
  }): void {
    const FAKE_USER_IDS = new Set([
      'user-admin-1',
      'user-docente-1',
      'user-docente-2',
      'user-estudiante-1',
      'user-estudiante-2',
      'user-estudiante-3',
      'user-estudiante-4'
    ]);
    const FAKE_EMAILS = new Set([
      'admin@sena.edu.co',
      'instructor.garcia@sena.edu.co',
      'elena.ramos@sena.edu.co',
      'lmorales@misena.edu.co',
      'mrodriguez@misena.edu.co',
      'svalenzuela@misena.edu.co',
      'cbenitez@misena.edu.co'
    ]);
    const FAKE_BOARD_IDS = new Set([
      'board-sustainable-cities',
      'board-adso-software',
      'board-ciencias-1',
      'board-literatura-2',
      'board-stem-3',
      'board-historia-4'
    ]);

    if (dbData.users && dbData.users.length > 0) {
      const map = new Map<string, User>();
      this.users.forEach(u => {
        if (!FAKE_USER_IDS.has(u.id) && !(u.email && FAKE_EMAILS.has(u.email.toLowerCase()))) {
          map.set(u.id, u);
        }
      });
      dbData.users.forEach(u => {
        if (!FAKE_USER_IDS.has(u.id) && !(u.email && FAKE_EMAILS.has(u.email.toLowerCase()))) {
          const existing = map.get(u.id);
          const merged: User = {
            ...u,
            ...existing,
            passwordHash: u.passwordHash || existing?.passwordHash
          };
          migrateLegacyUserPassword(merged);
          map.set(u.id, merged);
        }
      });
      this.users = Array.from(map.values()).map(u => {
        migrateLegacyUserPassword(u);
        return u;
      });
    }
    if (dbData.boards && dbData.boards.length > 0) {
      const map = new Map<string, Board>();
      this.boards.forEach(b => {
        if (!this.deletedBoardIds.includes(b.id) && !FAKE_BOARD_IDS.has(b.id)) {
          map.set(b.id, b);
        }
      });
      dbData.boards.forEach(b => {
        if (!this.deletedBoardIds.includes(b.id) && !FAKE_BOARD_IDS.has(b.id)) {
          map.set(b.id, { ...map.get(b.id), ...b, isDemo: false });
        }
      });
      this.boards = Array.from(map.values());
    }
    if (dbData.posts && dbData.posts.length > 0) {
      const map = new Map<string, Post>();
      this.posts.forEach(p => {
        if (!this.deletedPostIds.includes(p.id) && !(p.boardId && FAKE_BOARD_IDS.has(p.boardId))) {
          map.set(p.id, p);
        }
      });
      dbData.posts.forEach(p => {
        if (!this.deletedPostIds.includes(p.id) && !(p.boardId && FAKE_BOARD_IDS.has(p.boardId))) {
          map.set(p.id, { ...map.get(p.id), ...p });
        }
      });
      this.posts = Array.from(map.values());
    }
    if (dbData.comments && dbData.comments.length > 0) {
      const map = new Map<string, Comment>();
      this.comments.forEach(c => map.set(c.id, c));
      dbData.comments.forEach(c => map.set(c.id, { ...map.get(c.id), ...c }));
      this.comments = Array.from(map.values());
    }
    if (dbData.materials && dbData.materials.length > 0) {
      const map = new Map<string, LearningMaterial>();
      this.materials.forEach(m => {
        if (!this.deletedMaterialIds.includes(m.id)) {
          map.set(m.id, m);
        }
      });
      dbData.materials.forEach(m => {
        if (!this.deletedMaterialIds.includes(m.id)) {
          map.set(m.id, { ...map.get(m.id), ...m });
        }
      });
      this.materials = Array.from(map.values());
    }
    this.saveToDisk();
  }

  // Users & Auth
  getUsers(): User[] {
    return this.users.map(u => sanitizeUser(u));
  }

  getUserById(id: string): User | undefined {
    const user = this.users.find(u => u.id === id);
    if (!user) return undefined;
    return sanitizeUser(user);
  }

  getRawUserById(id: string): User | undefined {
    const user = this.users.find(u => u.id === id);
    return user ? { ...user } : undefined;
  }

  getRawUsersByEmail(email: string): User[] {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return [];
    return this.users
      .filter(u => (u.email || '').trim().toLowerCase() === cleanEmail)
      .map(u => ({ ...u }));
  }

  private findMatchingUsers(identifier: string): User[] {
    const cleanId = (identifier || '').trim().toLowerCase();
    if (!cleanId) return [];
    return this.users.filter(u =>
      (u.email || '').trim().toLowerCase() === cleanId ||
      (u.documentNumber && u.documentNumber.trim().toLowerCase() === cleanId)
    );
  }

  private syncPasswordHashAcrossDuplicates(targetUser: User, newHash: string): User[] {
    const cleanEmail = (targetUser.email || '').trim().toLowerCase();
    const now = new Date().toISOString();
    const updated: User[] = [];

    for (const u of this.users) {
      if (u.id === targetUser.id || (cleanEmail && (u.email || '').trim().toLowerCase() === cleanEmail)) {
        u.passwordHash = newHash;
        delete u.password;
        u.updatedAt = now;
        updated.push(u);
      }
    }
    return updated;
  }

  getCurrentUser(): User {
    const user = this.users.find(u => u.id === this.currentUserId) || this.users[0];
    return sanitizeUser(user);
  }

  setCurrentUser(userId: string): User | null {
    const user = this.users.find(u => u.id === userId);
    if (user) {
      this.currentUserId = user.id;
      return sanitizeUser(user);
    }
    return null;
  }

  login(identifier: string, password?: string): User {
    const cleanId = (identifier || '').trim().toLowerCase();
    const rawPassword = typeof password === 'string' ? password : '';

    if (!cleanId) {
      equalizeUnknownUserTiming(rawPassword);
      throw new AuthError(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS', 401);
    }

    const matches = this.findMatchingUsers(cleanId);
    if (matches.length === 0) {
      equalizeUnknownUserTiming(rawPassword);
      throw new AuthError(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS', 401);
    }

    // Migrate any leftover legacy plaintext password in memory before verification
    let migratedAny = false;
    for (const candidate of matches) {
      if (migrateLegacyUserPassword(candidate)) {
        migratedAny = true;
      }
    }
    if (migratedAny) {
      this.saveToDisk();
    }

    // Check if this is one of the existing migrated accounts without a stored password
    const accountsWithPassword = matches.filter(u => isPasswordHash(u.passwordHash));
    if (accountsWithPassword.length === 0) {
      throw new AuthError(
        'Tu cuenta existente requiere definir una nueva contraseña para continuar. Verifica tu correo y número de documento.',
        'PASSWORD_SETUP_REQUIRED',
        403
      );
    }

    // Apply the exact same password validation rules used during registration
    const passCheck = validatePasswordForLogin(rawPassword);
    if (!passCheck.valid) {
      equalizeUnknownUserTiming(rawPassword);
      throw new AuthError(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS', 401);
    }

    const authenticatedUser = accountsWithPassword.find(candidate =>
      verifyPassword(passCheck.normalized, candidate.passwordHash)
    );

    if (!authenticatedUser) {
      throw new AuthError(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS', 401);
    }

    this.currentUserId = authenticatedUser.id;
    return sanitizeUser(authenticatedUser);
  }

  setupInitialPassword(email: string, documentNumber: string, newPassword: string): User {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanDoc = (documentNumber || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@') || !cleanDoc) {
      throw new AuthError(
        'Debes ingresar tu correo electrónico y tu número de documento registrados.',
        'VALIDATION_ERROR',
        400
      );
    }

    const passCheck = validatePassword(newPassword);
    if (!passCheck.valid) {
      throw new AuthError(passCheck.error || 'Contraseña inválida.', 'VALIDATION_ERROR', 400);
    }

    const matches = this.users.filter(u =>
      (u.email || '').trim().toLowerCase() === cleanEmail &&
      Boolean(u.documentNumber && u.documentNumber.trim().toLowerCase() === cleanDoc)
    );

    if (matches.length === 0) {
      throw new AuthError(
        'No pudimos verificar tu correo y número de documento. Revisa tus datos e intenta de nuevo.',
        'VALIDATION_ERROR',
        400
      );
    }

    // Only allow initial password setup for accounts that do not yet have a password hash
    if (matches.some(u => isPasswordHash(u.passwordHash))) {
      throw new AuthError(
        'Esta cuenta ya tiene una contraseña configurada. Inicia sesión normalmente o usa "Recuperar contraseña".',
        'VALIDATION_ERROR',
        400
      );
    }

    const hashed = hashPassword(passCheck.normalized);
    this.syncPasswordHashAcrossDuplicates(matches[0], hashed);

    this.currentUserId = matches[0].id;
    this.saveToDisk();
    return sanitizeUser(matches[0]);
  }

  register(data: RegisterRequest): User {
    const cleanEmail = (data.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new AuthError('Debes proporcionar un correo electrónico válido.', 'VALIDATION_ERROR', 400);
    }

    const cleanName = (data.name || '').trim();
    if (!cleanName || cleanName.length < 3) {
      throw new AuthError('Debes ingresar tu nombre y apellido completo.', 'VALIDATION_ERROR', 400);
    }

    const passCheck = validatePassword(data.password);
    if (!passCheck.valid) {
      throw new AuthError(passCheck.error || 'Contraseña inválida.', 'VALIDATION_ERROR', 400);
    }

    // Check duplicate email
    const emailExists = this.users.some(u => (u.email || '').trim().toLowerCase() === cleanEmail);
    if (emailExists) {
      throw new AuthError('Ya existe una cuenta registrada con este correo electrónico.', 'VALIDATION_ERROR', 400);
    }

    const cleanDoc = (data.documentNumber || '').trim();
    if (cleanDoc) {
      const docExists = this.users.some(
        u => u.documentNumber && u.documentNumber.trim().toLowerCase() === cleanDoc.toLowerCase()
      );
      if (docExists) {
        throw new AuthError('Ya existe una cuenta registrada con este número de documento.', 'VALIDATION_ERROR', 400);
      }
    }

    const userType: UserType = data.userType || (data.role === 'admin' ? 'admin' : data.role === 'docente' ? 'instructor' : 'aprendiz');
    const role: UserRole = userType === 'admin' ? 'admin' : userType === 'instructor' ? 'docente' : 'estudiante';
    const isInstitutional = isInstitutionalEmail(cleanEmail);

    const newUser: User = {
      id: `user-${userType}-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      userType,
      role,
      passwordHash: hashPassword(passCheck.normalized),
      documentType: data.documentType || (userType === 'admin' || userType === 'instructor' ? 'CC' : 'TI'),
      documentNumber: cleanDoc || undefined,
      regional: (data.regional || '').trim() || 'Regional Distrito Capital',
      center: (data.center || '').trim() || (userType === 'admin' ? 'Dirección General SENA' : userType === 'instructor' ? 'Centro de Gestión de Mercados, Logística y TI' : 'Centro de Formación'),
      phone: (data.phone || '').trim() || undefined,
      isInstitutionalEmailVerified: isInstitutional,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanName)}&backgroundColor=${userType === 'admin' ? 'd97706' : userType === 'instructor' ? '39a900' : '00324d'}`,
      // Caracterización adicional
      instructorVinculacion: data.instructorVinculacion,
      knowledgeNetwork: data.knowledgeNetwork,
      academicLevel: data.academicLevel,
      competencies: data.competencies,
      assignedFichas: data.assignedFichas,
      ficha: data.ficha,
      trainingProgram: data.trainingProgram,
      trainingLevel: data.trainingLevel,
      jornada: data.jornada,
      stage: data.stage,
      poblacion: data.poblacion
    };

    this.users.unshift(newUser);
    this.currentUserId = newUser.id;
    this.saveToDisk();

    return sanitizeUser(newUser);
  }

  requestPasswordRecovery(identifier: string): {
    success: boolean;
    maskedEmail: string;
    userName: string;
    userType: string;
    recoveryCode: string;
    expiresInMinutes: number;
    message: string;
  } {
    const cleanId = (identifier || '').trim().toLowerCase();
    if (!cleanId) {
      throw new AuthError('Por favor ingresa tu correo electrónico o número de documento.', 'VALIDATION_ERROR', 400);
    }

    const matches = this.findMatchingUsers(cleanId);
    const user = matches[0];

    if (!user) {
      throw new AuthError('No se encontró ninguna cuenta registrada con los datos ingresados.', 'VALIDATION_ERROR', 404);
    }

    // Generate cryptographically random 6-digit recovery code (e.g. SENA-582914)
    const randomNum = crypto.randomInt(100000, 1000000);
    const recoveryCode = `SENA-${randomNum}`;
    const expiresAt = Date.now() + 15 * 60 * 1000; // 15 mins

    for (const candidate of matches) {
      (candidate as any).recoveryCode = recoveryCode;
      (candidate as any).recoveryExpires = expiresAt;
    }

    this.saveToDisk();

    // Mask email for privacy (e.g. j***r@gmail.com)
    const [namePart, domainPart] = user.email.split('@');
    let maskedName = namePart;
    if (namePart.length > 2) {
      maskedName = `${namePart[0]}${'*'.repeat(Math.max(1, namePart.length - 2))}${namePart[namePart.length - 1]}`;
    } else {
      maskedName = `${namePart[0]}*`;
    }
    const maskedEmail = `${maskedName}@${domainPart || 'sena.edu.co'}`;

    return {
      success: true,
      maskedEmail,
      userName: user.name,
      userType: user.userType || (user.role === 'admin' ? 'admin' : user.role === 'docente' ? 'instructor' : 'aprendiz'),
      recoveryCode,
      expiresInMinutes: 15,
      message: `Código de recuperación generado exitosamente para ${user.name}`
    };
  }

  resetPassword(identifier: string, code: string, newPass: string): User {
    const cleanId = (identifier || '').trim().toLowerCase();
    const cleanCode = (code || '').trim().toUpperCase();

    const passCheck = validatePassword(newPass);
    if (!passCheck.valid) {
      throw new AuthError(passCheck.error || 'Contraseña inválida.', 'VALIDATION_ERROR', 400);
    }

    const matches = this.findMatchingUsers(cleanId);
    const user = matches.find(u => Boolean((u as any).recoveryCode)) || matches[0];

    if (!user) {
      throw new AuthError('No se encontró una cuenta asociada a los datos ingresados.', 'VALIDATION_ERROR', 400);
    }

    const storedCode = ((user as any).recoveryCode || '').trim().toUpperCase();
    const expires = (user as any).recoveryExpires || 0;

    if (!storedCode) {
      throw new AuthError('No hay un código de recuperación activo. Por favor solicita uno nuevo.', 'VALIDATION_ERROR', 400);
    }

    const normalizedInputCode = cleanCode.replace(/^SENA-/, '');
    const normalizedStoredCode = storedCode.replace(/^SENA-/, '');
    const inputBuf = Buffer.from(normalizedInputCode, 'utf8');
    const storedBuf = Buffer.from(normalizedStoredCode, 'utf8');
    const matchesStored =
      inputBuf.length === storedBuf.length &&
      inputBuf.length > 0 &&
      crypto.timingSafeEqual(inputBuf, storedBuf);

    if (!matchesStored) {
      throw new AuthError('El código de verificación es incorrecto. Verifica el código digitado.', 'VALIDATION_ERROR', 400);
    }

    if (expires && Date.now() > expires) {
      throw new AuthError('El código de verificación ha expirado (validez: 15 minutos). Por favor solicita uno nuevo.', 'VALIDATION_ERROR', 400);
    }

    const hashed = hashPassword(passCheck.normalized);
    const updatedUsers = this.syncPasswordHashAcrossDuplicates(user, hashed);
    for (const u of updatedUsers) {
      delete (u as any).recoveryCode;
      delete (u as any).recoveryExpires;
    }

    this.currentUserId = user.id;
    this.saveToDisk();

    return sanitizeUser(user);
  }

  adminResetUserPassword(userId: string, newPass?: string): { user: User; generatedPassword?: string; recoveryCode: string } {
    const user = this.users.find(u => u.id === userId);
    if (!user) {
      throw new AuthError('Usuario no encontrado en el sistema.', 'VALIDATION_ERROR', 404);
    }

    let passwordToSet: string;
    let generatedPassword: string | undefined;

    if (typeof newPass === 'string' && newPass.length > 0) {
      const passCheck = validatePassword(newPass);
      if (!passCheck.valid) {
        throw new AuthError(passCheck.error || 'Contraseña inválida.', 'VALIDATION_ERROR', 400);
      }
      passwordToSet = passCheck.normalized;
    } else {
      passwordToSet = generateSecureTempPassword();
      generatedPassword = passwordToSet;
    }

    const hashed = hashPassword(passwordToSet);
    this.syncPasswordHashAcrossDuplicates(user, hashed);

    const randomNum = crypto.randomInt(100000, 1000000);
    const recoveryCode = `SENA-${randomNum}`;
    (user as any).recoveryCode = recoveryCode;
    (user as any).recoveryExpires = Date.now() + 60 * 60 * 1000; // 1 hora de vigencia

    this.saveToDisk();

    return {
      user: sanitizeUser(user),
      generatedPassword,
      recoveryCode
    };
  }

  characterizeUser(data: CharacterizeUserRequest): User {
    const cleanEmail = (data.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new AuthError('Debes proporcionar un correo electrónico válido.', 'VALIDATION_ERROR', 400);
    }
    const cleanName = (data.name || '').trim();
    if (!cleanName || cleanName.length < 3) {
      throw new AuthError('Debes ingresar el nombre y apellidos completos.', 'VALIDATION_ERROR', 400);
    }

    const passCheck = validatePassword(data.password);
    if (!passCheck.valid) {
      throw new AuthError(passCheck.error || 'Contraseña inválida.', 'VALIDATION_ERROR', 400);
    }

    const isInstitutional = isInstitutionalEmail(cleanEmail);

    const userType: UserType = data.userType || (cleanEmail === 'admin@sena.edu.co' ? 'admin' : cleanEmail.endsWith('@sena.edu.co') ? 'instructor' : 'aprendiz');
    const role: UserRole = userType === 'admin' ? 'admin' : userType === 'instructor' ? 'docente' : 'estudiante';

    // Check duplicate email
    const emailExists = this.users.some(u => (u.email || '').trim().toLowerCase() === cleanEmail);
    if (emailExists) {
      throw new AuthError('Ya existe una cuenta registrada con este correo electrónico.', 'VALIDATION_ERROR', 400);
    }

    const cleanDoc = (data.documentNumber || '').trim();
    if (cleanDoc) {
      const docExists = this.users.some(
        u => u.documentNumber && u.documentNumber.trim().toLowerCase() === cleanDoc.toLowerCase()
      );
      if (docExists) {
        throw new AuthError('Ya existe una cuenta registrada con este número de documento.', 'VALIDATION_ERROR', 400);
      }
    }

    const newUser: User = {
      id: `user-${userType}-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      userType,
      role,
      passwordHash: hashPassword(passCheck.normalized),
      documentType: data.documentType || (userType === 'admin' || userType === 'instructor' ? 'CC' : 'TI'),
      documentNumber: cleanDoc || undefined,
      regional: (data.regional || '').trim() || 'Regional Distrito Capital',
      center: (data.center || '').trim() || (userType === 'admin' ? 'Dirección General SENA' : userType === 'instructor' ? 'Centro de Gestión de Mercados, Logística y TI' : 'Centro de Formación'),
      phone: (data.phone || '').trim() || undefined,
      isInstitutionalEmailVerified: isInstitutional,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanName)}&backgroundColor=${userType === 'admin' ? 'd97706' : userType === 'instructor' ? '39a900' : '00324d'}`,
      // Instructor fields
      instructorVinculacion: data.instructorVinculacion,
      knowledgeNetwork: data.knowledgeNetwork,
      academicLevel: data.academicLevel,
      competencies: data.competencies,
      assignedFichas: data.assignedFichas,
      // Aprendiz fields
      ficha: data.ficha,
      trainingProgram: data.trainingProgram,
      trainingLevel: data.trainingLevel,
      jornada: data.jornada,
      stage: data.stage,
      poblacion: data.poblacion
    };

    this.users.unshift(newUser);
    this.currentUserId = newUser.id;
    this.saveToDisk();
    return sanitizeUser(newUser);
  }

  updateUserCharacterization(id: string, data: Partial<CharacterizeUserRequest>): User {
    const userIndex = this.users.findIndex(u => u.id === id);
    if (userIndex === -1) {
      throw new AuthError('Usuario no encontrado.', 'VALIDATION_ERROR', 404);
    }

    const current = this.users[userIndex];
    const newUserType = data.userType || current.userType || (current.role === 'admin' ? 'admin' : current.role === 'docente' ? 'instructor' : 'aprendiz');
    const newRole: UserRole = newUserType === 'admin' ? 'admin' : newUserType === 'instructor' ? 'docente' : 'estudiante';

    const cleanName = data.name ? data.name.trim() : current.name;
    const cleanEmail = data.email ? data.email.trim().toLowerCase() : current.email;

    const { password: rawIncomingPassword, ...restData } = data;
    let nextPasswordHash = current.passwordHash;

    if (typeof rawIncomingPassword === 'string' && rawIncomingPassword.length > 0) {
      const passCheck = validatePassword(rawIncomingPassword);
      if (!passCheck.valid) {
        throw new AuthError(passCheck.error || 'Contraseña inválida.', 'VALIDATION_ERROR', 400);
      }
      nextPasswordHash = hashPassword(passCheck.normalized);
    }

    const updatedUser: User = {
      ...current,
      ...restData,
      name: cleanName,
      email: cleanEmail,
      userType: newUserType,
      role: newRole,
      passwordHash: nextPasswordHash,
      isInstitutionalEmailVerified: isInstitutionalEmail(cleanEmail),
      updatedAt: new Date().toISOString()
    };
    delete updatedUser.password;

    this.users[userIndex] = updatedUser;
    if (typeof rawIncomingPassword === 'string' && rawIncomingPassword.length > 0 && nextPasswordHash) {
      this.syncPasswordHashAcrossDuplicates(updatedUser, nextPasswordHash);
    }

    this.saveToDisk();
    return sanitizeUser(updatedUser);
  }

  deleteUser(id: string): boolean {
    const userIndex = this.users.findIndex(u => u.id === id);
    if (userIndex === -1) {
      throw new Error('Usuario no encontrado.');
    }
    const target = this.users[userIndex];
    if (target.role === 'admin' || target.userType === 'admin') {
      throw new Error('El Administrador Principal está protegido institucionalmente y no puede ser eliminado.');
    }
    if (this.users.length <= 1) {
      throw new Error('No es posible eliminar el único usuario del sistema.');
    }
    const [deleted] = this.users.splice(userIndex, 1);
    if (this.currentUserId === deleted.id) {
      this.currentUserId = this.users[0]?.id || 'user-admin-1';
    }
    this.saveToDisk();
    return true;
  }

  getCharacterizationStats(): CharacterizationStats {
    const totalUsers = this.users.length;
    const totalAdmins = this.users.filter(u => u.userType === 'admin' || u.role === 'admin').length;
    const totalInstructores = this.users.filter(u => u.userType === 'instructor' || u.role === 'docente').length;
    const totalAprendices = this.users.filter(u => u.userType === 'aprendiz' || u.role === 'estudiante').length;

    const fichasSet = new Set<string>();
    const regionalesSet = new Set<string>();
    const networksSet = new Set<string>();

    this.users.forEach(u => {
      if (u.ficha) fichasSet.add(u.ficha);
      if (u.assignedFichas) u.assignedFichas.forEach(f => fichasSet.add(f));
      if (u.regional) regionalesSet.add(u.regional);
      if (u.knowledgeNetwork) networksSet.add(u.knowledgeNetwork);
    });

    return {
      totalUsers,
      totalAdmins,
      totalInstructores,
      totalAprendices,
      totalFichas: fichasSet.size,
      fichas: Array.from(fichasSet),
      regionales: Array.from(regionalesSet),
      networks: Array.from(networksSet)
    };
  }

  logout(): boolean {
    return true;
  }

  // Boards
  getBoards(): Board[] {
    const demoIds = ['board-sustainable-cities', 'board-adso-software', 'board-ciencias-1', 'board-literatura-2', 'board-stem-3', 'board-historia-4'];
    return [...this.boards]
      .map(b => ({
        ...b,
        isDemo: b.isDemo !== undefined ? Boolean(b.isDemo) : demoIds.includes(b.id)
      }))
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }

  getBoardById(id: string): Board | undefined {
    return this.boards.find(b => b.id === id);
  }

  validateBoardAccess(boardId: string, accessCode: string): boolean {
    const board = this.getBoardById(boardId);
    if (!board) return false;
    const cleanGiven = (accessCode || '').trim().toUpperCase();
    const cleanActual = (board.accessCode || '').trim().toUpperCase();
    return cleanGiven === cleanActual;
  }

  updateBoardAccessCode(boardId: string, newCode: string): Board {
    const board = this.getBoardById(boardId);
    if (!board) throw new Error('Tablero no encontrado');
    const clean = (newCode || '').trim().toUpperCase();
    if (!clean || clean.length < 3) {
      throw new Error('El código de acceso debe tener al menos 3 caracteres.');
    }
    board.accessCode = clean;
    this.saveToDisk();
    return board;
  }

  createBoard(boardData: Partial<Board>, requestingUserId?: string): Board {
    let user: User | undefined;
    if (requestingUserId) {
      user = this.users.find(u => u.id === requestingUserId);
    }
    if (!user && boardData.creatorId) {
      user = this.users.find(u => u.id === boardData.creatorId);
    }
    if (!user) {
      user = this.getCurrentUser();
    }

    const isInstructorOrAdmin =
      user.role === 'docente' ||
      user.userType === 'instructor' ||
      user.role === 'admin' ||
      user.userType === 'admin';

    if (!isInstructorOrAdmin) {
      throw new Error('Acceso denegado: Solo los instructores y administradores SENA pueden crear y configurar nuevos muros de formación.');
    }

    // Determine real instructor / creator name:
    // Respect client-entered creatorName, or fall back to user.name
    const effectiveCreatorName = (boardData.creatorName && boardData.creatorName.trim())
      || (user ? user.name : 'Instructor SENA');
    const effectiveCreatorId = boardData.creatorId || user?.id || 'user-docente-1';

    const newBoard: Board = {
      id: boardData.id || `board-${Date.now()}`,
      title: boardData.title || 'Nuevo Muro SENA',
      subject: boardData.subject || 'Formación Profesional Integral',
      description: boardData.description || '',
      announcement: boardData.announcement || '',
      coverColor: boardData.coverColor || '#39A900',
      coverPattern: boardData.coverPattern || 'dots',
      coverImage: boardData.coverImage,
      backgroundImage: boardData.backgroundImage,
      backgroundOverlay: boardData.backgroundOverlay || 'glass',
      backgroundBlur: boardData.backgroundBlur ?? true,
      layoutType: boardData.layoutType || 'columns',
      privacy: boardData.privacy || 'code',
      accessCode: (boardData.accessCode || generateCode()).toUpperCase(),
      creatorId: effectiveCreatorId,
      creatorName: effectiveCreatorName,
      createdAt: new Date().toISOString(),
      tags: boardData.tags || ['SENA', 'Formación'],
      columns: boardData.columns || [
        { id: `col-${Date.now()}-1`, title: '1. Fase Análisis', order: 1 },
        { id: `col-${Date.now()}-2`, title: '2. Fase Planeación', order: 2 },
        { id: `col-${Date.now()}-3`, title: '3. Fase Ejecución', order: 3 },
        { id: `col-${Date.now()}-4`, title: '4. Fase Evaluación', order: 4 }
      ],
      allowedEvidenceTypes: boardData.allowedEvidenceTypes || ['text', 'image', 'video', 'link', 'document', 'audio'],
      isDemo: false
    };

    this.boards.unshift(newBoard);
    this.deletedBoardIds = this.deletedBoardIds.filter(bid => bid !== newBoard.id);
    this.saveToDisk();
    return newBoard;
  }

  updateBoard(id: string, updates: Partial<Board>): Board | null {
    const index = this.boards.findIndex(b => b.id === id);
    if (index === -1) return null;
    this.boards[index] = {
      ...this.boards[index],
      ...updates,
      ...(updates.creatorName ? { creatorName: updates.creatorName.trim() } : {})
    };
    this.saveToDisk();
    return this.boards[index];
  }

  deleteBoard(id: string): boolean {
    const initialCount = this.boards.length;
    this.boards = this.boards.filter(b => b.id !== id);
    this.posts = this.posts.filter(p => p.boardId !== id);
    this.materials = this.materials.filter(m => m.boardId !== id);
    if (!this.deletedBoardIds.includes(id)) {
      this.deletedBoardIds.push(id);
    }
    this.saveToDisk();
    return this.boards.length < initialCount || this.deletedBoardIds.includes(id);
  }

  joinBoardByCode(code: string): Board | null {
    const cleanCode = code.trim().toUpperCase();
    const board = this.boards.find(b => b.accessCode.toUpperCase() === cleanCode);
    return board || null;
  }

  // Posts
  getPostsByBoard(boardId: string): Post[] {
    return this.posts.filter(p => p.boardId === boardId);
  }

  getPostById(id: string): Post | undefined {
    return this.posts.find(p => p.id === id);
  }

  createPost(postData: Partial<Post>, requestingUserId?: string): Post {
    let authorUser: User | undefined;
    if (requestingUserId) {
      authorUser = this.getUserById(requestingUserId);
    }
    if (!authorUser && postData.authorId) {
      authorUser = this.getUserById(postData.authorId);
    }
    if (!authorUser) {
      authorUser = this.getCurrentUser();
    }

    const board = this.getBoardById(postData.boardId || '');
    const isDocenteOrAdmin = authorUser?.role === 'docente' || authorUser?.role === 'admin' || authorUser?.userType === 'instructor' || authorUser?.userType === 'admin';
    if (board?.isFrozen && !isDocenteOrAdmin) {
      throw new Error(board.frozenMessage || 'El muro se encuentra congelado por el instructor. No se permiten nuevas evidencias.');
    }

    const effectiveAuthorName = (postData.authorName && postData.authorName.trim())
      || authorUser?.name
      || 'Aprendiz SENA';
    const effectiveAuthorId = postData.authorId || authorUser?.id || `user-gen-${Date.now()}`;
    const effectiveAuthorRole = postData.authorRole || authorUser?.role || 'estudiante';
    const effectiveAuthorAvatar = postData.authorAvatar
      || authorUser?.avatar
      || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(effectiveAuthorName)}&backgroundColor=dcfce7`;

    // Ensure valid column ID: NEVER leave columnId unassigned in a column-based board
    let effectiveColumnId = postData.columnId;
    if (board && board.columns && board.columns.length > 0) {
      const validColIds = board.columns.map(c => c.id);
      if (!effectiveColumnId || !validColIds.includes(effectiveColumnId)) {
        effectiveColumnId = board.columns[0].id;
      }
    }

    const rawTitle = (postData.title && postData.title.trim()) || '';
    const rawContent = (postData.content && postData.content.trim()) || '';
    const effectiveTitle = rawTitle
      || (rawContent ? rawContent.split('\n')[0].slice(0, 80) : '')
      || (postData.fileName ? postData.fileName.replace(/\.[^/.]+$/, '') : '')
      || (postData.mediaTitle && postData.mediaTitle.trim())
      || 'Evidencia de Aprendizaje';

    const newPost: Post = {
      id: `post-${Date.now()}`,
      boardId: postData.boardId || '',
      columnId: effectiveColumnId,
      authorId: effectiveAuthorId,
      authorName: effectiveAuthorName,
      authorRole: effectiveAuthorRole,
      authorAvatar: effectiveAuthorAvatar,
      title: effectiveTitle,
      content: rawContent,
      evidenceType: postData.evidenceType || 'text',
      mediaUrl: postData.mediaUrl,
      mediaTitle: postData.mediaTitle,
      fileName: postData.fileName,
      fileSize: postData.fileSize,
      mimeType: postData.mimeType,
      externalLink: postData.externalLink,
      audioUrl: postData.audioUrl,
      tags: postData.tags || [],
      dueDate: postData.dueDate,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: postData.status || 'entregada',
      reactions: postData.reactions || {},
      likes: postData.likes || [],
      imageDataUrls: postData.imageDataUrls || [],
      linkUrls: postData.linkUrls || [],
      commentsCount: 0,
      posX: Math.round(postData.posX ?? Math.floor(Math.random() * 400 + 40)),
      posY: Math.round(postData.posY ?? Math.floor(Math.random() * 300 + 40)),
      pinned: postData.pinned || false,
      color: postData.color || '#ffffff'
    };

    this.posts.unshift(newPost);
    this.deletedPostIds = this.deletedPostIds.filter(pid => pid !== newPost.id);
    this.saveToDisk();
    return newPost;
  }

  updatePost(id: string, updates: Partial<Post>): Post | null {
    const index = this.posts.findIndex(p => p.id === id);
    if (index === -1) return null;
    const existing = this.posts[index];
    const board = this.getBoardById(existing.boardId);

    let resolvedColumnId = updates.columnId !== undefined ? updates.columnId : existing.columnId;
    if (board && board.columns && board.columns.length > 0) {
      const validColIds = board.columns.map(c => c.id);
      if (resolvedColumnId && !validColIds.includes(resolvedColumnId)) {
        resolvedColumnId = board.columns[0].id;
      }
    }

    const updatedTitle = updates.title !== undefined
      ? (updates.title.trim() || existing.title)
      : existing.title;
    const updatedContent = updates.content !== undefined
      ? updates.content.trim()
      : existing.content;

    const sanitizedUpdates: Partial<Post> = {
      ...updates,
      ...(updates.posX !== undefined ? { posX: Math.round(updates.posX) } : {}),
      ...(updates.posY !== undefined ? { posY: Math.round(updates.posY) } : {}),
    };

    // Preserve original stored data URLs if frontend sends back the /api/media/ proxy URL unchanged
    if (
      typeof sanitizedUpdates.mediaUrl === 'string' &&
      sanitizedUpdates.mediaUrl.startsWith(`/api/media/${id}/`) &&
      existing.mediaUrl
    ) {
      sanitizedUpdates.mediaUrl = existing.mediaUrl;
    }
    if (
      typeof sanitizedUpdates.audioUrl === 'string' &&
      sanitizedUpdates.audioUrl.startsWith(`/api/media/${id}/`) &&
      existing.audioUrl
    ) {
      sanitizedUpdates.audioUrl = existing.audioUrl;
    }
    if (Array.isArray(sanitizedUpdates.imageDataUrls) && Array.isArray(existing.imageDataUrls)) {
      sanitizedUpdates.imageDataUrls = sanitizedUpdates.imageDataUrls.map((u, idx) =>
        typeof u === 'string' && u.startsWith(`/api/media/${id}/`) && existing.imageDataUrls?.[idx]
          ? existing.imageDataUrls[idx]
          : u
      );
    }

    this.posts[index] = {
      ...existing,
      ...sanitizedUpdates,
      columnId: resolvedColumnId,
      title: updatedTitle,
      content: updatedContent,
      updatedAt: new Date().toISOString()
    };
    this.saveToDisk();
    return this.posts[index];
  }

  deletePost(id: string): boolean {
    const initialCount = this.posts.length;
    this.posts = this.posts.filter(p => p.id !== id);
    this.comments = this.comments.filter(c => c.postId !== id);
    if (!this.deletedPostIds.includes(id)) {
      this.deletedPostIds.push(id);
    }
    this.saveToDisk();
    return this.posts.length < initialCount;
  }

  // Like toggle (Heart like from alfredang/padlet)
  toggleLike(postId: string, requestingUserId?: string): Post | null {
    const post = this.getPostById(postId);
    if (!post) return null;
    const user = (requestingUserId ? this.getUserById(requestingUserId) : null) || this.getCurrentUser();

    if (!post.likes) post.likes = [];
    const idx = post.likes.indexOf(user.id);
    if (idx > -1) {
      post.likes.splice(idx, 1);
    } else {
      post.likes.push(user.id);
    }
    post.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return post;
  }

  // Pinned post toggle (from alfredang/padlet)
  togglePin(postId: string): Post | null {
    const post = this.getPostById(postId);
    if (!post) return null;
    post.pinned = !post.pinned;
    post.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return post;
  }

  // Set Announcement Banner (from alfredang/padlet)
  setAnnouncement(boardId: string, announcement: string): Board | null {
    const board = this.getBoardById(boardId);
    if (!board) return null;
    board.announcement = announcement;
    this.saveToDisk();
    return board;
  }

  // Section / Column management (from alfredang/padlet)
  addSection(boardId: string, title: string): Board | null {
    const board = this.getBoardById(boardId);
    if (!board) return null;
    const newSection = {
      id: `col-${Date.now()}`,
      title: title.trim(),
      order: (board.columns?.length || 0) + 1
    };
    board.columns = [...(board.columns || []), newSection];
    this.saveToDisk();
    return board;
  }

  deleteSection(boardId: string, sectionId: string): Board | null {
    const board = this.getBoardById(boardId);
    if (!board) return null;
    board.columns = (board.columns || []).filter(c => c.id !== sectionId);
    this.saveToDisk();
    return board;
  }

  updateSection(boardId: string, sectionId: string, title: string): Board | null {
    const board = this.getBoardById(boardId);
    if (!board) return null;
    const sec = board.columns?.find(c => c.id === sectionId);
    if (sec) {
      sec.title = title.trim();
      this.saveToDisk();
    }
    return board;
  }

  gradePost(
    id: string,
    gradeData: {
      score: number;
      maxScore?: number;
      feedback: string;
      status?: 'revisada' | 'pendiente';
      gradedByName?: string;
      judgment?: 'aprobado' | 'no_aprobado';
      scaleType?: 'numeric_100' | 'binary_sena';
    },
    requestingUserId?: string
  ): Post | null {
    const post = this.getPostById(id);
    if (!post) return null;
    let user: User | undefined;
    if (requestingUserId) {
      user = this.getUserById(requestingUserId);
    }
    if (!user) {
      user = this.getCurrentUser();
    }

    const effectiveGraderName = gradeData.gradedByName || user?.name || 'Instructor SENA';
    const normalizedScore = Math.max(0, Math.min(100, Number(gradeData.score) || 0));
    const effectiveJudgment: 'aprobado' | 'no_aprobado' =
      gradeData.judgment || (normalizedScore >= 70 ? 'aprobado' : 'no_aprobado');

    post.grade = {
      score: normalizedScore,
      maxScore: gradeData.maxScore || 100,
      feedback: gradeData.feedback,
      gradedAt: new Date().toISOString(),
      gradedByName: effectiveGraderName,
      judgment: effectiveJudgment,
      scaleType: gradeData.scaleType || 'numeric_100'
    };
    post.status = gradeData.status || 'revisada';
    post.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return post;
  }

  toggleReaction(postId: string, emoji: string, requestingUserId?: string): Post | null {
    const post = this.getPostById(postId);
    if (!post) return null;
    const user = (requestingUserId ? this.getUserById(requestingUserId) : null) || this.getCurrentUser();

    if (!post.reactions) post.reactions = {};
    if (!post.reactions[emoji]) post.reactions[emoji] = [];

    const existingIndex = post.reactions[emoji].indexOf(user.id);
    if (existingIndex > -1) {
      post.reactions[emoji].splice(existingIndex, 1);
      if (post.reactions[emoji].length === 0) {
        delete post.reactions[emoji];
      }
    } else {
      post.reactions[emoji].push(user.id);
    }

    this.saveToDisk();
    return post;
  }

  // Comments
  getCommentsByPost(postId: string): Comment[] {
    return this.comments.filter(c => c.postId === postId);
  }

  createComment(
    postId: string,
    content: string,
    requestingUserId?: string,
    commentData?: Partial<Comment>
  ): Comment | null {
    const post = this.getPostById(postId);
    if (!post) return null;
    let user: User | undefined;
    if (requestingUserId) {
      user = this.getUserById(requestingUserId);
    }
    if (!user && commentData?.authorId) {
      user = this.getUserById(commentData.authorId);
    }
    if (!user) {
      user = this.getCurrentUser();
    }

    const effectiveAuthorName = (commentData?.authorName && commentData.authorName.trim()) || user?.name || 'Usuario SENA';
    const effectiveAuthorId = commentData?.authorId || user?.id || 'guest';
    const effectiveAuthorRole = commentData?.authorRole || user?.role || 'estudiante';
    const effectiveAuthorAvatar = commentData?.authorAvatar || user?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(effectiveAuthorName)}`;

    const newComment: Comment = {
      id: `comment-${Date.now()}`,
      postId,
      authorId: effectiveAuthorId,
      authorName: effectiveAuthorName,
      authorRole: effectiveAuthorRole,
      authorAvatar: effectiveAuthorAvatar,
      content,
      createdAt: new Date().toISOString()
    };

    this.comments.push(newComment);
    post.commentsCount = (post.commentsCount || 0) + 1;
    this.saveToDisk();
    return newComment;
  }

  deleteComment(commentId: string): boolean {
    const comment = this.comments.find(c => c.id === commentId);
    if (!comment) return false;

    this.comments = this.comments.filter(c => c.id !== commentId);
    const post = this.getPostById(comment.postId);
    if (post && post.commentsCount > 0) {
      post.commentsCount--;
    }
    this.saveToDisk();
    return true;
  }

  // Export Board data as CSV
  exportBoardCSV(boardId: string): string {
    const board = this.getBoardById(boardId);
    if (!board) return '';
    const posts = this.getPostsByBoard(boardId);

    const headers = [
      'ID Evidencia',
      'Tablero',
      'Título',
      'Autor',
      'Rol',
      'Categoría / Etiquetas',
      'Tipo de Evidencia',
      'Likes (❤️)',
      'Estado',
      'Calificación',
      'Puntaje Máximo',
      'Retroalimentación Docente',
      'Fecha Creación',
      'Fecha Entrega',
      'Enlace / Archivo'
    ];

    const rows = posts.map(p => [
      `"${p.id}"`,
      `"${board.title.replace(/"/g, '""')}"`,
      `"${p.title.replace(/"/g, '""')}"`,
      `"${p.authorName.replace(/"/g, '""')}"`,
      `"${p.authorRole}"`,
      `"${(p.tags || []).join('; ').replace(/"/g, '""')}"`,
      `"${p.evidenceType}"`,
      p.likes?.length || 0,
      `"${p.status}"`,
      p.grade ? p.grade.score : 'Sin calificar',
      p.grade ? p.grade.maxScore : '-',
      p.grade ? `"${p.grade.feedback.replace(/"/g, '""')}"` : '""',
      `"${p.createdAt}"`,
      `"${p.dueDate || 'Sin fecha'}"`,
      `"${p.mediaUrl || p.externalLink || p.fileName || ''}"`
    ]);

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  // Learning Materials / Guías / Videos
  getMaterials(boardId?: string): LearningMaterial[] {
    if (!boardId || boardId === 'all') {
      return this.materials;
    }
    return this.materials.filter(m => !m.boardId || m.boardId === boardId);
  }

  getMaterialById(id: string): LearningMaterial | undefined {
    return this.materials.find(m => m.id === id);
  }

  createMaterial(materialData: Partial<LearningMaterial>, requestingUserId?: string): LearningMaterial {
    let user: User | undefined;
    if (requestingUserId) {
      user = this.users.find(u => u.id === requestingUserId);
    }
    if (!user && materialData.authorId) {
      user = this.users.find(u => u.id === materialData.authorId);
    }

    let bTitle = 'Repositorio General SENA';
    let targetBoard: Board | undefined;
    if (materialData.boardId) {
      targetBoard = this.getBoardById(materialData.boardId);
      if (targetBoard) {
        bTitle = targetBoard.title;
        const boardCreatorId = targetBoard.creatorId;
        if (!user && boardCreatorId) {
          user = this.users.find(u => u.id === boardCreatorId);
        }
      }
    }
    if (!user) {
      user = this.getCurrentUser();
    }

    const effectiveAuthorName = (materialData.authorName && materialData.authorName.trim()) 
      || user?.name 
      || targetBoard?.creatorName 
      || 'Instructor SENA';
    const effectiveAuthorId = materialData.authorId || user?.id || targetBoard?.creatorId || 'user-docente-1';
    const effectiveAuthorRole = materialData.authorRole || user?.role || 'docente';

    const newMaterial: LearningMaterial = {
      id: materialData.id || `mat-${Date.now()}`,
      boardId: materialData.boardId || '',
      boardTitle: materialData.boardTitle || bTitle,
      title: materialData.title || 'Nuevo Material de Aprendizaje',
      description: materialData.description || '',
      type: materialData.type || 'guia',
      url: materialData.url,
      fileName: materialData.fileName,
      fileSize: materialData.fileSize,
      mimeType: materialData.mimeType,
      duration: materialData.duration,
      competencia: materialData.competencia,
      ficha: materialData.ficha,
      authorId: effectiveAuthorId,
      authorName: effectiveAuthorName,
      authorRole: effectiveAuthorRole,
      createdAt: new Date().toISOString()
    };

    this.materials.unshift(newMaterial);
    this.deletedMaterialIds = this.deletedMaterialIds.filter(mid => mid !== newMaterial.id);
    this.saveToDisk();
    return newMaterial;
  }

  deleteMaterial(id: string): boolean {
    const initialCount = this.materials.length;
    this.materials = this.materials.filter(m => m.id !== id);
    if (!this.deletedMaterialIds.includes(id)) {
      this.deletedMaterialIds.push(id);
    }
    this.saveToDisk();
    return this.materials.length < initialCount || this.deletedMaterialIds.includes(id);
  }

  toggleFreezeBoard(id: string, isFrozen?: boolean, message?: string): Board | null {
    const board = this.getBoardById(id);
    if (!board) return null;
    const nextFrozen = isFrozen !== undefined ? isFrozen : !board.isFrozen;
    return this.updateBoard(id, {
      isFrozen: nextFrozen,
      frozenAt: nextFrozen ? new Date().toISOString() : undefined,
      frozenMessage: message || (nextFrozen ? 'El instructor ha congelado este muro. La recepción de nuevas evidencias está cerrada.' : undefined)
    });
  }

  getStorageStats(boardId?: string): FirebaseStorageStats {
    const TOTAL_LIMIT_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB standard Firebase Storage quota

    const parseBytes = (sizeStr?: string, defaultBytes = 0): number => {
      if (!sizeStr) return defaultBytes;
      const clean = sizeStr.trim();
      const match = clean.match(/^([\d.]+)\s*([a-zA-Z]+)?$/);
      if (!match) return defaultBytes;
      const val = parseFloat(match[1]);
      const unit = (match[2] || 'MB').toUpperCase();
      if (unit.startsWith('K')) return Math.round(val * 1024);
      if (unit.startsWith('M')) return Math.round(val * 1024 * 1024);
      if (unit.startsWith('G')) return Math.round(val * 1024 * 1024 * 1024);
      if (unit.startsWith('B')) return Math.round(val);
      return Math.round(val * 1024 * 1024);
    };

    const formatBytes = (bytes: number): string => {
      if (bytes <= 0) return '0 B';
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    };

    const estimatePostBytes = (post: Post): number => {
      if (post.fileSize) {
        return parseBytes(post.fileSize, 0);
      }
      if (post.mediaUrl && post.mediaUrl.startsWith('data:')) {
        return Math.round(post.mediaUrl.length * 0.75);
      }
      switch (post.evidenceType) {
        case 'image':
          return 1.8 * 1024 * 1024; // ~1.8 MB
        case 'document':
          return 2.5 * 1024 * 1024; // ~2.5 MB
        case 'video':
          return 15.4 * 1024 * 1024; // ~15.4 MB
        case 'audio':
          return 3.2 * 1024 * 1024; // ~3.2 MB
        case 'link':
        case 'text':
          return 24 * 1024; // minimal text payload
        default:
          return 500 * 1024;
      }
    };

    // Calculate project-wide usage across all posts and materials
    let projectUsedBytes = 0;
    let boardUsedBytes = 0;
    let boardEvidenceCount = 0;
    let totalEvidenceCount = this.posts.length;

    const byType = {
      images: { count: 0, bytes: 0, formatted: '0 MB' },
      documents: { count: 0, bytes: 0, formatted: '0 MB' },
      videos: { count: 0, bytes: 0, formatted: '0 MB' },
      audios: { count: 0, bytes: 0, formatted: '0 MB' },
      links: { count: 0, bytes: 0, formatted: '0 MB' },
      other: { count: 0, bytes: 0, formatted: '0 MB' },
    };

    // Process all posts
    for (const post of this.posts) {
      const bytes = estimatePostBytes(post);
      projectUsedBytes += bytes;

      const isCurrentBoard = !boardId || post.boardId === boardId;
      if (isCurrentBoard) {
        boardUsedBytes += bytes;
        boardEvidenceCount++;

        if (post.evidenceType === 'image') {
          byType.images.count++;
          byType.images.bytes += bytes;
        } else if (post.evidenceType === 'document') {
          byType.documents.count++;
          byType.documents.bytes += bytes;
        } else if (post.evidenceType === 'video') {
          byType.videos.count++;
          byType.videos.bytes += bytes;
        } else if (post.evidenceType === 'audio') {
          byType.audios.count++;
          byType.audios.bytes += bytes;
        } else if (post.evidenceType === 'link') {
          byType.links.count++;
          byType.links.bytes += bytes;
        } else {
          byType.other.count++;
          byType.other.bytes += bytes;
        }
      }
    }

    // Process learning materials (PDFs, files)
    for (const mat of this.materials) {
      const matBytes = mat.fileSize ? parseBytes(mat.fileSize, 2 * 1024 * 1024) : 1.5 * 1024 * 1024;
      projectUsedBytes += matBytes;

      const isCurrentBoard = !boardId || mat.boardId === boardId;
      if (isCurrentBoard) {
        boardUsedBytes += matBytes;
        if (mat.type === 'guia') {
          byType.documents.count++;
          byType.documents.bytes += matBytes;
        } else if (mat.type === 'video') {
          byType.videos.count++;
          byType.videos.bytes += matBytes;
        } else {
          byType.other.count++;
          byType.other.bytes += matBytes;
        }
      }
    }

    // Format category totals
    byType.images.formatted = formatBytes(byType.images.bytes);
    byType.documents.formatted = formatBytes(byType.documents.bytes);
    byType.videos.formatted = formatBytes(byType.videos.bytes);
    byType.audios.formatted = formatBytes(byType.audios.bytes);
    byType.links.formatted = formatBytes(byType.links.bytes);
    byType.other.formatted = formatBytes(byType.other.bytes);

    const projectFreeBytes = Math.max(0, TOTAL_LIMIT_BYTES - projectUsedBytes);
    const projectUsagePercentage = Math.min(100, parseFloat(((projectUsedBytes / TOTAL_LIMIT_BYTES) * 100).toFixed(2)));
    const boardUsagePercentage = Math.min(100, parseFloat(((boardUsedBytes / TOTAL_LIMIT_BYTES) * 100).toFixed(2)));

    let healthStatus: 'optimal' | 'moderate' | 'warning' | 'critical' = 'optimal';
    if (projectUsagePercentage >= 95) {
      healthStatus = 'critical';
    } else if (projectUsagePercentage >= 80) {
      healthStatus = 'warning';
    } else if (projectUsagePercentage >= 50) {
      healthStatus = 'moderate';
    }

    return {
      bucket: 'watchful-furnace-g8f9p.firebasestorage.app',
      projectId: 'watchful-furnace-g8f9p',
      firestoreDatabaseId: 'ai-studio-edusenamurocolab-d3548b4f-ed02-4e8e-8bae-b938c31f2ec7',
      totalLimitBytes: TOTAL_LIMIT_BYTES,
      totalLimitFormatted: formatBytes(TOTAL_LIMIT_BYTES),
      projectUsedBytes,
      projectUsedFormatted: formatBytes(projectUsedBytes),
      projectFreeBytes,
      projectFreeFormatted: formatBytes(projectFreeBytes),
      projectUsagePercentage,
      boardUsedBytes,
      boardUsedFormatted: formatBytes(boardUsedBytes),
      boardUsagePercentage,
      boardEvidenceCount,
      totalEvidenceCount,
      byType,
      healthStatus,
      lastUpdated: new Date().toISOString()
    };
  }

  // --- REAL-TIME NOTIFICATIONS METHODS ---
  getNotifications(): AppNotification[] {
    return [...this.notifications];
  }

  getNotificationsForUser(userId: string): AppNotification[] {
    return this.notifications
      .filter(n => n.recipientId === userId || n.recipientId === 'all')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getUnreadCountForUser(userId: string): number {
    return this.notifications.filter(n => (n.recipientId === userId || n.recipientId === 'all') && !n.read).length;
  }

  createNotification(data: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): AppNotification {
    const newNotification: AppNotification = {
      ...data,
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      read: false,
      createdAt: new Date().toISOString()
    };
    this.notifications.unshift(newNotification);
    if (this.notifications.length > 200) {
      this.notifications = this.notifications.slice(0, 200);
    }
    this.saveToDisk();
    return newNotification;
  }

  markNotificationAsRead(id: string, userId: string): boolean {
    const notif = this.notifications.find(n => n.id === id && (n.recipientId === userId || n.recipientId === 'all'));
    if (notif) {
      notif.read = true;
      this.saveToDisk();
      return true;
    }
    return false;
  }

  markAllNotificationsAsRead(userId: string): boolean {
    let changed = false;
    this.notifications.forEach(n => {
      if ((n.recipientId === userId || n.recipientId === 'all') && !n.read) {
        n.read = true;
        changed = true;
      }
    });
    if (changed) {
      this.saveToDisk();
    }
    return changed;
  }

  deleteNotification(id: string, userId: string): boolean {
    const prevLen = this.notifications.length;
    this.notifications = this.notifications.filter(n => !(n.id === id && (n.recipientId === userId || n.recipientId === 'all')));
    if (this.notifications.length !== prevLen) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  recordBoardVisit(userId: string, boardId: string): string[] {
    if (!userId || !boardId) return [];
    const boardExists = this.boards.some(b => b.id === boardId);
    if (!boardExists) return this.visitedBoardsByUser[userId] || [];
    const existing = this.visitedBoardsByUser[userId] || [];
    if (!existing.includes(boardId)) {
      this.visitedBoardsByUser[userId] = [boardId, ...existing];
      this.saveToDisk();
    }
    return [...this.visitedBoardsByUser[userId]];
  }

  getVisitedBoardsForUser(userId: string): string[] {
    if (!userId) return [];
    const validIds = new Set(this.boards.map(b => b.id));
    return (this.visitedBoardsByUser[userId] || []).filter(id => validIds.has(id));
  }

  getUserAccessibleBoardIds(userId: string): {
    visitedBoardIds: string[];
    uploadedBoardIds: string[];
    accessibleBoardIds: string[];
  } {
    const visitedBoardIds = this.getVisitedBoardsForUser(userId);
    const uploadedSet = new Set<string>();
    const validBoardIds = new Set(this.boards.map(b => b.id));

    const normalizeName = (val?: string) => (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const user = this.users.find(u => u.id === userId);
    const userNameNorm = normalizeName(user?.name);
    const isGenericName =
      !userNameNorm ||
      userNameNorm === 'participante' ||
      userNameNorm === 'aprendiz' ||
      userNameNorm === 'usuario sena';

    const matchedPostIds = new Set<string>();
    for (const p of this.posts) {
      if (!p.boardId || !validBoardIds.has(p.boardId)) continue;
      const authorNameNorm = normalizeName(p.authorName);
      const matchesById = Boolean(userId && p.authorId === userId);
      const matchesByName =
        !isGenericName &&
        Boolean(
          authorNameNorm === userNameNorm ||
            authorNameNorm.startsWith(`${userNameNorm} •`) ||
            authorNameNorm.startsWith(`${userNameNorm} -`)
        );
      if (matchesById || matchesByName) {
        uploadedSet.add(p.boardId);
        matchedPostIds.add(p.id);
      }
    }

    // Also include boards where the user posted comments on an evidence
    for (const c of this.comments) {
      if (userId && c.authorId === userId) {
        const parentPost = this.posts.find(p => p.id === c.postId);
        if (parentPost?.boardId && validBoardIds.has(parentPost.boardId)) {
          uploadedSet.add(parentPost.boardId);
        }
      }
    }

    // Also include boards created by this user
    for (const b of this.boards) {
      if (userId && b.creatorId === userId) {
        uploadedSet.add(b.id);
      }
    }

    const uploadedBoardIds = Array.from(uploadedSet);
    const accessibleBoardIds = Array.from(new Set([...visitedBoardIds, ...uploadedBoardIds]));
    return { visitedBoardIds, uploadedBoardIds, accessibleBoardIds };
  }

  getBoardParticipantUserIds(boardId: string): string[] {
    const participantIds = new Set<string>();
    const board = this.boards.find(b => b.id === boardId);
    if (board && board.creatorId) {
      participantIds.add(board.creatorId);
    }
    // All post authors in this board
    this.posts.filter(p => p.boardId === boardId).forEach(p => {
      if (p.authorId) participantIds.add(p.authorId);
    });
    // All comment authors in posts of this board
    const boardPostIds = new Set(this.posts.filter(p => p.boardId === boardId).map(p => p.id));
    this.comments.filter(c => boardPostIds.has(c.postId)).forEach(c => {
      if (c.authorId) participantIds.add(c.authorId);
    });
    return Array.from(participantIds);
  }

  notifyBoardParticipants(
    boardId: string,
    notificationData: {
      type: NotificationType;
      title: string;
      message: string;
      senderId?: string;
      senderName: string;
      senderAvatar?: string;
      postId?: string;
      materialId?: string;
      metadata?: any;
    },
    excludeUserId?: string
  ): AppNotification[] {
    const board = this.boards.find(b => b.id === boardId);
    const boardTitle = board?.title || 'Muro SENA';
    const participants = this.getBoardParticipantUserIds(boardId);

    const targetUserIds = new Set<string>(participants);

    // Notifications are strictly scoped to participants of this specific board (authors of posts/comments and creator)
    if (board?.creatorId) targetUserIds.add(board.creatorId);

    const createdNotifications: AppNotification[] = [];

    targetUserIds.forEach(recipientId => {
      if (excludeUserId && recipientId === excludeUserId) return;
      const recipientUser = this.users.find(u => u.id === recipientId);
      const notif = this.createNotification({
        recipientId,
        recipientRole: recipientUser?.role || 'estudiante',
        boardId,
        boardTitle,
        type: notificationData.type,
        title: notificationData.title,
        message: notificationData.message,
        senderId: notificationData.senderId,
        senderName: notificationData.senderName,
        senderAvatar: notificationData.senderAvatar,
        postId: notificationData.postId,
        materialId: notificationData.materialId,
        metadata: notificationData.metadata
      });
      createdNotifications.push(notif);
    });

    return createdNotifications;
  }

  resetToSeed() {
    this.users = [...INITIAL_USERS];
    this.boards = [...INITIAL_BOARDS];
    this.posts = [...INITIAL_POSTS];
    this.comments = [...INITIAL_COMMENTS];
    this.materials = [...INITIAL_MATERIALS];
    this.notifications = [...INITIAL_NOTIFICATIONS];
    this.currentUserId = 'user-instructor-1794403030854';
  }
}

export const store = new DataStore();
