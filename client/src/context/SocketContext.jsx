import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { getAccessToken, notificationsApi } from '../services/api';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

export const SocketProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const userId = user?._id || user?.id || null;
  const toast = useToast();
  const toastRef = useRef(toast);
  const socketRef = useRef(null);
  const seenEventsRef = useRef(new Set());

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastEvent, setLastEvent] = useState(null);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationsApi.list({ page: 1, limit: 1 });
      const nextCount = res.data.unreadCount || 0;
      setUnreadCount((prev) => (prev === nextCount ? prev : nextCount));
    } catch {
      // Ignore transient network failures
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      setUnreadCount(0);
      return undefined;
    }

    refreshUnreadCount();

    const token = getAccessToken();
    if (!token) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    const handleIncoming = (eventName) => (payload) => {
      const eventId = payload?.eventId;
      if (eventId) {
        if (seenEventsRef.current.has(eventId)) return;
        seenEventsRef.current.add(eventId);
        if (seenEventsRef.current.size > 200) {
          const first = seenEventsRef.current.values().next().value;
          seenEventsRef.current.delete(first);
        }
      }

      setLastEvent({ name: eventName, payload, receivedAt: Date.now() });
      setUnreadCount((prev) => prev + 1);

      if (payload?.notification?.title) {
        toastRef.current?.info(payload.notification.title);
      }

      if (payload?.notification?._id) {
        socket.emit('notification:ack', { id: payload.notification._id });
      }
    };

    socket.on('job:alert', handleIncoming('job:alert'));
    socket.on('job:application', handleIncoming('job:application'));
    socket.on('booking:confirmed', handleIncoming('booking:confirmed'));
    socket.on('booking:started', handleIncoming('booking:started'));
    socket.on('booking:ended', handleIncoming('booking:ended'));
    socket.on('booking:cancelled', handleIncoming('booking:cancelled'));
    socket.on('payment:link', handleIncoming('payment:link'));
    socket.on('payment:confirmed', handleIncoming('payment:confirmed'));
    socket.on('sos:alert', handleIncoming('sos:alert'));
    socket.on('dispute:update', handleIncoming('dispute:update'));
    socket.on('dispute:new', handleIncoming('dispute:new'));
    socket.on('chat:message', handleIncoming('chat:message'));
    socket.on('job:expired', handleIncoming('job:expired'));

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, userId, refreshUnreadCount]);

  return (
    <SocketContext.Provider
      value={{
        connected,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        lastEvent,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
};
