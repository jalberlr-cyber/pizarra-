import { AppNotification, NotificationType } from '../types/index.ts';
import { getAuthHeaders } from './api.ts';

const API_BASE = '/api';

export const notificationService = {
  async getNotifications(): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
    const res = await fetch(`${API_BASE}/notifications`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al cargar notificaciones');
    return res.json();
  },

  async markAsRead(id: string): Promise<number> {
    const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al marcar notificación como leída');
    const data = await res.json();
    return data.unreadCount;
  },

  async markAllAsRead(): Promise<void> {
    const res = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al marcar todas las notificaciones');
  },

  async deleteNotification(id: string): Promise<number> {
    const res = await fetch(`${API_BASE}/notifications/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Error al eliminar notificación');
    const data = await res.json();
    return data.unreadCount;
  },

  async testNotification(params?: {
    type?: NotificationType;
    title?: string;
    message?: string;
    boardId?: string;
  }): Promise<{ success: boolean; notification: AppNotification }> {
    const res = await fetch(`${API_BASE}/notifications/test`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(params || {})
    });
    if (!res.ok) throw new Error('Error al enviar notificación de prueba');
    return res.json();
  }
};

/**
 * Elegant Web Audio API harmonic chime for real-time alerts
 */
export function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const now = ctx.currentTime;
    
    // Note 1: E5 (659.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Note 2: A5 (880 Hz) - SENA cheerful harmonic chord
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.1, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.55);
  } catch {
    // Audio autostart may be blocked before first user gesture
  }
}

export type RealtimeNotificationCallback = (notif: AppNotification) => void;
export type UnreadCountCallback = (count: number) => void;
export type InitCallback = (notifs: AppNotification[], count: number) => void;
export type BoardUpdatedCallback = (event: { boardId: string; event: string; postId?: string }) => void;

/**
 * Real-time notification client connecting via WebSocket with SSE fallback
 */
export class NotificationRealtimeClient {
  private ws: WebSocket | null = null;
  private sse: EventSource | null = null;
  private userId: string;
  private onNotificationCb: RealtimeNotificationCallback | null = null;
  private onUnreadCountCb: UnreadCountCallback | null = null;
  private onInitCb: InitCallback | null = null;
  private onBoardUpdatedCb: BoardUpdatedCallback | null = null;
  private reconnectTimer: any = null;
  private isDestroyed = false;

  constructor(userId: string) {
    this.userId = userId;
  }

  public connect(
    onNotification: RealtimeNotificationCallback,
    onUnreadCount: UnreadCountCallback,
    onInit?: InitCallback,
    onBoardUpdated?: BoardUpdatedCallback
  ) {
    this.onNotificationCb = onNotification;
    this.onUnreadCountCb = onUnreadCount;
    if (onInit) this.onInitCb = onInit;
    if (onBoardUpdated) this.onBoardUpdatedCb = onBoardUpdated;

    this.initWebSocket();
  }

  public updateUserId(newUserId: string) {
    if (this.userId === newUserId) return;
    this.userId = newUserId;
    this.disconnect();
    this.initWebSocket();
  }

  private initWebSocket() {
    if (this.isDestroyed || typeof window === 'undefined') return;

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/notifications?userId=${encodeURIComponent(this.userId)}`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        // Connected via WebSocket
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleIncomingMessage(data);
        } catch {
          // ignore
        }
      };

      this.ws.onerror = () => {
        // If WS has issues (e.g. proxy upgrade blocking), fall back to SSE
        this.fallbackToSSE();
      };

      this.ws.onclose = () => {
        if (!this.isDestroyed) {
          this.scheduleReconnect();
        }
      };
    } catch {
      this.fallbackToSSE();
    }
  }

  private fallbackToSSE() {
    if (this.sse || this.isDestroyed || typeof window === 'undefined') return;

    try {
      const sseUrl = `/api/notifications/stream?userId=${encodeURIComponent(this.userId)}`;
      this.sse = new EventSource(sseUrl);

      this.sse.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleIncomingMessage(data);
        } catch {
          // ignore
        }
      };

      this.sse.onerror = () => {
        if (this.sse) {
          this.sse.close();
          this.sse = null;
        }
        if (!this.isDestroyed) {
          this.scheduleReconnect();
        }
      };
    } catch {
      // ignore
    }
  }

  private handleIncomingMessage(data: any) {
    if (data.type === 'init') {
      if (typeof data.unreadCount === 'number' && this.onUnreadCountCb) {
        this.onUnreadCountCb(data.unreadCount);
      }
      if (Array.isArray(data.notifications) && this.onInitCb) {
        this.onInitCb(data.notifications, data.unreadCount || 0);
      }
    } else if (data.type === 'notification:new' && data.notification) {
      playNotificationChime();
      if (this.onNotificationCb) {
        this.onNotificationCb(data.notification);
      }
      if (typeof data.unreadCount === 'number' && this.onUnreadCountCb) {
        this.onUnreadCountCb(data.unreadCount);
      }
    } else if (data.type === 'unread_count' && typeof data.unreadCount === 'number') {
      if (this.onUnreadCountCb) {
        this.onUnreadCountCb(data.unreadCount);
      }
    } else if (data.type === 'board:updated' && data.boardId) {
      if (this.onBoardUpdatedCb) {
        this.onBoardUpdatedCb({
          boardId: data.boardId,
          event: data.event || 'updated',
          postId: data.postId
        });
      }
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (!this.isDestroyed) {
        this.initWebSocket();
      }
    }, 4000);
  }

  public disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    if (this.sse) {
      this.sse.close();
      this.sse = null;
    }
  }

  public destroy() {
    this.isDestroyed = true;
    this.disconnect();
  }
}
