import React, { useState } from 'react';
import { Board, User } from '../types/index.ts';
import { Copy, Check, Lock, Globe, Key, Trash2, Columns3, LayoutGrid, Move, GitCommit } from 'lucide-react';

interface BoardCardProps {
  board: Board;
  currentUser: User | null;
  onOpen: (boardId: string) => void;
  onDelete: (boardId: string) => void;
}

export const BoardCard: React.FC<BoardCardProps> = ({
  board,
  currentUser,
  onOpen,
  onDelete
}) => {
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(board.accessCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDelete(true);
  };

  const handleConfirmDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(board.id);
    setConfirmDelete(false);
  };

  const handleCancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDelete(false);
  };

  const getLayoutIcon = () => {
    switch (board.layoutType) {
      case 'columns':
        return <Columns3 className="w-3.5 h-3.5" />;
      case 'grid':
        return <LayoutGrid className="w-3.5 h-3.5" />;
      case 'free':
        return <Move className="w-3.5 h-3.5" />;
      case 'timeline':
        return <GitCommit className="w-3.5 h-3.5" />;
      default:
        return <LayoutGrid className="w-3.5 h-3.5" />;
    }
  };

  const getLayoutLabel = () => {
    switch (board.layoutType) {
      case 'columns':
        return 'Columnas';
      case 'grid':
        return 'Cuadrícula';
      case 'free':
        return 'Lienzo libre';
      case 'timeline':
        return 'Línea de tiempo';
    }
  };

  const isCreatedToday = React.useMemo(() => {
    if (!board.createdAt) return false;
    const createdDate = new Date(board.createdAt);
    const now = new Date();
    const diffHours = (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60);
    return diffHours >= 0 && diffHours < 28;
  }, [board.createdAt]);

  const formattedDate = React.useMemo(() => {
    if (!board.createdAt) return null;
    try {
      const d = new Date(board.createdAt);
      return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return null;
    }
  }, [board.createdAt]);

  const isAdmin = currentUser?.userType === 'admin' || currentUser?.role === 'admin';
  const normalizedUserName = (currentUser?.name || '').toLowerCase().trim();
  const normalizedCreatorName = (board.creatorName || '').replace(/^Por\s+/i, '').toLowerCase().trim();
  const isOwner =
    isAdmin ||
    currentUser?.id === board.creatorId ||
    (!!normalizedUserName &&
      !!normalizedCreatorName &&
      normalizedUserName === normalizedCreatorName &&
      (currentUser?.role === 'docente' || currentUser?.userType === 'instructor'));

  return (
    <div
      onClick={() => onOpen(board.id)}
      className={`group bg-white rounded-xl border shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col overflow-hidden cursor-pointer ${
        isCreatedToday ? 'ring-2 ring-emerald-500/50 border-emerald-400' : 'border-slate-200/90'
      }`}
    >
      {/* Visual Cover Top Banner with Background Image Support */}
      <div
        className="h-28 w-full relative p-4 flex flex-col justify-between overflow-hidden bg-cover bg-center"
        style={{
          backgroundColor: board.coverColor || '#39A900',
          backgroundImage: board.backgroundImage
            ? `linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0.65)), url(${board.backgroundImage})`
            : `radial-gradient(circle at 10% 20%, rgba(255,255,255,0.15) 0%, transparent 60%)`
        }}
      >
        <div className="flex items-center justify-between z-10 gap-2">
          <div className="flex items-center gap-1.5 overflow-hidden">
            <span className="text-xs font-semibold text-white/95 bg-black/35 backdrop-blur-xs px-2 py-0.5 rounded truncate max-w-[130px]">
              {board.subject}
            </span>
            {board.isDemo ? (
              <span className="text-[10px] font-semibold text-slate-300 bg-black/40 backdrop-blur-xs px-1.5 py-0.2 rounded border border-white/20 whitespace-nowrap">
                🧪 Demo
              </span>
            ) : (
              <span className="text-[10px] font-black text-white bg-[#39A900] px-1.5 py-0.2 rounded shadow-xs border border-emerald-300 whitespace-nowrap">
                🌟 Real
              </span>
            )}
            {isCreatedToday && (
              <span className="flex items-center gap-1 bg-amber-400 text-slate-900 border border-amber-200 text-[10px] font-black px-2 py-0.5 rounded shadow-xs whitespace-nowrap">
                ✨ Hoy
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {board.isFrozen && (
              <span className="flex items-center gap-1 bg-sky-950/80 text-sky-200 border border-sky-400/30 text-[10px] font-semibold px-2 py-0.5 rounded">
                ❄️ Congelado
              </span>
            )}
            <div className="flex items-center gap-1 bg-black/35 backdrop-blur-xs px-2 py-0.5 rounded text-white/90 text-xs">
              {board.privacy === 'code' ? (
                <Key className="w-3 h-3" />
              ) : board.privacy === 'invite' ? (
                <Lock className="w-3 h-3" />
              ) : (
                <Globe className="w-3 h-3" />
              )}
              <span className="capitalize">{board.privacy === 'code' ? 'Con código' : board.privacy === 'invite' ? 'Privado' : 'Público'}</span>
            </div>
          </div>
        </div>

        {/* Board title in banner */}
        <h3 className="text-base font-bold text-white leading-snug line-clamp-1 z-10 drop-shadow-xs">
          {board.title}
        </h3>
      </div>

      {/* Content Body */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-4">
          {board.description || 'Sin descripción detallada disponible.'}
        </p>

        <div>
          {/* Clean Unboxed Metadata */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 mb-3">
            <span className="flex items-center gap-1 text-slate-700">
              {getLayoutIcon()}
              <span>{getLayoutLabel()}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span title={board.creatorName} className="font-semibold text-slate-800 truncate max-w-[165px]">
              Instructor: {board.creatorName?.replace(/^Por\s+/i, '') || 'Instructor SENA'}
            </span>
            {formattedDate && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className={`text-slate-500 ${isCreatedToday ? 'font-bold text-emerald-700' : ''}`}>
                  {isCreatedToday ? 'Hoy' : formattedDate}
                </span>
              </>
            )}
            {board.columns && board.columns.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>{board.columns.length} fases</span>
              </>
            )}
            {board.isFrozen && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-sky-700 font-medium">Entregas cerradas</span>
              </>
            )}
          </div>

          {/* Footer Bar: Code copy & actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1 text-[11px] font-mono font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 px-2 py-1 rounded transition-colors"
              title="Copiar código para estudiantes"
            >
              {copied ? <Check className="w-3 h-3 text-[#39A900]" /> : <Copy className="w-3 h-3" />}
              <span>{board.accessCode}</span>
            </button>

            <div className="flex items-center gap-2">
              {isOwner && (
                confirmDelete ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg animate-in fade-in duration-150"
                  >
                    <span className="text-[10px] font-bold text-rose-700">¿Eliminar?</span>
                    <button
                      type="button"
                      onClick={handleConfirmDelete}
                      className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded shadow-2xs transition-colors"
                      title="Confirmar eliminación definitiva del muro"
                    >
                      Sí
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelDelete}
                      className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-semibold rounded transition-colors"
                      title="Cancelar"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                    title={isAdmin ? "Eliminar muro (Administrador)" : "Eliminar mi muro"}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )
              )}
              <span className="text-xs font-semibold text-[#39A900] group-hover:text-[#2c8200] flex items-center gap-0.5">
                Abrir Muro &rarr;
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
