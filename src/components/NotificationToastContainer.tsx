import React from 'react';
import { AppNotification, NotificationType } from '../types/index.ts';
import {
  BookOpen,
  Award,
  FileUp,
  MessageSquare,
  Sparkles,
  X,
  ExternalLink,
  Layers,
  Radio
} from 'lucide-react';

export interface ToastItem {
  id: string;
  notification: AppNotification;
}

interface NotificationToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  onNavigateToBoard: (boardId: string, postId?: string) => void;
}

export const NotificationToastContainer: React.FC<NotificationToastContainerProps> = ({
  toasts,
  onDismiss,
  onNavigateToBoard
}) => {
  if (toasts.length === 0) return null;

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case 'new_guide':
        return <BookOpen className="w-5 h-5 text-[#39A900]" />;
      case 'feedback':
        return <Award className="w-5 h-5 text-purple-600" />;
      case 'new_evidence':
        return <FileUp className="w-5 h-5 text-blue-600" />;
      case 'comment':
        return <MessageSquare className="w-5 h-5 text-sky-600" />;
      default:
        return <Sparkles className="w-5 h-5 text-amber-500" />;
    }
  };

  const getBadge = (type: NotificationType) => {
    switch (type) {
      case 'new_guide':
        return 'Nueva Guía Didáctica';
      case 'feedback':
        return 'Retroalimentación / Calificación';
      case 'new_evidence':
        return 'Nueva Entrega de Evidencia';
      case 'comment':
        return 'Nuevo Comentario';
      default:
        return 'Aviso del Muro';
    }
  };

  return (
    <div className="fixed top-20 right-6 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none px-4 sm:px-0">
      {toasts.map(({ id, notification }) => (
        <div
          key={id}
          className="pointer-events-auto bg-white rounded-2xl shadow-2xl border-2 border-slate-100 overflow-hidden transform transition-all duration-300 animate-in slide-in-from-top-5 fade-in ring-1 ring-black/5"
          role="alert"
        >
          {/* Top colored accent line */}
          <div className={`h-1.5 w-full ${
            notification.type === 'new_guide'
              ? 'bg-[#39A900]'
              : notification.type === 'feedback'
              ? 'bg-purple-600'
              : notification.type === 'new_evidence'
              ? 'bg-blue-600'
              : 'bg-[#00324D]'
          }`} />

          <div className="p-4 flex items-start gap-3.5">
            {/* Icon Avatar */}
            <div className={`p-2.5 rounded-xl shrink-0 ${
              notification.type === 'new_guide'
                ? 'bg-emerald-50 border border-emerald-200'
                : notification.type === 'feedback'
                ? 'bg-purple-50 border border-purple-200'
                : notification.type === 'new_evidence'
                ? 'bg-blue-50 border border-blue-200'
                : 'bg-slate-50 border border-slate-200'
            }`}>
              {getIcon(notification.type)}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    notification.type === 'new_guide'
                      ? 'bg-emerald-100 text-emerald-900'
                      : notification.type === 'feedback'
                      ? 'bg-purple-100 text-purple-900'
                      : notification.type === 'new_evidence'
                      ? 'bg-blue-100 text-blue-900'
                      : 'bg-slate-100 text-slate-800'
                  }`}>
                    {getBadge(notification.type)}
                  </span>
                  <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded">
                    <Radio className="w-2 h-2 text-emerald-500 animate-pulse" />
                    <span>Ahora</span>
                  </span>
                </div>

                <button
                  onClick={() => onDismiss(id)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Cerrar notificación"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <h4 className="text-sm font-bold text-slate-900 leading-tight">
                {notification.title}
              </h4>

              <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                {notification.message}
              </p>

              {/* Score pill if feedback */}
              {notification.metadata?.score !== undefined && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[11px] font-black px-2 py-0.5 rounded bg-purple-100 text-purple-900">
                    Puntaje: {notification.metadata.score}/{notification.metadata.maxScore || 100}
                  </span>
                  {notification.metadata.status && (
                    <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded capitalize">
                      {notification.metadata.status}
                    </span>
                  )}
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="flex items-center gap-1 text-[11px] text-slate-500 truncate max-w-[170px]" title={notification.boardTitle}>
                  <Layers className="w-3 h-3 text-[#39A900] shrink-0" />
                  <span className="truncate">{notification.boardTitle}</span>
                </span>

                <button
                  onClick={() => {
                    onDismiss(id);
                    if (notification.boardId) {
                      onNavigateToBoard(notification.boardId, notification.postId);
                    }
                  }}
                  className="px-3 py-1 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <span>Ver en el Muro</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
