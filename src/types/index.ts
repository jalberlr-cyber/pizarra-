// Tipos de Caracterización Institucional SENA
export type UserType = 'admin' | 'instructor' | 'aprendiz';
// UserRole mantenido para compatibilidad ('admin' = administrador principal, 'docente' = instructor, 'estudiante' = aprendiz)
export type UserRole = 'admin' | 'docente' | 'estudiante';

export type DocumentType = 'CC' | 'TI' | 'CE' | 'PEP' | 'PASAPORTE';

export type InstructorVinculacion = 
  | 'Carrera Administrativa'
  | 'Planta'
  | 'Contratista'
  | 'Provisional';

export type FormacionNivel = 
  | 'Tecnólogo'
  | 'Técnico'
  | 'Especialización Tecnológica'
  | 'Operario'
  | 'Auxiliar';

export type JornadaType = 
  | 'Diurna'
  | 'Nocturna'
  | 'Mixta'
  | 'Virtual'
  | 'Fines de Semana';

export type EtapaFormacion = 
  | 'Etapa Lectiva'
  | 'Etapa Productiva'
  | 'Egresado';

export type PoblacionCaracterizacion = 
  | 'General / Ninguna'
  | 'Población Víctima del Conflicto'
  | 'Comunidades Negras / Afrocolombianas / Raizales'
  | 'Comunidades Indígenas'
  | 'Personas con Discapacidad'
  | 'Jóvenes en Acción'
  | 'Población Rural';

export interface UserCharacterization {
  userType?: UserType;
  documentType?: DocumentType;
  documentNumber?: string;
  regional?: string;
  center?: string;
  phone?: string;

  // Caracterización específica para Instructor:
  instructorVinculacion?: InstructorVinculacion;
  knowledgeNetwork?: string; // Red de conocimiento (ej. Tecnologías de la Información)
  academicLevel?: string; // Nivel académico (ej. Magíster en Ingeniería)
  competencies?: string; // Competencias técnicas que imparte
  assignedFichas?: string[]; // Fichas a cargo (ej. ["2721450", "2693481"])

  // Caracterización específica para Aprendiz:
  ficha?: string; // Número de Ficha (ej. "2721450")
  trainingProgram?: string; // Programa de Formación (ej. "ADSO")
  trainingLevel?: FormacionNivel;
  jornada?: JornadaType;
  stage?: EtapaFormacion;
  poblacion?: PoblacionCaracterizacion;
}

export interface User extends UserCharacterization {
  id: string;
  name: string;
  email: string;
  role: UserRole; // 'docente' si userType es instructor, 'estudiante' si es aprendiz
  userType: UserType;
  avatar: string;
  password?: string;
  passwordHash?: string;
  isInstitutionalEmailVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  user: User;
  message?: string;
}

export interface SetupInitialPasswordRequest {
  email: string;
  documentNumber: string;
  newPassword: string;
}

export interface RegisterRequest extends UserCharacterization {
  name: string;
  email: string;
  password?: string;
  role?: UserRole;
  userType?: UserType;
}

export interface CharacterizeUserRequest extends UserCharacterization {
  id?: string;
  name: string;
  email: string;
  password?: string;
}

export interface CharacterizationStats {
  totalUsers: number;
  totalAdmins: number;
  totalInstructores: number;
  totalAprendices: number;
  totalFichas: number;
  fichas: string[];
  regionales: string[];
  networks: string[];
}

export type BoardLayout = 'grid' | 'columns' | 'free' | 'timeline';
export type BoardPrivacy = 'public' | 'code' | 'invite';

export interface BoardColumn {
  id: string;
  title: string;
  order: number;
}

export type EvidenceType = 'text' | 'image' | 'video' | 'link' | 'document' | 'audio';

export interface Board {
  id: string;
  title: string;
  subject: string;
  description: string;
  announcement?: string;
  coverColor: string;
  coverPattern: string;
  coverImage?: string;
  layoutType: BoardLayout;
  privacy: BoardPrivacy;
  accessCode: string;
  creatorId: string;
  creatorName: string;
  createdAt: string;
  tags: string[];
  columns: BoardColumn[];
  allowedEvidenceTypes: EvidenceType[];
  ficha?: string;
  isFrozen?: boolean;
  frozenAt?: string;
  frozenMessage?: string;
  backgroundImage?: string;
  backgroundOverlay?: 'none' | 'light' | 'dark' | 'glass';
  backgroundBlur?: boolean;
  isDemo?: boolean;
}

export type MaterialType = 'guia' | 'video' | 'material';

export interface LearningMaterial {
  id: string;
  boardId?: string; // If empty or 'global', applies to all boards
  boardTitle?: string;
  title: string;
  description: string;
  type: MaterialType;
  url?: string; // YouTube, external video, web link, or data URL file
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  duration?: string; // e.g. "15 min"
  competencia?: string; // e.g. "220501096 - Desarrollo de software"
  ficha?: string; // e.g. "Ficha 2721450"
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: string;
}

export type PostStatus = 'pendiente' | 'entregada' | 'revisada';

export interface PostGrade {
  score: number;
  maxScore: number;
  feedback: string;
  gradedAt: string;
  gradedByName: string;
  judgment?: 'aprobado' | 'no_aprobado';
  scaleType?: 'numeric_100' | 'binary_sena';
}

export interface Post {
  id: string;
  boardId: string;
  columnId?: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar: string;
  title: string;
  content: string;
  evidenceType: EvidenceType;
  mediaUrl?: string;
  mediaTitle?: string;
  imageDataUrls?: string[];
  linkUrls?: string[];
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  externalLink?: string;
  audioUrl?: string;
  tags: string[];
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
  status: PostStatus;
  grade?: PostGrade;
  likes: string[]; // array of userIds who liked the post (from alfredang/padlet)
  reactions: Record<string, string[]>; // emoji -> array of userIds
  commentsCount: number;
  posX?: number;
  posY?: number;
  pinned?: boolean;
  color?: string;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar: string;
  content: string;
  createdAt: string;
}

export interface BoardTemplate {
  id: string;
  name: string;
  subject: string;
  description: string;
  layoutType: BoardLayout;
  tags: string[];
  coverColor: string;
  columns: string[];
  backgroundImage?: string;
  backgroundOverlay?: 'none' | 'light' | 'dark' | 'glass';
}

export interface StorageCategoryStats {
  count: number;
  bytes: number;
  formatted: string;
}

export interface FirebaseStorageStats {
  bucket: string;
  projectId: string;
  firestoreDatabaseId: string;
  totalLimitBytes: number;
  totalLimitFormatted: string;
  projectUsedBytes: number;
  projectUsedFormatted: string;
  projectFreeBytes: number;
  projectFreeFormatted: string;
  projectUsagePercentage: number;
  boardUsedBytes: number;
  boardUsedFormatted: string;
  boardUsagePercentage: number;
  boardEvidenceCount: number;
  totalEvidenceCount: number;
  byType: {
    images: StorageCategoryStats;
    documents: StorageCategoryStats;
    videos: StorageCategoryStats;
    audios: StorageCategoryStats;
    links: StorageCategoryStats;
    other: StorageCategoryStats;
  };
  healthStatus: 'optimal' | 'moderate' | 'warning' | 'critical';
  lastUpdated: string;
}

// Rúbricas de Evaluación Pedagógica SENA (Generadas con Gemini AI)
export interface RubricLevel {
  label: string;
  scoreRange: string;
  description: string;
}

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  weightPercentage: number;
  evidenceType: 'Conocimiento' | 'Desempeño' | 'Producto';
  levels: {
    excelente: RubricLevel;
    bueno: RubricLevel;
    aceptable: RubricLevel;
    deficiente: RubricLevel;
  };
}

export interface EvaluationRubric {
  id: string;
  boardId?: string;
  title: string;
  competency: string;
  learningOutcome: string;
  summary: string;
  scaleType: 'cualitativa_sena' | 'puntos_100' | 'escala_5';
  totalWeight: number;
  criteria: RubricCriterion[];
  pedagogicalRecommendations: string[];
  senaGuidelines: string;
  createdAt: string;
  createdByInstructorName?: string;
}

export interface GenerateRubricRequest {
  boardId?: string;
  boardTitle: string;
  boardSubject?: string;
  boardDescription?: string;
  competencies?: string;
  learningObjectives?: string;
  evidenceTypes?: string[];
  customInstructions?: string;
  targetFicha?: string;
}

// --- BRÚJULA DEL SABER (CHATBOT PEDAGÓGICO SENA CON GEMINI) ---
export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  boardContextId?: string;
}

export interface BrujulaChatRequest {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  apprenticeContext?: {
    name?: string;
    userType?: string;
    role?: string;
    ficha?: string;
    regional?: string;
    centro?: string;
    program?: string;
  };
  boardContext?: {
    id?: string;
    title?: string;
    subject?: string;
    description?: string;
    columns?: string[];
  };
}

export interface BrujulaChatResponse {
  reply: string;
  timestamp: string;
}

// --- GESTOR DE RECUPERACIÓN DE CONTRASEÑA SENA ---
export interface PasswordRecoveryRequest {
  identifier: string; // Correo o número de documento
}

export interface PasswordRecoveryResponse {
  success: boolean;
  message: string;
  maskedEmail: string;
  userName: string;
  userType: UserType | UserRole;
  recoveryCode?: string;
  expiresInMinutes: number;
}

export interface PasswordResetRequest {
  identifier: string;
  verificationCode: string;
  newPassword: string;
}

export interface PasswordResetResponse {
  success: boolean;
  message: string;
  user?: User;
}

// --- SISTEMA DE NOTIFICACIONES EN TIEMPO REAL SENA ---
export type NotificationType = 
  | 'new_guide'           // Nueva guía didáctica o material técnico publicado
  | 'feedback'            // Nueva retroalimentación o calificación del instructor
  | 'new_evidence'        // Nueva entrega de evidencia por un aprendiz
  | 'comment'             // Nuevo comentario en una evidencia
  | 'announcement'        // Nuevo aviso fijado en el muro
  | 'system';

export interface AppNotification {
  id: string;
  recipientId: string;
  recipientRole?: UserRole;
  senderId?: string;
  senderName: string;
  senderAvatar?: string;
  boardId: string;
  boardTitle: string;
  postId?: string;
  materialId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
  metadata?: {
    score?: number;
    maxScore?: number;
    judgment?: string;
    scaleType?: string;
    status?: string;
    guideType?: string;
    commentContent?: string;
  };
}


