import http from 'http';
import type { Request, Response } from 'express';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { AppNotification } from '../types/index.ts';
import { store } from './store.ts';

// Connected client storage by userId
const wsClients = new Map<string, Set<WebSocket>>();
const sseClients = new Map<string, Set<Response>>();

let wss: WebSocketServer | null = null;

export function initRealtimeServer(httpServer: http.Server, app: express.Express) {
  // 1. Initialize WebSocket Server attached to HTTP server
  wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws/notifications' || url.pathname === '/ws') {
        wss?.handleUpgrade(request, socket, head, (ws) => {
          wss?.emit('connection', ws, request);
        });
      } else {
        // Not a match for our WS path
        socket.destroy();
      }
    } catch (e) {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, request: http.IncomingMessage) => {
    try {
      const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
      const userId = url.searchParams.get('userId') || 'guest';

      // Register connection
      if (!wsClients.has(userId)) {
        wsClients.set(userId, new Set());
      }
      wsClients.get(userId)!.add(ws);

      // Send initial state
      const initialNotifs = store.getNotificationsForUser(userId);
      const unreadCount = store.getUnreadCountForUser(userId);

      safeSendWS(ws, {
        type: 'init',
        userId,
        unreadCount,
        notifications: initialNotifs,
        timestamp: new Date().toISOString()
      });

      // Heartbeat ping
      const pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        } else {
          clearInterval(pingInterval);
        }
      }, 30000);

      ws.on('message', (message: string) => {
        try {
          const data = JSON.parse(message.toString());
          if (data.type === 'ping') {
            safeSendWS(ws, { type: 'pong', timestamp: new Date().toISOString() });
          } else if (data.type === 'mark_read' && data.id) {
            store.markNotificationAsRead(data.id, userId);
            const nextUnread = store.getUnreadCountForUser(userId);
            safeSendWS(ws, { type: 'unread_count', unreadCount: nextUnread });
          } else if (data.type === 'mark_all_read') {
            store.markAllNotificationsAsRead(userId);
            safeSendWS(ws, { type: 'unread_count', unreadCount: 0 });
          }
        } catch {
          // ignore malformed client message
        }
      });

      ws.on('close', () => {
        clearInterval(pingInterval);
        const userSet = wsClients.get(userId);
        if (userSet) {
          userSet.delete(ws);
          if (userSet.size === 0) {
            wsClients.delete(userId);
          }
        }
      });

      ws.on('error', () => {
        clearInterval(pingInterval);
      });
    } catch (e) {
      console.warn('WebSocket connection error:', e);
    }
  });

  // 2. Dual-channel Server-Sent Events (SSE) Route
  // Guarantees push updates even in environments where WebSocket upgrade is blocked
  app.get('/api/notifications/stream', (req: Request, res: Response) => {
    const userId = (req.query.userId as string) || (req.headers['x-user-id'] as string) || 'guest';

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    res.write(`data: ${JSON.stringify({ type: 'connected', userId, timestamp: new Date().toISOString() })}\n\n`);

    if (!sseClients.has(userId)) {
      sseClients.set(userId, new Set());
    }
    sseClients.get(userId)!.add(res);

    // Send initial count
    const initialNotifs = store.getNotificationsForUser(userId);
    const unreadCount = store.getUnreadCountForUser(userId);
    res.write(`data: ${JSON.stringify({ type: 'init', unreadCount, notifications: initialNotifs })}\n\n`);

    // Keepalive comment ping every 25 seconds
    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const userSet = sseClients.get(userId);
      if (userSet) {
        userSet.delete(res);
        if (userSet.size === 0) {
          sseClients.delete(userId);
        }
      }
    });
  });

  console.log('⚡ Realtime Notification Engine initialized (WS & SSE dual-channel ready).');
}

function safeSendWS(ws: WebSocket, payload: any) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore
    }
  }
}

function safeSendSSE(res: Response, payload: any) {
  try {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  } catch {
    // ignore
  }
}

/**
 * Send a notification payload directly to an active user via both WS & SSE
 */
export function sendNotificationToUser(userId: string, notification: AppNotification) {
  const unreadCount = store.getUnreadCountForUser(userId);
  const payload = {
    type: 'notification:new',
    notification,
    unreadCount,
    timestamp: new Date().toISOString()
  };

  // Push to all active WebSockets of this user
  const wsSet = wsClients.get(userId);
  if (wsSet) {
    wsSet.forEach(ws => safeSendWS(ws, payload));
  }

  // Push to all active SSE streams of this user
  const sseSet = sseClients.get(userId);
  if (sseSet) {
    sseSet.forEach(res => safeSendSSE(res, payload));
  }

  // Also push to 'all' subscribers if any
  if (userId !== 'all') {
    const allWs = wsClients.get('all');
    if (allWs) allWs.forEach(ws => safeSendWS(ws, payload));
    const allSse = sseClients.get('all');
    if (allSse) allSse.forEach(res => safeSendSSE(res, payload));
  }
}

/**
 * Broadcast a single notification
 */
export function broadcastNotification(notification: AppNotification) {
  sendNotificationToUser(notification.recipientId, notification);
}

/**
 * Broadcast multiple notifications (e.g. sent to all participants of a board)
 */
export function broadcastNotifications(notifications: AppNotification[]) {
  notifications.forEach(n => {
    broadcastNotification(n);
  });
}

/**
 * Push an unread count update to user
 */
export function updateUnreadCountForUser(userId: string) {
  const unreadCount = store.getUnreadCountForUser(userId);
  const payload = {
    type: 'unread_count',
    unreadCount,
    timestamp: new Date().toISOString()
  };

  const wsSet = wsClients.get(userId);
  if (wsSet) wsSet.forEach(ws => safeSendWS(ws, payload));

  const sseSet = sseClients.get(userId);
  if (sseSet) sseSet.forEach(res => safeSendSSE(res, payload));
}

/**
 * Broadcast real-time board/post update to all active clients
 */
export function broadcastBoardEvent(boardId: string, event: 'post_created' | 'post_updated' | 'post_deleted' | 'board_updated', postId?: string) {
  const payload = {
    type: 'board:updated',
    boardId,
    event,
    postId,
    timestamp: new Date().toISOString()
  };

  wsClients.forEach((wsSet) => {
    wsSet.forEach((ws) => safeSendWS(ws, payload));
  });

  sseClients.forEach((sseSet) => {
    sseSet.forEach((res) => safeSendSSE(res, payload));
  });
}
