import React, { useState, useEffect, useRef } from 'react';
import { AppNotification, NotificationType, User } from '../types/index.ts';
import { notificationService } from '../services/notifications.ts';
import {
  Bell,
  CheckCheck,
  BookOpen,
  Award,
  FileUp,
  MessageSquare,
  Sparkles,
  ExternalLink,
  Trash2,
  RefreshCw,
  Radio,
  Clock,
  Layers
} from 'lucide-react';

interface NotificationBellProps {
  currentUser: User | null;
  notifications: AppNotification[];
  unreadCount: number;
  onNotificationRead: (id: string) => void;
  onAllNotificationsRead: () => void;
  onNotificationDeleted: (id: string) => void;
  onNavigateToBoard: (boardId: string, postId?: string) => void;
  onTriggerTestNotification?: () => void;
}

type FilterTab = 'all' | 'unread' | 'guides' | 'feedback';

export const NotificationBell: React.FC<NotificationBellProps> = ({
  currentUser,
  notifications,
  unreadCount,
  onNotificationRead,
  onAllNotificationsRead,
  onNotificationDeleted,
  onNavigateToBoard,
  onTriggerTestNotification
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkAllRead = async () => {
    try {
      setIsMarkingAll(true);
      await notificationService.markAllAsRead();
      onAllNotificationsRead();
    } catch (e) {
      console.warn('Error marking all notifications:', e);
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    if (!notif.read) {
      try {
        await notificationService.markAsRead(notif.id);
        onNotificationRead(notif.id);
      } catch (e) {
        console.warn('Error marking notification as read:', e);
      }
    }
    setIsOpen(false);
    if (notif.boardId) {
      onNavigateToBoard(notif.boardId, notif.postId);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      setDeletingId(id);
      await notificationService.deleteNotification(id);
      onNotificationDeleted(id);
    } catch (e) {
      console.warn('Error deleting notification:', e);
    } finally {
      setDeletingId(null);
    }
  };

  // Filter list
  const filteredNotifications = notifications.filter(n => {
    if (activeTab === 'unread') return !n.read;
    if (activeTab === 'guides') return n.type === 'new_guide';
    if (activeTab === 'feedback') return n.type === 'feedback';
    return true;
  });

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'new_guide':
        return <BookOpen className="w-4 h-4 text-[#39A900]" />;
      case 'feedback':
        return <Award className="w-4 h-4 text-purple-600" />;
      case 'new_evidence':
        return <FileUp className="w-4 h-4 text-blue-600" />;
      case 'comment':
        return <MessageSquare className="w-4 h-4 text-sky-600" />;
      default:
        return <Sparkles className="w-4 h-4 text-amber-500" />;
    }
  };

  const getTypeBadge = (type: NotificationType) => {
    switch (type) {
      case 'new_guide':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            Guía Didáctica SENA
          </span>
        );
      case 'feedback':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
            Retroalimentación & Calificación
          </span>
        );
      case 'new_evidence':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
            Entrega de Aprendiz
          </span>
        );
      case 'comment':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
            Comentario
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Aviso
          </span>
        );
    }
  };

  const formatTimeAgo = (dateStr: string) => {
    try {
      const now = new Date();
      const past = new Date(dateStr);
      const diffMs = now.getTime() - past.getTime();
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHour / 24);

      if (diffSec < 60) return 'Hace un momento';
      if (diffMin < 60) return `Hace ${diffMin} min`;
      if (diffHour < 24) return `Hace ${diffHour} h`;
      return `Hace ${diffDay} d`;
    } catch {
      return 'Reciente';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl transition-all flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#39A900]/50 ${
          isOpen
            ? 'bg-emerald-50 text-[#39A900] ring-2 ring-[#39A900]/40'
            : unreadCount > 0
            ? 'bg-slate-50 hover:bg-slate-100 text-slate-800'
            : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
        }`}
        title={`Notificaciones en tiempo real (${unreadCount} sin leer)`}
        aria-label="Abrir centro de notificaciones"
      >
        <Bell className={`w-5 h-5 ${unreadCount > 0 ? 'text-[#00324D] animate-pulse' : ''}`} />
        
        {/* Animated Badge Count */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 bg-[#39A900] text-white font-bold text-[11px] rounded-full flex items-center justify-center shadow-sm animate-bounce ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}

        {/* Live sync pulse dot */}
        <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white" title="Conexión en tiempo real activa" />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#00324D] to-[#00486e] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-white/10 backdrop-blur-xs">
                <Bell className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm tracking-tight">Notificaciones SENA</h3>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/40">
                    <Radio className="w-2.5 h-2.5 text-emerald-400 animate-ping" />
                    <span>En vivo</span>
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {unreadCount === 0 ? 'Todo al día' : `${unreadCount} ${unreadCount === 1 ? 'nueva alerta' : 'nuevas alertas'}`}
                </p>
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                disabled={isMarkingAll}
                className="text-xs font-semibold text-emerald-300 hover:text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="Marcar todas como leídas"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Leídas</span>
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 p-1.5 bg-slate-100/80 border-b border-slate-200 text-xs overflow-x-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({notifications.length})
            </button>
            <button
              onClick={() => setActiveTab('unread')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'unread'
                  ? 'bg-white text-[#39A900] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              No leídas ({unreadCount})
            </button>
            <button
              onClick={() => setActiveTab('guides')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                activeTab === 'guides'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3 h-3 text-[#39A900]" />
              <span>Guías</span>
            </button>
            <button
              onClick={() => setActiveTab('feedback')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                activeTab === 'feedback'
                  ? 'bg-white text-purple-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3 h-3 text-purple-600" />
              <span>Calificaciones</span>
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {filteredNotifications.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center mb-3">
                  <Bell className="w-6 h-6 stroke-1" />
                </div>
                <p className="text-sm font-bold text-slate-800">No hay notificaciones en este filtro</p>
                <p className="text-xs text-slate-500 mt-1 max-w-[240px] mx-auto">
                  {activeTab === 'unread'
                    ? 'Has revisado todas las alertas de tus muros SENA.'
                    : activeTab === 'guides'
                    ? 'Cuando tu instructor publique una guía didáctica, aparecerá aquí al instante.'
                    : activeTab === 'feedback'
                    ? 'Tus calificaciones y comentarios de evidencias aparecerán aquí.'
                    : 'Las novedades de tus muros y entregas se sincronizan en vivo.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 transition-colors cursor-pointer group flex items-start gap-3 relative ${
                    !notif.read
                      ? 'bg-emerald-50/50 hover:bg-emerald-50/90'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  {/* Left Icon Badge */}
                  <div className={`p-2 rounded-xl shrink-0 mt-0.5 shadow-2xs ${
                    notif.type === 'new_guide'
                      ? 'bg-emerald-100 border border-emerald-200'
                      : notif.type === 'feedback'
                      ? 'bg-purple-100 border border-purple-200'
                      : notif.type === 'new_evidence'
                      ? 'bg-blue-100 border border-blue-200'
                      : 'bg-slate-100 border border-slate-200'
                  }`}>
                    {getNotificationIcon(notif.type)}
                  </div>

                  {/* Body Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      {getTypeBadge(notif.type)}
                      <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1 shrink-0">
                        <Clock className="w-2.5 h-2.5 text-slate-400" />
                        {formatTimeAgo(notif.createdAt)}
                      </span>
                    </div>

                    <h4 className={`text-xs font-bold leading-snug line-clamp-1 ${
                      !notif.read ? 'text-slate-900' : 'text-slate-700'
                    }`}>
                      {notif.title}
                    </h4>

                    <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>

                    {/* Metadata preview (Score / Feedback) */}
                    {notif.metadata?.score !== undefined && (
                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          (notif.metadata.score || 0) >= 70
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          Nota: {notif.metadata.score}/{notif.metadata.maxScore || 100}
                        </span>
                        {notif.metadata.status && (
                          <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded capitalize">
                            {notif.metadata.status}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Footer Board context */}
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-600">
                      <span className="flex items-center gap-1 truncate font-medium text-slate-700" title={notif.boardTitle}>
                        <Layers className="w-3 h-3 text-[#39A900] shrink-0" />
                        <span className="truncate">{notif.boardTitle}</span>
                      </span>

                      <span className="text-[#39A900] font-bold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                        <span>Ir al muro</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </span>
                    </div>
                  </div>

                  {/* Actions / Delete */}
                  <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                    {!notif.read && (
                      <span className="w-2 h-2 rounded-full bg-[#39A900]" title="No leída" />
                    )}
                    <button
                      onClick={(e) => handleDelete(e, notif.id)}
                      disabled={deletingId === notif.id}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                      title="Eliminar notificación"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer with Instant Live Simulation Test */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 font-medium truncate">
              {currentUser?.role === 'docente' ? 'Instructor SENA' : 'Aprendiz SENA'} conectado
            </span>

            {onTriggerTestNotification && (
              <button
                onClick={onTriggerTestNotification}
                className="text-[11px] font-bold text-[#00324D] hover:text-[#39A900] hover:bg-emerald-50 px-2 py-1 rounded-lg border border-slate-200 hover:border-emerald-300 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
                title="Probar recepción de notificación en tiempo real"
              >
                <Sparkles className="w-3 h-3 text-[#39A900]" />
                <span>Simular Alerta en Vivo</span>
              </button>
            )}
          </div>

        </div>
      )}
    </div>
  );
};
