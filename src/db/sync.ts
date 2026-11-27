import { db } from './index.ts';
import { users, boards, posts, comments, materials } from './schema.ts';
import { eq, inArray, sql } from 'drizzle-orm';
import type { User, Board, Post, Comment as CommentType, LearningMaterial } from '../types/index.ts';
import {
  INITIAL_USERS,
  INITIAL_BOARDS,
  INITIAL_POSTS,
  INITIAL_COMMENTS,
  INITIAL_MATERIALS
} from '../server/store.ts';

function mapDbBoardRow(row: typeof boards.$inferSelect): Board {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    description: row.description,
    announcement: row.announcement || undefined,
    coverColor: row.coverColor,
    coverPattern: row.coverPattern as any,
    coverImage: row.coverImage || undefined,
    layoutType: row.layoutType as any,
    privacy: row.privacy as any,
    accessCode: row.accessCode,
    creatorId: row.creatorId,
    creatorName: row.creatorName,
    tags: (row.tags as string[]) || [],
    columns: (row.columns as any) || [],
    allowedEvidenceTypes: (row.allowedEvidenceTypes as any) || ['text', 'image', 'video', 'link', 'document', 'audio'],
    isFrozen: !!row.isFrozen,
    frozenAt: row.frozenAt || undefined,
    frozenMessage: row.frozenMessage || undefined,
    backgroundImage: row.backgroundImage || undefined,
    backgroundOverlay: row.backgroundOverlay as any,
    backgroundBlur: !!row.backgroundBlur,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    isDemo: false,
  };
}

function mapDbPostRow(row: typeof posts.$inferSelect): Post {
  return {
    id: row.id,
    boardId: row.boardId,
    columnId: row.columnId || '',
    authorId: row.authorId,
    authorName: row.authorName,
    authorRole: row.authorRole as any,
    authorAvatar: row.authorAvatar,
    title: row.title,
    content: row.content,
    evidenceType: row.evidenceType as any,
    mediaUrl: row.mediaUrl || undefined,
    mediaTitle: row.mediaTitle || undefined,
    imageDataUrls: (row.imageDataUrls as string[]) || undefined,
    linkUrls: (row.linkUrls as string[]) || undefined,
    fileName: row.fileName || undefined,
    fileSize: row.fileSize || undefined,
    mimeType: row.mimeType || undefined,
    externalLink: row.externalLink || undefined,
    audioUrl: row.audioUrl || undefined,
    tags: (row.tags as string[]) || [],
    dueDate: row.dueDate || undefined,
    status: (row.status as any) || 'pendiente',
    grade: row.grade as any,
    likes: (row.likes as string[]) || [],
    reactions: row.reactions as any,
    commentsCount: row.commentsCount || 0,
    posX: row.posX || undefined,
    posY: row.posY || undefined,
    pinned: !!row.pinned,
    color: row.color || undefined,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export async function fetchAllBoardsFromDb(): Promise<Board[]> {
  const rows = await db.select().from(boards);
  return rows.map(mapDbBoardRow);
}

export async function fetchBoardByCodeFromDb(code: string): Promise<Board | null> {
  const clean = (code || '').trim().toUpperCase();
  if (!clean) return null;
  const rows = await db
    .select()
    .from(boards)
    .where(sql`UPPER(TRIM(${boards.accessCode})) = ${clean} OR ${boards.id} = ${code.trim()}`);
  return rows[0] ? mapDbBoardRow(rows[0]) : null;
}

export async function fetchBoardByIdFromDb(id: string): Promise<Board | null> {
  if (!id) return null;
  const rows = await db.select().from(boards).where(eq(boards.id, id));
  return rows[0] ? mapDbBoardRow(rows[0]) : null;
}

export async function fetchPostsByBoardFromDb(boardId: string): Promise<Post[]> {
  if (!boardId) return [];
  const rows = await db.select().from(posts).where(eq(posts.boardId, boardId));
  return rows.map(mapDbPostRow);
}

export async function fetchPostByIdFromDb(postId: string): Promise<Post | null> {
  if (!postId) return null;
  const rows = await db.select().from(posts).where(eq(posts.id, postId));
  return rows[0] ? mapDbPostRow(rows[0]) : null;
}

export async function fetchPostsByIdsFromDb(postIds: string[]): Promise<Post[]> {
  if (!postIds || postIds.length === 0) return [];
  const rows = await db.select().from(posts).where(inArray(posts.id, postIds));
  return rows.map(mapDbPostRow);
}

export async function fetchPostManifestByBoardFromDb(
  boardId: string
): Promise<Array<{ id: string; updatedAt: string }>> {
  if (!boardId) return [];
  const rows = await db
    .select({ id: posts.id, updatedAt: posts.updatedAt })
    .from(posts)
    .where(eq(posts.boardId, boardId));
  return rows.map((r) => ({
    id: r.id,
    updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : ''
  }));
}

export async function initDatabaseSync(currentLocalState?: {
  users?: User[];
  boards?: Board[];
  deletedBoardIds?: string[];
  posts?: Post[];
  deletedPostIds?: string[];
  comments?: CommentType[];
  materials?: LearningMaterial[];
  deletedMaterialIds?: string[];
}): Promise<{
  users: User[];
  boards: Board[];
  posts: Post[];
  comments: CommentType[];
  materials: LearningMaterial[];
} | null> {
  try {
    console.log('🔄 Sincronizando con base de datos PostgreSQL Cloud SQL...');

    // 1. Check and seed/fetch Users
    const existingDbUsers = await db.select().from(users);
    let loadedUsers: User[] = [];

    if (existingDbUsers.length === 0) {
      console.log('🌱 Sembrando usuarios institucionales iniciales en PostgreSQL...');
      for (const u of INITIAL_USERS) {
        await db.insert(users).values({
          uid: u.id,
          email: u.email,
          name: u.name,
          userType: u.userType || 'aprendiz',
          role: u.role || 'estudiante',
          documentType: u.documentType,
          documentNumber: u.documentNumber,
          regional: u.regional,
          center: u.center,
          phone: u.phone,
          instructorVinculacion: u.instructorVinculacion,
          knowledgeNetwork: u.knowledgeNetwork,
          academicLevel: u.academicLevel,
          competencies: u.competencies,
          assignedFichas: u.assignedFichas,
          ficha: u.ficha,
          trainingProgram: u.trainingProgram,
          trainingLevel: u.trainingLevel,
          jornada: u.jornada,
          stage: u.stage,
          poblacion: u.poblacion,
          avatar: u.avatar,
          passwordHash: u.passwordHash || null,
          isInstitutionalEmailVerified: !!u.isInstitutionalEmailVerified,
        }).onConflictDoNothing();
      }
      loadedUsers = [...INITIAL_USERS];
    } else {
      loadedUsers = existingDbUsers.map(row => ({
        id: row.uid,
        name: row.name,
        email: row.email,
        userType: (row.userType as any) || 'aprendiz',
        role: (row.role as any) || 'estudiante',
        documentType: (row.documentType as any) || 'CC',
        documentNumber: row.documentNumber || undefined,
        regional: row.regional || undefined,
        center: row.center || undefined,
        phone: row.phone || undefined,
        instructorVinculacion: row.instructorVinculacion as any,
        knowledgeNetwork: row.knowledgeNetwork || undefined,
        academicLevel: row.academicLevel || undefined,
        competencies: row.competencies || undefined,
        assignedFichas: (row.assignedFichas as string[]) || undefined,
        ficha: row.ficha || undefined,
        trainingProgram: row.trainingProgram || undefined,
        trainingLevel: row.trainingLevel as any,
        jornada: row.jornada as any,
        stage: row.stage as any,
        poblacion: row.poblacion as any,
        avatar: row.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.name)}`,
        passwordHash: row.passwordHash || undefined,
        isInstitutionalEmailVerified: !!row.isInstitutionalEmailVerified,
        createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
        updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
      }));

      // Make sure admin, key initial users, and local store.json users exist in DB and memory
      for (const initU of INITIAL_USERS) {
        if (!loadedUsers.some(u => u.id === initU.id || u.email === initU.email)) {
          loadedUsers.push(initU);
          await persistUserToDb(initU).catch(() => {});
        }
      }
      if (currentLocalState?.users) {
        for (const localU of currentLocalState.users) {
          const existingById = loadedUsers.find(u => u.id === localU.id);
          if (existingById) {
            // If a local user has a migrated passwordHash not yet stored in Cloud SQL, backfill it
            if (!existingById.passwordHash && localU.passwordHash) {
              existingById.passwordHash = localU.passwordHash;
              await persistUserToDb(existingById).catch(() => {});
            }
          } else if (!loadedUsers.some(u => u.email.toLowerCase() === localU.email.toLowerCase())) {
            loadedUsers.push(localU);
            await persistUserToDb(localU).catch(() => {});
          }
        }
      }
    }

    // 2. Check and seed/fetch Boards (Preserves versions & respects deletions)
    const existingDbBoards = await db.select().from(boards);
    let loadedBoards: Board[] = [];
    const deletedBoardIds = new Set(currentLocalState?.deletedBoardIds || []);

    if (existingDbBoards.length === 0) {
      const localBoards = (currentLocalState?.boards || []).filter(b => !deletedBoardIds.has(b.id));
      if (localBoards.length > 0) {
        console.log(`📦 Sincronizando ${localBoards.length} muros colaborativos existentes de versiones anteriores hacia PostgreSQL...`);
        for (const b of localBoards) {
          await persistBoardToDb(b).catch((err) => console.warn('Board sync warn:', err.message));
        }
        loadedBoards = [...localBoards];
      } else {
        console.log('🌱 Sembrando muros colaborativos iniciales en PostgreSQL...');
        for (const b of INITIAL_BOARDS) {
          if (!deletedBoardIds.has(b.id)) {
            await persistBoardToDb(b).catch((err) => console.warn('Board seed warn:', err.message));
            loadedBoards.push(b);
          }
        }
      }
    } else {
      loadedBoards = existingDbBoards
        .filter(row => !deletedBoardIds.has(row.id))
        .map(mapDbBoardRow);

      // Merge local boards from previous versions not yet in PostgreSQL
      if (currentLocalState?.boards) {
        for (const localB of currentLocalState.boards) {
          if (!deletedBoardIds.has(localB.id) && !loadedBoards.some(b => b.id === localB.id)) {
            loadedBoards.push(localB);
            await persistBoardToDb(localB).catch(() => {});
          }
        }
      }
    }

    // 3. Posts (Bidirectional sync between PostgreSQL and local disk store)
    const existingDbPosts = await db.select().from(posts);
    let loadedPosts: Post[] = [];
    const deletedPostIds = new Set(currentLocalState?.deletedPostIds || []);

    if (existingDbPosts.length === 0) {
      const localPosts = (currentLocalState?.posts || []).filter(p => !deletedPostIds.has(p.id));
      if (localPosts.length > 0) {
        console.log(`📦 Sincronizando ${localPosts.length} evidencias existentes de disco local hacia PostgreSQL...`);
        for (const p of localPosts) {
          await persistPostToDb(p).catch(() => {});
        }
        loadedPosts = [...localPosts];
      } else {
        for (const p of INITIAL_POSTS) {
          if (!deletedPostIds.has(p.id)) {
            await persistPostToDb(p as Post).catch(() => {});
          }
        }
        loadedPosts = INITIAL_POSTS.map(p => ({
          ...p,
          likes: (p as any).likes || ['user-docente-1', 'user-estudiante-1'],
          linkUrls: p.externalLink ? [p.externalLink] : [],
          imageDataUrls: p.mediaUrl ? [p.mediaUrl] : []
        }));
      }
    } else {
      loadedPosts = existingDbPosts
        .filter(row => !deletedPostIds.has(row.id))
        .map(mapDbPostRow);

      // Merge any local posts not yet persisted in PostgreSQL
      if (currentLocalState?.posts) {
        for (const localP of currentLocalState.posts) {
          if (!deletedPostIds.has(localP.id) && !loadedPosts.some(p => p.id === localP.id)) {
            console.log(`📤 Subiendo evidencia faltante "${localP.title}" (${localP.id}) a PostgreSQL...`);
            loadedPosts.push(localP);
            await persistPostToDb(localP).catch(() => {});
          }
        }
      }
    }

    // 4. Materials (Preserves versions & respects deletions)
    const existingDbMaterials = await db.select().from(materials);
    let loadedMaterials: LearningMaterial[] = [];
    const deletedMaterialIds = new Set(currentLocalState?.deletedMaterialIds || []);

    if (existingDbMaterials.length === 0) {
      const localMaterials = (currentLocalState?.materials || []).filter(m => !deletedMaterialIds.has(m.id));
      if (localMaterials.length > 0) {
        for (const m of localMaterials) {
          await persistMaterialToDb(m).catch(() => {});
        }
        loadedMaterials = [...localMaterials];
      } else {
        for (const m of INITIAL_MATERIALS) {
          if (!deletedMaterialIds.has(m.id)) {
            await persistMaterialToDb(m).catch(() => {});
            loadedMaterials.push(m);
          }
        }
      }
    } else {
      loadedMaterials = existingDbMaterials
        .filter(row => !deletedMaterialIds.has(row.id))
        .map(row => ({
          id: row.id,
          boardId: row.boardId || '',
          boardTitle: row.boardTitle || '',
          title: row.title,
          description: row.description,
          type: row.type as any,
          url: row.url || undefined,
          fileName: row.fileName || undefined,
          fileSize: row.fileSize || undefined,
          mimeType: row.mimeType || undefined,
          duration: row.duration || undefined,
          competencia: row.competencia || undefined,
          ficha: row.ficha || undefined,
          authorId: row.authorId,
          authorName: row.authorName,
          authorRole: row.authorRole as any,
          createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
        }));

      // Merge local materials from previous versions not yet in PostgreSQL
      if (currentLocalState?.materials) {
        for (const localM of currentLocalState.materials) {
          if (!deletedMaterialIds.has(localM.id) && !loadedMaterials.some(m => m.id === localM.id)) {
            loadedMaterials.push(localM);
            await persistMaterialToDb(localM).catch(() => {});
          }
        }
      }
    }

    // 5. Comments (Bidirectional sync)
    const existingDbComments = await db.select().from(comments);
    let loadedComments: CommentType[] = existingDbComments.map(row => ({
      id: row.id,
      postId: row.postId,
      authorId: row.authorId,
      authorName: row.authorName,
      authorRole: row.authorRole as any,
      authorAvatar: row.authorAvatar,
      content: row.content,
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    }));
    if (currentLocalState?.comments) {
      for (const localC of currentLocalState.comments) {
        if (!loadedComments.some(c => c.id === localC.id)) {
          loadedComments.push(localC);
          await persistCommentToDb(localC).catch(() => {});
        }
      }
    }

    console.log(`✅ Base de datos sincronizada: ${loadedUsers.length} usuarios, ${loadedBoards.length} muros, ${loadedPosts.length} evidencias, ${loadedComments.length} comentarios, ${loadedMaterials.length} materiales.`);

    return {
      users: loadedUsers,
      boards: loadedBoards,
      posts: loadedPosts,
      comments: loadedComments,
      materials: loadedMaterials
    };
  } catch (err: any) {
    console.warn('⚠️ Cloud SQL synchronization deferred or fallback to local disk:', err.message);
    return null;
  }
}

// User Persistence
export async function persistUserToDb(u: User): Promise<void> {
  try {
    await db.insert(users).values({
      uid: u.id,
      email: u.email,
      name: u.name,
      userType: u.userType || (u.role === 'admin' ? 'admin' : u.role === 'docente' ? 'instructor' : 'aprendiz'),
      role: u.role || (u.userType === 'admin' ? 'admin' : u.userType === 'instructor' ? 'docente' : 'estudiante'),
      documentType: u.documentType,
      documentNumber: u.documentNumber,
      regional: u.regional,
      center: u.center,
      phone: u.phone,
      instructorVinculacion: u.instructorVinculacion,
      knowledgeNetwork: u.knowledgeNetwork,
      academicLevel: u.academicLevel,
      competencies: u.competencies,
      assignedFichas: u.assignedFichas,
      ficha: u.ficha,
      trainingProgram: u.trainingProgram,
      trainingLevel: u.trainingLevel,
      jornada: u.jornada,
      stage: u.stage,
      poblacion: u.poblacion,
      avatar: u.avatar,
      passwordHash: u.passwordHash || null,
      isInstitutionalEmailVerified: !!u.isInstitutionalEmailVerified,
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email: u.email,
        name: u.name,
        userType: u.userType,
        role: u.role,
        documentType: u.documentType,
        documentNumber: u.documentNumber,
        regional: u.regional,
        center: u.center,
        phone: u.phone,
        instructorVinculacion: u.instructorVinculacion,
        knowledgeNetwork: u.knowledgeNetwork,
        academicLevel: u.academicLevel,
        competencies: u.competencies,
        assignedFichas: u.assignedFichas,
        ficha: u.ficha,
        trainingProgram: u.trainingProgram,
        trainingLevel: u.trainingLevel,
        jornada: u.jornada,
        stage: u.stage,
        poblacion: u.poblacion,
        avatar: u.avatar,
        ...(u.passwordHash ? { passwordHash: u.passwordHash } : {}),
        isInstitutionalEmailVerified: !!u.isInstitutionalEmailVerified,
        updatedAt: new Date()
      }
    });
  } catch (err: any) {
    console.warn('PostgreSQL persistUser warning:', err.message);
  }
}

export async function deleteUserFromDb(uid: string): Promise<void> {
  try {
    await db.delete(users).where(eq(users.uid, uid));
  } catch (err: any) {
    console.warn('PostgreSQL deleteUser warning:', err.message);
  }
}

// Board Persistence
export async function persistBoardToDb(b: Board): Promise<void> {
  try {
    await db.insert(boards).values({
      id: b.id,
      title: b.title,
      subject: b.subject,
      description: b.description,
      announcement: b.announcement || null,
      coverColor: b.coverColor,
      coverPattern: b.coverPattern,
      coverImage: b.coverImage || null,
      layoutType: b.layoutType,
      privacy: b.privacy,
      accessCode: b.accessCode,
      creatorId: b.creatorId,
      creatorName: b.creatorName,
      tags: b.tags || [],
      columns: b.columns || [],
      allowedEvidenceTypes: b.allowedEvidenceTypes || [],
      isFrozen: !!b.isFrozen,
      frozenAt: b.frozenAt || null,
      frozenMessage: b.frozenMessage || null,
      backgroundImage: b.backgroundImage || null,
      backgroundOverlay: b.backgroundOverlay || 'glass',
      backgroundBlur: !!b.backgroundBlur,
      createdAt: b.createdAt ? new Date(b.createdAt) : new Date(),
    }).onConflictDoUpdate({
      target: boards.id,
      set: {
        title: b.title,
        subject: b.subject,
        description: b.description,
        announcement: b.announcement || null,
        coverColor: b.coverColor,
        coverPattern: b.coverPattern,
        coverImage: b.coverImage || null,
        layoutType: b.layoutType,
        privacy: b.privacy,
        accessCode: b.accessCode,
        creatorId: b.creatorId,
        creatorName: b.creatorName,
        tags: b.tags || [],
        columns: b.columns || [],
        allowedEvidenceTypes: b.allowedEvidenceTypes || [],
        isFrozen: !!b.isFrozen,
        frozenAt: b.frozenAt || null,
        frozenMessage: b.frozenMessage || null,
        backgroundImage: b.backgroundImage || null,
        backgroundOverlay: b.backgroundOverlay || 'glass',
        backgroundBlur: !!b.backgroundBlur,
      }
    });
  } catch (err: any) {
    console.error('❌ PostgreSQL persistBoard error:', err.message, b.id);
  }
}

export async function deleteBoardFromDb(id: string): Promise<void> {
  try {
    await db.delete(boards).where(eq(boards.id, id));
    await db.delete(posts).where(eq(posts.boardId, id));
    await db.delete(materials).where(eq(materials.boardId, id));
  } catch (err: any) {
    console.warn('PostgreSQL deleteBoard warning:', err.message);
  }
}

// Post Persistence
export async function persistPostToDb(p: Post): Promise<void> {
  try {
    const safePosX = p.posX != null && Number.isFinite(Number(p.posX)) ? Math.round(Number(p.posX)) : null;
    const safePosY = p.posY != null && Number.isFinite(Number(p.posY)) ? Math.round(Number(p.posY)) : null;
    const safeCommentsCount = Math.max(0, Math.round(Number(p.commentsCount) || 0));

    await db.insert(posts).values({
      id: p.id,
      boardId: p.boardId,
      columnId: p.columnId || null,
      authorId: p.authorId,
      authorName: p.authorName,
      authorRole: p.authorRole,
      authorAvatar: p.authorAvatar,
      title: p.title,
      content: p.content || '',
      evidenceType: p.evidenceType,
      mediaUrl: p.mediaUrl || null,
      mediaTitle: p.mediaTitle || null,
      imageDataUrls: p.imageDataUrls || [],
      linkUrls: p.linkUrls || [],
      fileName: p.fileName || null,
      fileSize: p.fileSize || null,
      mimeType: p.mimeType || null,
      externalLink: p.externalLink || null,
      audioUrl: p.audioUrl || null,
      tags: p.tags || [],
      dueDate: p.dueDate || null,
      status: p.status || 'pendiente',
      grade: p.grade || null,
      likes: p.likes || [],
      reactions: p.reactions || {},
      commentsCount: safeCommentsCount,
      posX: safePosX,
      posY: safePosY,
      pinned: !!p.pinned,
      color: p.color || null,
    }).onConflictDoUpdate({
      target: posts.id,
      set: {
        columnId: p.columnId || null,
        title: p.title,
        content: p.content || '',
        evidenceType: p.evidenceType,
        mediaUrl: p.mediaUrl || null,
        mediaTitle: p.mediaTitle || null,
        imageDataUrls: p.imageDataUrls || [],
        linkUrls: p.linkUrls || [],
        fileName: p.fileName || null,
        fileSize: p.fileSize || null,
        mimeType: p.mimeType || null,
        externalLink: p.externalLink || null,
        audioUrl: p.audioUrl || null,
        tags: p.tags || [],
        dueDate: p.dueDate || null,
        status: p.status || 'pendiente',
        grade: p.grade || null,
        likes: p.likes || [],
        reactions: p.reactions || {},
        commentsCount: safeCommentsCount,
        posX: safePosX,
        posY: safePosY,
        pinned: !!p.pinned,
        color: p.color || null,
        updatedAt: new Date()
      }
    });
  } catch (err: any) {
    console.error('❌ PostgreSQL persistPost error:', err.message, p.id);
  }
}

export async function deletePostFromDb(id: string): Promise<void> {
  try {
    await db.delete(posts).where(eq(posts.id, id));
    await db.delete(comments).where(eq(comments.postId, id));
  } catch (err: any) {
    console.warn('PostgreSQL deletePost warning:', err.message);
  }
}

// Comment Persistence
export async function persistCommentToDb(c: CommentType): Promise<void> {
  try {
    await db.insert(comments).values({
      id: c.id,
      postId: c.postId,
      authorId: c.authorId,
      authorName: c.authorName,
      authorRole: c.authorRole,
      authorAvatar: c.authorAvatar,
      content: c.content,
    }).onConflictDoNothing();
  } catch (err: any) {
    console.warn('PostgreSQL persistComment warning:', err.message);
  }
}

export async function deleteCommentFromDb(id: string): Promise<void> {
  try {
    await db.delete(comments).where(eq(comments.id, id));
  } catch (err: any) {
    console.warn('PostgreSQL deleteComment warning:', err.message);
  }
}

// Material Persistence
export async function persistMaterialToDb(m: LearningMaterial): Promise<void> {
  try {
    await db.insert(materials).values({
      id: m.id,
      boardId: m.boardId || null,
      boardTitle: m.boardTitle || null,
      title: m.title,
      description: m.description || '',
      type: m.type,
      url: m.url || null,
      fileName: m.fileName || null,
      fileSize: m.fileSize || null,
      mimeType: m.mimeType || null,
      duration: m.duration || null,
      competencia: m.competencia || null,
      ficha: m.ficha || null,
      authorId: m.authorId,
      authorName: m.authorName,
      authorRole: m.authorRole,
    }).onConflictDoUpdate({
      target: materials.id,
      set: {
        boardId: m.boardId || null,
        boardTitle: m.boardTitle || null,
        title: m.title,
        description: m.description || '',
        type: m.type,
        url: m.url || null,
        fileName: m.fileName || null,
        fileSize: m.fileSize || null,
        mimeType: m.mimeType || null,
        duration: m.duration || null,
        competencia: m.competencia || null,
        ficha: m.ficha || null,
        authorName: m.authorName,
      }
    });
  } catch (err: any) {
    console.warn('PostgreSQL persistMaterial warning:', err.message);
  }
}

export async function deleteMaterialFromDb(id: string): Promise<void> {
  try {
    await db.delete(materials).where(eq(materials.id, id));
  } catch (err: any) {
    console.warn('PostgreSQL deleteMaterial warning:', err.message);
  }
}
