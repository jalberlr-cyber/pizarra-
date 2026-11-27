import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, jsonb, boolean } from 'drizzle-orm/pg-core';

// SENA Users table with full characterization attributes
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID or user-docente/aprendiz-id
  email: text('email').notNull(),
  name: text('name').notNull(),
  userType: text('user_type').notNull().default('aprendiz'), // 'instructor' | 'aprendiz'
  role: text('role').notNull().default('estudiante'), // 'docente' | 'estudiante'
  documentType: text('document_type'),
  documentNumber: text('document_number'),
  regional: text('regional'),
  center: text('center'),
  phone: text('phone'),
  instructorVinculacion: text('instructor_vinculacion'),
  knowledgeNetwork: text('knowledge_network'),
  academicLevel: text('academic_level'),
  competencies: text('competencies'),
  assignedFichas: jsonb('assigned_fichas'),
  ficha: text('ficha'),
  trainingProgram: text('training_program'),
  trainingLevel: text('training_level'),
  jornada: text('jornada'),
  stage: text('stage'),
  poblacion: text('poblacion'),
  avatar: text('avatar'),
  passwordHash: text('password_hash'),
  isInstitutionalEmailVerified: boolean('is_institutional_email_verified').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// SENA Collaborative Boards (Muros)
export const boards = pgTable('boards', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  announcement: text('announcement'),
  coverColor: text('cover_color').notNull(),
  coverPattern: text('cover_pattern').notNull(),
  coverImage: text('cover_image'),
  layoutType: text('layout_type').notNull(),
  privacy: text('privacy').notNull(),
  accessCode: text('access_code').notNull(),
  creatorId: text('creator_id').notNull(),
  creatorName: text('creator_name').notNull(),
  tags: jsonb('tags'),
  columns: jsonb('columns'),
  allowedEvidenceTypes: jsonb('allowed_evidence_types'),
  isFrozen: boolean('is_frozen').default(false),
  frozenAt: text('frozen_at'),
  frozenMessage: text('frozen_message'),
  backgroundImage: text('background_image'),
  backgroundOverlay: text('background_overlay'),
  backgroundBlur: boolean('background_blur').default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

// Board Posts / Evidencias
export const posts = pgTable('posts', {
  id: text('id').primaryKey(),
  boardId: text('board_id').notNull(),
  columnId: text('column_id'),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  authorAvatar: text('author_avatar').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  evidenceType: text('evidence_type').notNull(),
  mediaUrl: text('media_url'),
  mediaTitle: text('media_title'),
  imageDataUrls: jsonb('image_data_urls'),
  linkUrls: jsonb('link_urls'),
  fileName: text('file_name'),
  fileSize: text('file_size'),
  mimeType: text('mime_type'),
  externalLink: text('external_link'),
  audioUrl: text('audio_url'),
  tags: jsonb('tags'),
  dueDate: text('due_date'),
  status: text('status').notNull().default('pendiente'),
  grade: jsonb('grade'),
  likes: jsonb('likes'),
  reactions: jsonb('reactions'),
  commentsCount: integer('comments_count').default(0),
  posX: integer('pos_x'),
  posY: integer('pos_y'),
  pinned: boolean('pinned').default(false),
  color: text('color'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Post Comments
export const comments = pgTable('comments', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  authorAvatar: text('author_avatar').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Learning Materials / Guías / Recursos SENA
export const materials = pgTable('materials', {
  id: text('id').primaryKey(),
  boardId: text('board_id'),
  boardTitle: text('board_title'),
  title: text('title').notNull(),
  description: text('description').notNull(),
  type: text('type').notNull(),
  url: text('url'),
  fileName: text('file_name'),
  fileSize: text('file_size'),
  mimeType: text('mime_type'),
  duration: text('duration'),
  competencia: text('competencia'),
  ficha: text('ficha'),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
}));
