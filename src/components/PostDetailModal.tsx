import React, { useState } from 'react';
import { Post, User, Comment } from '../types/index.ts';
import { RichEvidencePreview } from './RichEvidencePreview.tsx';
import {
  X,
  Heart,
  MessageSquare,
  Award,
  Pin,
  ExternalLink,
  Download,
  FileText,
  Music,
  Send,
  Trash2,
  Calendar,
  CheckCircle2,
  Tag,
  Edit3
} from 'lucide-react';

interface PostDetailModalProps {
  post: Post | null;
  currentUser: User | null;
  comments: Comment[];
  isOpen: boolean;
  onClose: () => void;
  onToggleLike: (postId: string) => void;
  onTogglePin?: (postId: string) => void;
  onAddComment: (postId: string, content: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onGrade?: (post: Post) => void;
  onDeletePost?: (postId: string) => void;
  onEdit?: (post: Post) => void;
  onViewDocument?: (post: Post, specificUrl?: string) => void;
}

export const PostDetailModal: React.FC<PostDetailModalProps> = ({
  post,
  currentUser,
  comments,
  isOpen,
  onClose,
  onToggleLike,
  onTogglePin,
  onAddComment,
  onDeleteComment,
  onGrade,
  onDeletePost,
  onEdit,
  onViewDocument
}) => {
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  if (!isOpen || !post) return null;

  const isTeacher = currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'instructor' || currentUser?.userType === 'admin';
  const isAuthor = currentUser?.id === post.authorId;
  const canManage = isTeacher || isAuthor;

  const hasLiked = currentUser && post.likes?.includes(currentUser.id);
  const likesCount = post.likes?.length || 0;

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await onAddComment(post.id, commentText.trim());
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/50">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={post.authorAvatar}
              alt={post.authorName}
              className="w-10 h-10 rounded-full bg-slate-200 shrink-0 object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 truncate">
                  {post.authorName}
                </span>
                {(post.authorRole === 'docente' || post.authorRole === 'admin') && (
                  <span className="text-[11px] font-semibold text-[#00324D] bg-white px-2 py-0.5 rounded border border-slate-200">
                    {post.authorRole === 'docente' ? 'Instructor' : 'Administrador'}
                  </span>
                )}
                {post.pinned && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-semibold border border-amber-200">
                    <Pin className="w-3 h-3 fill-amber-500" />
                    Fijado
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {new Date(post.createdAt).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isTeacher && onTogglePin && (
              <button
                onClick={() => onTogglePin(post.id)}
                className={`p-2 rounded-lg text-xs font-medium transition-colors ${
                  post.pinned
                    ? 'bg-amber-100 text-amber-800'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
                title={post.pinned ? 'Desfijar' : 'Fijar arriba'}
              >
                <Pin className="w-4 h-4" />
              </button>
            )}

            {canManage && onEdit && (
              <button
                onClick={() => {
                  onClose();
                  onEdit(post);
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                title="Editar título, explicación o archivos de esta evidencia"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Editar</span>
              </button>
            )}

            {isTeacher && onGrade && (
              <button
                onClick={() => {
                  onClose();
                  onGrade(post);
                }}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Award className="w-3.5 h-3.5" />
                <span>{post.grade ? 'Editar Nota' : 'Calificar'}</span>
              </button>
            )}

            {canManage && onDeletePost && (
              <button
                onClick={() => {
                  if (window.confirm('¿Eliminar esta evidencia?')) {
                    onClose();
                    onDeletePost(post.id);
                  }
                }}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                title="Eliminar publicación"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Post Title */}
          <h2 className="text-xl font-bold text-slate-900 font-display leading-snug">
            {post.title}
          </h2>

          {/* Description / Text */}
          {post.content && (
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50/70 p-4 rounded-xl border border-slate-100">
              {post.content}
            </div>
          )}

          {/* Rich Media, PDFs, Embeds & Link Previews */}
          <RichEvidencePreview
            post={post}
            mode="detail"
            onOpenDocumentModal={onViewDocument}
          />

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {post.tags.map((t, idx) => (
                <span
                  key={idx}
                  className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}

          {/* Teacher Grade Callout */}
          {post.grade && (
            <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs flex-wrap">
                  <Award className="w-4 h-4 text-emerald-700" />
                  <span>Evaluación Docente:</span>
                  <span className="text-base font-extrabold text-emerald-800 font-mono">
                    {post.grade.score}/{post.grade.maxScore || 100} pts
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                      post.grade.judgment === 'aprobado' || (post.grade.score ?? 0) >= 70
                        ? 'bg-emerald-100 text-[#2c8200] border-emerald-300'
                        : 'bg-rose-100 text-rose-800 border-rose-300'
                    }`}
                  >
                    {post.grade.judgment === 'aprobado' || (post.grade.score ?? 0) >= 70
                      ? '✓ Aprobado (A)'
                      : '✗ No Aprobado (D)'}
                  </span>
                </div>
                <span className="text-[11px] text-emerald-700 font-medium">
                  Por {post.grade.gradedByName}
                </span>
              </div>
              {post.grade.feedback && (
                <p className="text-xs text-emerald-800 italic leading-relaxed">
                  "{post.grade.feedback}"
                </p>
              )}
            </div>
          )}

          {/* Likes & Reactions Bar */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
            {/* Heart Like button (from alfredang/padlet) */}
            <button
              onClick={() => onToggleLike(post.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                hasLiked
                  ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              <Heart
                className={`w-4 h-4 transition-transform ${
                  hasLiked ? 'fill-rose-500 text-rose-500 scale-110' : ''
                }`}
              />
              <span className="font-mono tabular-nums">{likesCount}</span>
              <span>{likesCount === 1 ? 'me gusta' : 'me gusta'}</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <MessageSquare className="w-4 h-4" />
              <span>{comments.length} comentarios</span>
            </div>
          </div>

          {/* Comments Thread */}
          <div className="pt-2 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Comentarios y Diálogo Pedagógico
            </h4>

            {comments.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">
                Sin comentarios aún. Escribe el primer aporte o sugerencia.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {comments.map((c) => {
                  const canDelete =
                    currentUser?.id === c.authorId || currentUser?.role === 'docente';
                  return (
                    <div
                      key={c.id}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs flex items-start gap-2.5 group"
                    >
                      <img
                        src={c.authorAvatar}
                        alt={c.authorName}
                        className="w-7 h-7 rounded-full bg-slate-200 object-cover shrink-0 mt-0.5"
                        referrerPolicy="no-referrer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900">
                              {c.authorName}
                            </span>
                            <span className="text-[10px] text-slate-400 capitalize">
                              ({c.authorRole})
                            </span>
                          </div>
                          {canDelete && (
                            <button
                              onClick={() => onDeleteComment(c.id)}
                              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-0.5 transition-opacity"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-slate-700 leading-relaxed mt-1">
                          {c.content}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Comment Form */}
            <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                required
                placeholder="Escribe un comentario constructivo..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="flex-1 px-3 py-2 text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#39A900]"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="px-3.5 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Comentar</span>
              </button>
            </form>
          </div>

        </div>

      </div>
    </div>
  );
};
