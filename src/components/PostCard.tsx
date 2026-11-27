import React, { useState } from 'react';
import { Post, User, Board } from '../types/index.ts';
import { RichEvidencePreview } from './RichEvidencePreview.tsx';
import {
  FileText,
  Image as ImageIcon,
  Video,
  ExternalLink,
  MessageSquare,
  Award,
  MoreVertical,
  Pin,
  Trash2,
  Calendar,
  FileCheck,
  Clock,
  Music,
  CheckCircle2,
  AlertCircle,
  Heart,
  Maximize2,
  Link2,
  Play,
  Check,
  Edit3,
  ArrowUpToLine,
  ArrowDownToLine,
  CopyPlus,
  Copy,
  ArrowRightLeft,
  Flag,
  ChevronRight
} from 'lucide-react';

interface PostCardProps {
  post: Post;
  board?: Board;
  boards?: Board[];
  currentUser: User | null;
  onGrade: (post: Post) => void;
  onOpenComments: (post: Post) => void;
  onToggleReaction: (postId: string, emoji: string) => void;
  onToggleLike?: (postId: string) => void;
  onTogglePin?: (postId: string) => void;
  onOpenDetail?: (post: Post) => void;
  onDelete: (postId: string) => void;
  onViewDocument: (post: Post, specificUrl?: string) => void;
  onEdit?: (post: Post) => void;
  onChangeColor?: (postId: string, color: string) => void;
  onDuplicate?: (post: Post) => void;
  onCopyToBoard?: (post: Post, targetBoardId: string) => void;
  onTransferToBoard?: (post: Post, targetBoardId: string) => void;
  onAddBefore?: (post: Post) => void;
  onAddAfter?: (post: Post) => void;
  onStartPresentation?: (post: Post) => void;
}

const AVAILABLE_EMOJIS = ['👍', '👏', '❤️', '💡', '⭐', '🔬'];

// Padlet Post Color Palette (as requested in attachment image_16ac7f2c.png)
const POST_COLOR_PALETTE = [
  { name: 'Blanco', value: '#ffffff', swatch: '#ffffff', borderClass: 'border-slate-300' },
  { name: 'Rojo', value: '#fee2e2', swatch: '#ef4444', borderClass: 'border-rose-400' },
  { name: 'Amarillo', value: '#fef3c7', swatch: '#f59e0b', borderClass: 'border-amber-400' },
  { name: 'Verde', value: '#dcfce7', swatch: '#22c55e', borderClass: 'border-emerald-400' },
  { name: 'Azul', value: '#e0f2fe', swatch: '#3b82f6', borderClass: 'border-sky-400' },
  { name: 'Morado', value: '#f3e8ff', swatch: '#8b5cf6', borderClass: 'border-purple-400' }
];

export const PostCard: React.FC<PostCardProps> = ({
  post,
  board,
  boards = [],
  currentUser,
  onGrade,
  onOpenComments,
  onToggleReaction,
  onToggleLike,
  onTogglePin,
  onOpenDetail,
  onDelete,
  onViewDocument,
  onEdit,
  onChangeColor,
  onDuplicate,
  onCopyToBoard,
  onTransferToBoard,
  onAddBefore,
  onAddAfter,
  onStartPresentation
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [reported, setReported] = useState(false);
  const [boardPickerMode, setBoardPickerMode] = useState<'copy' | 'transfer' | null>(null);

  // Expanded permission checks including Administrator and Board Creator
  const isAdmin = currentUser?.role === 'admin' || currentUser?.userType === 'admin';
  const isBoardCreator = !!board && currentUser?.id === board.creatorId;
  const isInstructor = currentUser?.role === 'docente' || currentUser?.userType === 'instructor';
  const isAuthor = currentUser?.id === post.authorId;
  const isTeacher = isInstructor || isAdmin || isBoardCreator;
  const canManage = isTeacher || isAuthor;

  // Format date helper
  const formatDate = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    } catch {
      return isoString;
    }
  };

  // Status visual indicator
  const getStatusBadge = () => {
    switch (post.status) {
      case 'revisada':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Revisada</span>
          </span>
        );
      case 'entregada':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-800">
            <FileCheck className="w-3.5 h-3.5 text-sky-600" />
            <span>Entregada</span>
          </span>
        );
      case 'pendiente':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Pendiente</span>
          </span>
        );
    }
  };

  const handleCopyPostLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const url = `${window.location.origin}${window.location.pathname}?board=${board?.id || post.boardId}&post=${post.id}`;
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (err) {
      console.warn('Error copying link:', err);
    }
  };

  const postShareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}?board=${board?.id || post.boardId}&post=${post.id}`
    : '#';

  const handleOpenInNewTab = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
  };

  const handleReport = (e: React.MouseEvent) => {
    e.stopPropagation();
    setReported(true);
    setTimeout(() => {
      setReported(false);
      setShowMenu(false);
    }, 2000);
  };

  const availableTargetBoards = boards.filter((b) => b.id !== (board?.id || post.boardId));

  return (
    <div
      className={`relative rounded-xl border transition-all duration-200 flex flex-col group ${
        showMenu ? 'z-40 overflow-visible' : 'overflow-hidden'
      } ${
        post.pinned
          ? 'border-amber-300 ring-1 ring-amber-300 shadow-sm'
          : 'border-slate-200/90 hover:border-slate-300 shadow-xs hover:shadow-md'
      }`}
      style={{ backgroundColor: post.color || '#ffffff' }}
    >
      {/* Top Author & Controls Bar */}
      <div className="p-3.5 pb-2 flex items-center justify-between gap-2 border-b border-slate-100/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={post.authorAvatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=student'}
            alt={post.authorName}
            className="w-7 h-7 rounded-full bg-slate-100 shrink-0 object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {post.authorName}
              </p>
              {post.pinned && (
                <Pin className="w-3 h-3 text-amber-600 fill-amber-500 shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              {(post.authorRole === 'docente' || post.authorRole === 'admin') && (
                <>
                  <span className="font-semibold text-[#00324D]">
                    {post.authorRole === 'docente' ? 'Instructor' : 'Administrador'}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{formatDate(post.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Status & Options menu trigger */}
        <div className="flex items-center gap-1.5 shrink-0">
          {getStatusBadge()}

          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(!showMenu);
                setConfirmDelete(false);
                setBoardPickerMode(null);
              }}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Opciones de publicación"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Comprehensive Padlet-style Dropdown Menu */}
            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/10 backdrop-blur-[0.5px]"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    setConfirmDelete(false);
                    setBoardPickerMode(null);
                  }}
                />

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-1.5 z-50 text-xs text-slate-700 select-none animate-in fade-in zoom-in-95 duration-150 divide-y divide-slate-100"
                  style={{ maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}
                >
                  {/* Mode: Target Board Picker (Copy / Transfer) */}
                  {boardPickerMode ? (
                    <div className="p-2 space-y-1.5">
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                        <span className="text-[11px] font-bold text-slate-800">
                          {boardPickerMode === 'copy' ? 'Copiar en otro padlet / muro' : 'Transferir a otro padlet / muro'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setBoardPickerMode(null)}
                          className="text-[10px] text-slate-400 hover:text-slate-700 font-semibold px-1"
                        >
                          Volver
                        </button>
                      </div>

                      <div className="max-h-44 overflow-y-auto space-y-1">
                        {availableTargetBoards.length === 0 ? (
                          <p className="text-[11px] text-slate-400 py-3 text-center">
                            No hay otros muros disponibles.
                          </p>
                        ) : (
                          availableTargetBoards.map((targetB) => (
                            <button
                              key={targetB.id}
                              type="button"
                              onClick={() => {
                                if (boardPickerMode === 'copy' && onCopyToBoard) {
                                  onCopyToBoard(post, targetB.id);
                                } else if (boardPickerMode === 'transfer' && onTransferToBoard) {
                                  onTransferToBoard(post, targetB.id);
                                }
                                setShowMenu(false);
                                setBoardPickerMode(null);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-[11px] text-slate-700 font-medium truncate flex items-center justify-between transition-colors"
                            >
                              <span className="truncate">{targetB.title}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Grupo 1: Abrir, Nueva pestaña, Copiar enlace, Presentación */}
                      <div className="py-1">
                        {onOpenDetail && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMenu(false);
                              onOpenDetail(post);
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                          >
                            <Maximize2 className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Abrir publicación</span>
                          </button>
                        )}

                        <a
                          href={postShareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleOpenInNewTab}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Abrir publicación en una nueva pestaña</span>
                        </a>

                        <button
                          type="button"
                          onClick={handleCopyPostLink}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-800 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Link2 className="w-4 h-4 text-slate-500 shrink-0" />
                            <span className="truncate">Copiar el enlace a la publicación</span>
                          </div>
                          {copiedLink && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                              ¡Copiado!
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowMenu(false);
                            if (onStartPresentation) {
                              onStartPresentation(post);
                            }
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                        >
                          <Play className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Iniciar la presentación desde esta publicación</span>
                        </button>
                      </div>

                      {/* Grupo 2: Paleta de Colores de la Publicación */}
                      {canManage && onChangeColor && (
                        <div className="px-3.5 py-2.5">
                          <div className="flex items-center justify-between gap-1.5">
                            {POST_COLOR_PALETTE.map((c) => {
                              const isSelected = (post.color || '#ffffff').toLowerCase() === c.value.toLowerCase();
                              return (
                                <button
                                  key={c.name}
                                  type="button"
                                  onClick={() => {
                                    onChangeColor(post.id, c.value);
                                  }}
                                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform hover:scale-115 shadow-2xs border ${c.borderClass}`}
                                  style={{ backgroundColor: c.swatch }}
                                  title={`Color ${c.name}`}
                                >
                                  {isSelected && (
                                    <Check
                                      className={`w-3.5 h-3.5 ${
                                        c.swatch === '#ffffff' ? 'text-purple-600' : 'text-white'
                                      }`}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Grupo 3: Editar publicación */}
                      {canManage && onEdit && (
                        <div className="py-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowMenu(false);
                              onEdit(post);
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                          >
                            <Edit3 className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Editar publicación</span>
                          </button>
                        </div>
                      )}

                      {/* Grupo 4: Añadir antes / Añadir después */}
                      {canManage && (
                        <div className="py-1">
                          {onAddBefore && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowMenu(false);
                                onAddBefore(post);
                              }}
                              className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                            >
                              <ArrowUpToLine className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Añadir publicación antes</span>
                            </button>
                          )}
                          {onAddAfter && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowMenu(false);
                                onAddAfter(post);
                              }}
                              className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                            >
                              <ArrowDownToLine className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Añadir publicación después</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Grupo 5: Duplicar, Copiar en otro padlet, Transferir a otro padlet */}
                      {canManage && (
                        <div className="py-1">
                          {onDuplicate && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowMenu(false);
                                onDuplicate(post);
                              }}
                              className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                            >
                              <CopyPlus className="w-4 h-4 text-slate-500 shrink-0" />
                              <span>Duplicar publicación</span>
                            </button>
                          )}

                          {onCopyToBoard && (
                            <button
                              type="button"
                              onClick={() => setBoardPickerMode('copy')}
                              className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-800 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Copy className="w-4 h-4 text-slate-500 shrink-0" />
                                <span>Copiar en otro padlet</span>
                              </div>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                          )}

                          {onTransferToBoard && (
                            <button
                              type="button"
                              onClick={() => setBoardPickerMode('transfer')}
                              className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-800 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ArrowRightLeft className="w-4 h-4 text-slate-500 shrink-0" />
                                <span>Transferir a otro padlet</span>
                              </div>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                          )}
                        </div>
                      )}

                      {/* Grupo 6: Fijar publicación, Denunciar, Calificar */}
                      <div className="py-1">
                        {isTeacher && onTogglePin && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMenu(false);
                              onTogglePin(post.id);
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-slate-800 transition-colors"
                          >
                            <Pin className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>{post.pinned ? 'Desfijar publicación' : 'Fijar publicación'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleReport}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-800 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Flag className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>Denunciar publicación</span>
                          </div>
                          {reported && (
                            <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                              Reportada
                            </span>
                          )}
                        </button>

                        {isTeacher && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMenu(false);
                              onGrade(post);
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-3 text-[#00324D] font-semibold transition-colors"
                          >
                            <Award className="w-4 h-4 text-[#39A900] shrink-0" />
                            <span>Calificar / Revisar evidencia</span>
                          </button>
                        )}
                      </div>

                      {/* Grupo 7: Eliminar publicación */}
                      {canManage && (
                        <div className="py-1">
                          {confirmDelete ? (
                            <div className="p-2.5 bg-rose-50/80 rounded-xl m-1 space-y-1.5 border border-rose-200">
                              <p className="text-[11px] font-bold text-rose-800">
                                ¿Eliminar esta publicación?
                              </p>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowMenu(false);
                                    setConfirmDelete(false);
                                    onDelete(post.id);
                                  }}
                                  className="flex-1 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-[11px] transition-colors"
                                >
                                  Sí, eliminar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(false)}
                                  className="flex-1 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded text-[11px] transition-colors"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(true)}
                              className="w-full text-left px-3.5 py-2 hover:bg-rose-50 flex items-center gap-3 text-rose-600 hover:text-rose-700 font-medium transition-colors"
                            >
                              <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                              <span>Eliminar publicación</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area (Click to open detail) */}
      <div
        onClick={() => onOpenDetail && onOpenDetail(post)}
        className="p-4 flex-1 space-y-3 cursor-pointer"
      >
        {/* Title */}
        <h4 className="text-sm font-bold text-slate-900 leading-snug">
          {post.title || (post.content ? post.content.split('\n')[0].slice(0, 80) : 'Evidencia de Aprendizaje')}
        </h4>

        {/* Narrative / Text Content */}
        {post.content && (
          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line line-clamp-4">
            {post.content}
          </p>
        )}

        {/* Rich Media & Link Previews (files, images, PDFs, videos, audios, Drive, Canva, OG web links) */}
        <RichEvidencePreview
          post={post}
          mode="card"
          onOpenDocumentModal={onViewDocument}
        />

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 pt-1">
            {post.tags.map((tag, idx) => (
              <span key={idx} className="hover:text-slate-700">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Teacher Grade & Feedback Callout (if graded) */}
        {post.grade && (
          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <Award className="w-4 h-4 text-emerald-700" />
                <span className="font-mono tabular-nums text-sm font-extrabold text-emerald-800">
                  {post.grade.score}/{post.grade.maxScore || 100} pts
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${
                    post.grade.judgment === 'aprobado' || (post.grade.score ?? 0) >= 70
                      ? 'bg-emerald-100 text-[#2c8200] border-emerald-300'
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}
                >
                  {post.grade.judgment === 'aprobado' || (post.grade.score ?? 0) >= 70 ? '✓ Aprobado' : '✗ No Aprobado'}
                </span>
              </div>
              <span className="text-[10px] text-emerald-700">
                {formatDate(post.grade.gradedAt)}
              </span>
            </div>
            {post.grade.feedback && (
              <p className="text-xs text-emerald-800 italic leading-relaxed">
                "{post.grade.feedback}"
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer: Reactions, Comments, Like */}
      <div className="p-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
        
        {/* Reactions & Like area */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {onToggleLike && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(post.id);
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors ${
                currentUser && post.likes?.includes(currentUser.id)
                  ? 'bg-rose-50 text-rose-600 font-semibold ring-1 ring-rose-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              title="Me gusta"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  currentUser && post.likes?.includes(currentUser.id)
                    ? 'fill-rose-500 text-rose-500'
                    : ''
                }`}
              />
              <span className="font-mono tabular-nums text-[11px]">{post.likes?.length || 0}</span>
            </button>
          )}

          {Object.entries(post.reactions || {}).map(([emoji, userIds]) => {
            const hasReacted = currentUser && userIds.includes(currentUser.id);
            return (
              <button
                key={emoji}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleReaction(post.id, emoji);
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors ${
                  hasReacted
                    ? 'bg-sky-100 text-sky-900 font-semibold'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                }`}
                title={`Reaccionaron: ${userIds.length}`}
              >
                <span>{emoji}</span>
                <span className="font-mono tabular-nums text-[11px]">{userIds.length}</span>
              </button>
            );
          })}

          {/* Add reaction button */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowEmojiPicker(!showEmojiPicker);
              }}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
              title="Añadir reacción"
            >
              +😊
            </button>

            {showEmojiPicker && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowEmojiPicker(false);
                  }}
                />
                <div className="absolute left-0 bottom-full mb-1 flex items-center gap-1 p-1 bg-white rounded-lg shadow-lg border border-slate-200 z-40">
                  {AVAILABLE_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleReaction(post.id, emoji);
                        setShowEmojiPicker(false);
                      }}
                      className="p-1 hover:bg-slate-100 rounded text-base transition-transform hover:scale-125"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Comments count button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenComments(post);
          }}
          className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-sky-700 transition-colors py-1 px-2 rounded hover:bg-slate-100/70 shrink-0"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="font-mono tabular-nums">{post.commentsCount || 0}</span>
          <span className="hidden sm:inline">comentarios</span>
        </button>

      </div>
    </div>
  );
};
