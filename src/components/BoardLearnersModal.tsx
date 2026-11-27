import React, { useState, useMemo } from 'react';
import { Board, Post } from '../types/index.ts';
import {
  X,
  Users,
  Search,
  CheckCircle2,
  Clock,
  Award,
  BookOpen,
  Filter,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  KeyRound
} from 'lucide-react';
import { PasswordRecoveryAdminModal } from './PasswordRecoveryAdminModal.tsx';

interface BoardLearnersModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: Board;
  posts: Post[];
  onFilterByLearner: (authorName: string) => void;
  onGradePost?: (post: Post) => void;
  onViewPost?: (post: Post) => void;
}

export interface BoardLearnerSummary {
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRole: string;
  posts: Post[];
  totalEvidences: number;
  gradedCount: number;
  pendingCount: number;
  averageScore: number | null;
  overallJudgment: 'aprobado' | 'no_aprobado' | 'pendiente';
}

export const BoardLearnersModal: React.FC<BoardLearnersModalProps> = ({
  isOpen,
  onClose,
  board,
  posts,
  onFilterByLearner,
  onGradePost,
  onViewPost
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'aprobado' | 'no_aprobado' | 'pendiente'>('all');
  const [recoveryTargetUser, setRecoveryTargetUser] = useState<any | null>(null);

  // Filter posts strictly for this specific board
  const boardPosts = useMemo(() => {
    return posts.filter((p) => p.boardId === board.id);
  }, [posts, board.id]);

  // Aggregate exclusively learners who uploaded evidence to THIS board
  const learners = useMemo(() => {
    const map = new Map<string, BoardLearnerSummary>();

    boardPosts.forEach((post) => {
      // Use authorId if available, fallback to authorName
      const key = (post.authorId && post.authorId.trim()) ? post.authorId : post.authorName.trim().toLowerCase();
      if (!key) return;

      if (!map.has(key)) {
        map.set(key, {
          authorId: post.authorId || key,
          authorName: post.authorName || 'Aprendiz SENA',
          authorAvatar: post.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(post.authorName || 'SENA')}&backgroundColor=39a900`,
          authorRole: post.authorRole || 'estudiante',
          posts: [],
          totalEvidences: 0,
          gradedCount: 0,
          pendingCount: 0,
          averageScore: null,
          overallJudgment: 'pendiente'
        });
      }

      const entry = map.get(key)!;
      entry.posts.push(post);
      entry.totalEvidences += 1;
      if (post.status === 'revisada' && post.grade) {
        entry.gradedCount += 1;
      } else {
        entry.pendingCount += 1;
      }
    });

    // Compute metrics and judgment for each learner
    const list: BoardLearnerSummary[] = [];
    map.forEach((entry) => {
      const gradedPosts = entry.posts.filter((p) => p.grade);
      if (gradedPosts.length > 0) {
        const sum = gradedPosts.reduce((acc, p) => acc + (p.grade?.score ?? 0), 0);
        entry.averageScore = Math.round(sum / gradedPosts.length);
        // Determine institutional judgment (>= 70 is Aprobado)
        entry.overallJudgment = entry.averageScore >= 70 ? 'aprobado' : 'no_aprobado';
      } else {
        entry.averageScore = null;
        entry.overallJudgment = 'pendiente';
      }
      list.push(entry);
    });

    // Sort by name
    return list.sort((a, b) => a.authorName.localeCompare(b.authorName));
  }, [boardPosts]);

  // Filter learners by search and judgment
  const filteredLearners = useMemo(() => {
    return learners.filter((learner) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = learner.authorName.toLowerCase().includes(q);
        const matchEvidence = learner.posts.some((p) => p.title.toLowerCase().includes(q));
        if (!matchName && !matchEvidence) return false;
      }

      if (statusFilter !== 'all') {
        if (learner.overallJudgment !== statusFilter) return false;
      }

      return true;
    });
  }, [learners, searchQuery, statusFilter]);

  if (!isOpen) return null;

  const totalLearners = learners.length;
  const approvedLearners = learners.filter((l) => l.overallJudgment === 'aprobado').length;
  const pendingLearners = learners.filter((l) => l.overallJudgment === 'pendiente').length;
  const notApprovedLearners = learners.filter((l) => l.overallJudgment === 'no_aprobado').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#39A900] text-white shadow-sm">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold font-display tracking-tight text-white">
                  Aprendices con Evidencias en este Muro
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#39A900] text-white">
                  {totalLearners} {totalLearners === 1 ? 'Aprendiz' : 'Aprendices'}
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate max-w-xl mt-0.5">
                Muro: <strong className="text-emerald-300 font-semibold">{board.title}</strong> · Competencia: {board.subject}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Institutional notice: ONLY learners from this board */}
        <div className="bg-emerald-50/90 border-b border-emerald-200/80 px-5 py-2.5 flex items-center gap-2 text-xs text-emerald-950 font-medium">
          <CheckCircle2 className="w-4 h-4 text-[#39A900] shrink-0" />
          <span>
            <strong>Filtro de Privacidad Institucional:</strong> Este listado muestra <strong>exclusivamente a los aprendices que han entregado evidencias en este muro</strong>. Los aprendices de otros muros no aparecen aquí.
          </span>
        </div>

        {/* Metrics Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
            <p className="text-[11px] text-slate-500 font-medium">Total Aprendices</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5 font-display">{totalLearners}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-emerald-200 shadow-2xs">
            <p className="text-[11px] text-[#2c8200] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#39A900]" />
              Aprobados (70-100)
            </p>
            <p className="text-xl font-bold text-[#2c8200] mt-0.5 font-display">{approvedLearners}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-2xs">
            <p className="text-[11px] text-amber-700 font-semibold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Por Calificar
            </p>
            <p className="text-xl font-bold text-amber-800 mt-0.5 font-display">{pendingLearners}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-rose-200 shadow-2xs">
            <p className="text-[11px] text-rose-700 font-semibold flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              No Aprobados / Plan
            </p>
            <p className="text-xl font-bold text-rose-800 mt-0.5 font-display">{notApprovedLearners}</p>
          </div>
        </div>

        {/* Filter and Search Controls */}
        <div className="p-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row gap-2.5 items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar aprendiz o evidencia..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs text-slate-900 font-medium placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#39A900]"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <span className="text-xs text-slate-500 font-medium hidden sm:inline">Estado:</span>
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs w-full sm:w-auto justify-between sm:justify-start">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-md transition-colors font-medium ${
                  statusFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todos ({learners.length})
              </button>
              <button
                onClick={() => setStatusFilter('aprobado')}
                className={`px-2.5 py-1 rounded-md transition-colors font-medium ${
                  statusFilter === 'aprobado' ? 'bg-white text-[#2c8200] shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Aprobados ({approvedLearners})
              </button>
              <button
                onClick={() => setStatusFilter('pendiente')}
                className={`px-2.5 py-1 rounded-md transition-colors font-medium ${
                  statusFilter === 'pendiente' ? 'bg-white text-amber-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pendientes ({pendingLearners})
              </button>
              <button
                onClick={() => setStatusFilter('no_aprobado')}
                className={`px-2.5 py-1 rounded-md transition-colors font-medium ${
                  statusFilter === 'no_aprobado' ? 'bg-white text-rose-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                No Aprobados ({notApprovedLearners})
              </button>
            </div>
          </div>
        </div>

        {/* Learners List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredLearners.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-700">
                {searchQuery.trim() || statusFilter !== 'all'
                  ? 'No se encontraron aprendices con los filtros seleccionados'
                  : 'Aún no hay evidencias entregadas en este muro'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                {searchQuery.trim() || statusFilter !== 'all'
                  ? 'Prueba modificando la búsqueda o seleccionando otro estado.'
                  : 'En el momento en que un aprendiz publique una evidencia en este muro colaborativo, aparecerá automáticamente en este listado.'}
              </p>
            </div>
          ) : (
            filteredLearners.map((learner) => (
              <div
                key={learner.authorId}
                className="bg-white rounded-xl border border-slate-200 hover:border-slate-300 p-4 transition-all shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Left: Author Info */}
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={learner.authorAvatar}
                    alt={learner.authorName}
                    className="w-10 h-10 rounded-full bg-slate-100 object-cover shrink-0 ring-2 ring-[#39A900]/30"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {learner.authorName}
                      </h4>
                      {(learner.authorRole === 'docente' || learner.authorRole === 'admin') && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase tracking-wide">
                          {learner.authorRole === 'admin' ? 'Administrador' : 'Instructor'}
                        </span>
                      )}
                    </div>

                    {/* Overall Status Badge */}
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {learner.overallJudgment === 'aprobado' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2c8200] bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-300">
                          <CheckCircle2 className="w-3 h-3 text-[#39A900]" />
                          Aprobado · Nota promedio: {learner.averageScore} / 100
                        </span>
                      ) : learner.overallJudgment === 'no_aprobado' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-300">
                          <ShieldAlert className="w-3 h-3 text-rose-600" />
                          No Aprobado (Plan de Mejora) · Nota: {learner.averageScore} / 100
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300">
                          <Clock className="w-3 h-3 text-amber-600" />
                          Pendiente de Calificar ({learner.totalEvidences} {learner.totalEvidences === 1 ? 'evidencia' : 'evidencias'})
                        </span>
                      )}

                      <span className="text-[11px] text-slate-500">
                        · {learner.totalEvidences} {learner.totalEvidences === 1 ? 'entrega' : 'entregas'} en este muro
                      </span>
                    </div>

                    {/* Evidences list pills */}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {learner.posts.map((post) => (
                        <div
                          key={post.id}
                          className="inline-flex items-center gap-1 text-[11px] bg-slate-50 hover:bg-slate-100 text-slate-700 px-2 py-1 rounded-md border border-slate-200 transition-colors"
                        >
                          <span className="truncate max-w-[180px] font-medium" title={post.title}>
                            {post.title}
                          </span>
                          {post.grade ? (
                            <span
                              className={`text-[10px] font-bold px-1 rounded ${
                                post.grade.judgment === 'aprobado' || post.grade.score >= 70
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {post.grade.score}/100
                            </span>
                          ) : (
                            <span className="text-[10px] bg-amber-100 text-amber-800 px-1 rounded font-medium">
                              Sin calificar
                            </span>
                          )}
                          {onViewPost && (
                            <button
                              onClick={() => {
                                onViewPost(post);
                                onClose();
                              }}
                              className="text-slate-400 hover:text-[#39A900] ml-0.5"
                              title="Ver detalle de evidencia"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center flex-wrap">
                  <button
                    onClick={() => {
                      setRecoveryTargetUser({
                        id: learner.authorId,
                        name: learner.authorName,
                        role: learner.authorRole || 'estudiante',
                        userType: 'aprendiz',
                        avatar: learner.authorAvatar,
                        ficha: board.ficha || ''
                      });
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors flex items-center gap-1.5"
                    title="Restablecer contraseña o emitir PIN de recuperación para este aprendiz"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                    <span>Restablecer Clave</span>
                  </button>

                  <button
                    onClick={() => {
                      onFilterByLearner(learner.authorName);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5"
                    title="Filtrar el muro para ver solo las tarjetas de este aprendiz"
                  >
                    <Filter className="w-3.5 h-3.5 text-[#39A900]" />
                    <span>Ver en el Muro</span>
                  </button>

                  {onGradePost && learner.posts.length > 0 && (
                    <button
                      onClick={() => {
                        const targetPost = learner.posts.find((p) => !p.grade) || learner.posts[0];
                        onGradePost(targetPost);
                        onClose();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>{learner.posts.some((p) => p.grade) ? 'Calificar / Editar' : 'Calificar'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Total en este muro: <strong className="text-slate-800">{totalLearners} aprendices</strong> con entregas registradas.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg transition-colors"
          >
            Cerrar
          </button>
        </div>

      </div>

      {/* Admin Password Recovery Modal for this Apprentice */}
      {recoveryTargetUser && (
        <PasswordRecoveryAdminModal
          isOpen={!!recoveryTargetUser}
          onClose={() => setRecoveryTargetUser(null)}
          targetUser={recoveryTargetUser}
        />
      )}
    </div>
  );
};
