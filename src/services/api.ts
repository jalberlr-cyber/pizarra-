import {
  Board,
  Post,
  Comment,
  User,
  BoardTemplate,
  LearningMaterial,
  RegisterRequest,
  CharacterizeUserRequest,
  CharacterizationStats,
  FirebaseStorageStats,
  EvaluationRubric,
  GenerateRubricRequest,
  BrujulaChatRequest,
  BrujulaChatResponse,
  PasswordRecoveryResponse,
  PasswordResetResponse,
  PasswordResetRequest,
  SetupInitialPasswordRequest
} from '../types/index.ts';

const API_BASE = '/api';

export function getAuthHeaders(extraHeaders?: Record<string, string>): Record<string, string> {
  const activeUserId = typeof window !== 'undefined' ? (localStorage.getItem('sena_active_user_id') || '') : '';
  return {
    'Content-Type': 'application/json',
    ...(activeUserId ? { 'x-user-id': activeUserId } : {}),
    ...(extraHeaders || {})
  };
}

export const api = {
  // Auth & Characterized Users
  async getCurrentUser(): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al obtener usuario');
    return res.json();
  },

  async getUsers(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/users`);
    if (!res.ok) throw new Error('Error al obtener usuarios');
    return res.json();
  },

  async getCharacterizationStats(): Promise<CharacterizationStats> {
    const res = await fetch(`${API_BASE}/users/stats`);
    if (!res.ok) throw new Error('Error al obtener estadísticas de caracterización');
    return res.json();
  },

  async characterizeUser(data: CharacterizeUserRequest): Promise<{ success: boolean; user: User; message: string }> {
    const res = await fetch(`${API_BASE}/users/characterize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al caracterizar usuario');
    }
    const result = await res.json();
    if (typeof window !== 'undefined' && result?.user?.id) {
      localStorage.setItem('sena_active_user_id', result.user.id);
      localStorage.setItem('sena_registered_user_name', result.user.name);
      localStorage.setItem('sena_registered_user_email', result.user.email);
    }
    return result;
  },

  async updateUserCharacterization(
    id: string,
    data: Partial<CharacterizeUserRequest>
  ): Promise<{ success: boolean; user: User; message: string }> {
    const res = await fetch(`${API_BASE}/users/${id}/characterize`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al actualizar caracterización');
    }
    const result = await res.json();
    if (typeof window !== 'undefined' && result?.user?.id) {
      localStorage.setItem('sena_active_user_id', result.user.id);
      localStorage.setItem('sena_registered_user_name', result.user.name);
      localStorage.setItem('sena_registered_user_email', result.user.email);
    }
    return result;
  },

  async deleteUser(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/users/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al eliminar usuario');
    }
  },

  async switchUser(userId: string): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/switch-user`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ userId })
    });
    if (!res.ok) throw new Error('Error al cambiar usuario');
    const user = await res.json();
    if (typeof window !== 'undefined' && user?.id) {
      localStorage.setItem('sena_active_user_id', user.id);
      localStorage.setItem('sena_registered_user_name', user.name);
      localStorage.setItem('sena_registered_user_email', user.email);
    }
    return user;
  },

  async login(identifier: string, password?: string): Promise<{ success: boolean; user: User; message: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ identifier, password })
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.error || 'Credenciales incorrectas. Verifica tus datos e intenta de nuevo.') as Error & {
        code?: string;
        requiresPasswordSetup?: boolean;
      };
      if (errData.code) error.code = errData.code;
      if (errData.requiresPasswordSetup) error.requiresPasswordSetup = true;
      throw error;
    }
    const data = await res.json();
    if (typeof window !== 'undefined' && data?.user?.id) {
      localStorage.setItem('sena_active_user_id', data.user.id);
      localStorage.setItem('sena_registered_user_name', data.user.name);
      localStorage.setItem('sena_registered_user_email', data.user.email);
    }
    return data;
  },

  async setupInitialPassword(
    data: SetupInitialPasswordRequest
  ): Promise<{ success: boolean; user: User; message: string }> {
    const res = await fetch(`${API_BASE}/auth/setup-password`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'No se pudo configurar la nueva contraseña.');
    }
    const result = await res.json();
    if (typeof window !== 'undefined' && result?.user?.id) {
      localStorage.setItem('sena_active_user_id', result.user.id);
      localStorage.setItem('sena_registered_user_name', result.user.name);
      localStorage.setItem('sena_registered_user_email', result.user.email);
    }
    return result;
  },

  async register(data: RegisterRequest): Promise<{ success: boolean; user: User; message: string }> {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al registrar usuario');
    }
    const result = await res.json();
    if (typeof window !== 'undefined' && result?.user?.id) {
      localStorage.setItem('sena_active_user_id', result.user.id);
      localStorage.setItem('sena_registered_user_name', result.user.name);
      localStorage.setItem('sena_registered_user_email', result.user.email);
    }
    return result;
  },

  async requestPasswordRecovery(identifier: string): Promise<PasswordRecoveryResponse> {
    const res = await fetch(`${API_BASE}/auth/recover-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'No se pudo iniciar la recuperación de contraseña');
    }
    return res.json();
  },

  async resetPassword(data: PasswordResetRequest): Promise<PasswordResetResponse> {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al restablecer contraseña');
    }
    const result = await res.json();
    if (typeof window !== 'undefined' && result?.user?.id) {
      localStorage.setItem('sena_active_user_id', result.user.id);
      localStorage.setItem('sena_registered_user_name', result.user.name);
      localStorage.setItem('sena_registered_user_email', result.user.email);
    }
    return result;
  },

  async adminResetUserPassword(
    userId: string,
    newPassword?: string
  ): Promise<{ success: boolean; user: User; generatedPassword?: string; recoveryCode?: string; message: string }> {
    const res = await fetch(`${API_BASE}/users/${userId}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al restablecer contraseña del usuario');
    }
    return res.json();
  },

  async logout(): Promise<void> {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('sena_active_user_id');
      localStorage.removeItem('sena_registered_user_name');
      localStorage.removeItem('sena_registered_user_email');
    }
    await fetch(`${API_BASE}/auth/logout`, { method: 'POST' });
  },

  async checkInstitutionalEmail(email: string): Promise<{ isInstitutional: boolean; domain: string | null; message: string }> {
    const res = await fetch(`${API_BASE}/auth/check-institutional`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return res.json();
  },

  async validateBoardAccess(boardId: string, code: string): Promise<{ valid: boolean; board?: Board }> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/validate-access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Código de acceso incorrecto');
    }
    return res.json();
  },

  async updateBoardAccessCode(boardId: string, newCode: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/access-code`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ newCode })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al actualizar código de acceso');
    }
    return res.json();
  },

  // Templates
  async getTemplates(): Promise<BoardTemplate[]> {
    const res = await fetch(`${API_BASE}/templates`);
    if (!res.ok) throw new Error('Error al obtener plantillas');
    return res.json();
  },

  // Boards
  async getBoards(): Promise<Board[]> {
    const res = await fetch(`${API_BASE}/boards`);
    if (!res.ok) throw new Error('Error al obtener tableros');
    return res.json();
  },

  async getBoard(id: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${id}`);
    if (!res.ok) throw new Error('Tablero no encontrado');
    return res.json();
  },

  async createBoard(data: Partial<Board>): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al crear tablero');
    }
    return res.json();
  },

  async updateBoard(id: string, data: Partial<Board>): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Error al actualizar tablero');
    return res.json();
  },

  async deleteBoard(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/boards/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al eliminar tablero');
  },

  async joinBoard(code: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/join`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ code })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Código de tablero inválido');
    }
    return res.json();
  },

  async recordBoardVisit(boardId: string, userId?: string): Promise<string[]> {
    const res = await fetch(`${API_BASE}/boards/${encodeURIComponent(boardId)}/visit`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ userId })
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data.visitedBoardIds) ? data.visitedBoardIds : [];
  },

  async getAccessibleBoardIds(userId: string): Promise<{
    visitedBoardIds: string[];
    uploadedBoardIds: string[];
    accessibleBoardIds: string[];
  }> {
    const res = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}/accessible-boards`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) {
      return { visitedBoardIds: [], uploadedBoardIds: [], accessibleBoardIds: [] };
    }
    return res.json();
  },

  async toggleFreezeBoard(boardId: string, isFrozen?: boolean, message?: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/freeze`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ isFrozen, message })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al cambiar estado de congelación');
    }
    return res.json();
  },

  // Posts / Evidencias
  async getAllPosts(): Promise<Post[]> {
    const res = await fetch(`${API_BASE}/posts/all`);
    if (!res.ok) throw new Error('Error al obtener publicaciones');
    return res.json();
  },

  async getPosts(boardId: string): Promise<Post[]> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/posts`);
    if (!res.ok) throw new Error('Error al obtener publicaciones');
    return res.json();
  },

  async uploadFile(payload: {
    fileName: string;
    fileSize?: string;
    mimeType?: string;
    dataUrl: string;
  }): Promise<{
    success: boolean;
    fileUrl: string;
    fileName: string;
    fileSize: string;
    mimeType: string;
  }> {
    const res = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al subir el archivo al servidor');
    }
    return res.json();
  },

  async createPost(boardId: string, postData: Partial<Post>): Promise<Post> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/posts`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(postData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al crear evidencia');
    }
    return res.json();
  },

  async updatePost(id: string, postData: Partial<Post>): Promise<Post> {
    const res = await fetch(`${API_BASE}/posts/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(postData)
    });
    if (!res.ok) throw new Error('Error al actualizar publicación');
    return res.json();
  },

  async deletePost(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/posts/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al eliminar evidencia');
  },

  async updatePostPosition(id: string, posX?: number, posY?: number, columnId?: string): Promise<Post> {
    const res = await fetch(`${API_BASE}/posts/${id}/position`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ posX, posY, columnId })
    });
    if (!res.ok) throw new Error('Error al mover publicación');
    return res.json();
  },

  async gradePost(
    id: string,
    score: number,
    feedback: string,
    maxScore = 100,
    status: 'revisada' | 'pendiente' = 'revisada',
    gradedByName?: string,
    judgment?: 'aprobado' | 'no_aprobado',
    scaleType?: 'numeric_100' | 'binary_sena'
  ): Promise<Post> {
    const res = await fetch(`${API_BASE}/posts/${id}/grade`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ score, feedback, maxScore, status, gradedByName, judgment, scaleType })
    });
    if (!res.ok) throw new Error('Error al calificar evidencia');
    return res.json();
  },

  async toggleReaction(postId: string, emoji: string): Promise<Post> {
    const res = await fetch(`${API_BASE}/posts/${postId}/reactions`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ emoji })
    });
    if (!res.ok) throw new Error('Error al registrar reacción');
    return res.json();
  },

  async toggleLike(postId: string): Promise<Post> {
    const res = await fetch(`${API_BASE}/posts/${postId}/like`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al dar like');
    return res.json();
  },

  async togglePin(postId: string): Promise<Post> {
    const res = await fetch(`${API_BASE}/posts/${postId}/pin`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al fijar publicación');
    return res.json();
  },

  async setAnnouncement(boardId: string, announcement: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/announcement`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ announcement })
    });
    if (!res.ok) throw new Error('Error al actualizar aviso');
    return res.json();
  },

  async addSection(boardId: string, title: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/sections`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ title })
    });
    if (!res.ok) throw new Error('Error al agregar sección');
    return res.json();
  },

  async deleteSection(boardId: string, sectionId: string): Promise<Board> {
    const res = await fetch(`${API_BASE}/boards/${boardId}/sections/${sectionId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al eliminar sección');
    return res.json();
  },

  // Comments
  async getComments(postId: string): Promise<Comment[]> {
    const res = await fetch(`${API_BASE}/posts/${postId}/comments`);
    if (!res.ok) throw new Error('Error al obtener comentarios');
    return res.json();
  },

  async addComment(postId: string, content: string): Promise<Comment> {
    const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ content })
    });
    if (!res.ok) throw new Error('Error al añadir comentario');
    return res.json();
  },

  async deleteComment(commentId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/comments/${commentId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al eliminar comentario');
  },

  // Learning Materials / Guías / Videos (SENA Wall)
  async getMaterials(boardId?: string): Promise<LearningMaterial[]> {
    const url = boardId ? `${API_BASE}/materials?boardId=${encodeURIComponent(boardId)}` : `${API_BASE}/materials`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Error al obtener materiales de formación');
    return res.json();
  },

  async createMaterial(data: Partial<LearningMaterial>): Promise<LearningMaterial> {
    const res = await fetch(`${API_BASE}/materials`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al guardar material de formación');
    }
    return res.json();
  },

  async deleteMaterial(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/materials/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al eliminar material');
  },

  // Firebase Storage Statistics
  async getStorageStats(boardId?: string): Promise<FirebaseStorageStats> {
    const url = boardId ? `${API_BASE}/storage/stats?boardId=${encodeURIComponent(boardId)}` : `${API_BASE}/storage/stats`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Error al obtener estadísticas de Firebase Storage');
    return res.json();
  },

  // --- GEMINI AI EVALUATION RUBRIC GENERATOR (SENA) ---
  async generateRubric(req: GenerateRubricRequest): Promise<EvaluationRubric> {
    const res = await fetch(`${API_BASE}/ai/generate-rubric`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(req)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al generar la rúbrica pedagógica');
    }
    const data = await res.json();
    return data.rubric;
  },

  async attachRubricToBoard(
    rubric: EvaluationRubric,
    boardId: string,
    authorInfo?: { authorId?: string; authorName?: string; authorRole?: string }
  ): Promise<{ success: boolean; material: LearningMaterial; message: string }> {
    const res = await fetch(`${API_BASE}/ai/rubrics/attach-to-board`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ rubric, boardId, ...(authorInfo || {}) })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al adjuntar la rúbrica al muro');
    }
    return res.json();
  },

  // --- BRÚJULA DEL SABER (CHATBOT PEDAGÓGICO SENA CON GEMINI) ---
  async chatBrujula(req: BrujulaChatRequest): Promise<BrujulaChatResponse> {
    const res = await fetch(`${API_BASE}/ai/brujula-chat`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(req)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al conectar con la Brújula del Saber');
    }
    return res.json();
  },

  // --- LINK PREVIEW METADATA ---
  async getLinkPreview(url: string): Promise<{
    url: string;
    originalUrl: string;
    domain: string;
    title: string;
    description: string;
    image?: string;
    favicon?: string;
    siteName?: string;
    kind: 'image' | 'pdf' | 'youtube' | 'google_drive' | 'webpage';
    embedUrl?: string;
    embeddable: boolean;
    contentType?: string;
    blockedBySite?: boolean;
  }> {
    const clean = (url || '').trim();
    const cached = linkPreviewClientCache.get(clean);
    if (cached) return cached;

    const inflight = linkPreviewInflight.get(clean);
    if (inflight) return inflight;

    const promise = fetch(`${API_BASE}/link-preview?url=${encodeURIComponent(clean)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('No se pudo obtener vista previa');
        }
        const data = await res.json();
        linkPreviewClientCache.set(clean, data);
        return data;
      })
      .finally(() => {
        linkPreviewInflight.delete(clean);
      });

    linkPreviewInflight.set(clean, promise);
    return promise;
  },

  // Reset seed
  async resetSeed(): Promise<void> {
    const res = await fetch(`${API_BASE}/reset-seed`, { method: 'POST' });
    if (!res.ok) throw new Error('Error al reiniciar datos');
  }
};

const linkPreviewClientCache = new Map<string, any>();
const linkPreviewInflight = new Map<string, Promise<any>>();
