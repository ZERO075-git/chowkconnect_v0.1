import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { env } from '../config/env.js';
import { getRedisPubSubClients } from '../config/redis.js';
import { User } from '../models/User.js';
import { logger } from '../utils/logger.js';

let ioInstance = null;

export const getUserRoom = (userId) => `user:${String(userId)}`;
export const getRoleRoom = (role) => `role:${String(role)}`;

export const initSocketServer = async (httpServer, { enableRedisAdapter = true } = {}) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  if (enableRedisAdapter) {
    try {
      const { pubClient, subClient } = await getRedisPubSubClients();
      ioInstance.adapter(createAdapter(pubClient, subClient));
      logger.info('Socket.io Redis adapter attached');
    } catch (err) {
      logger.warn(
        { err: err.message },
        'Socket.io Redis adapter unavailable; falling back to in-memory adapter'
      );
    }
  }

  // Authenticated Socket.io handshake middleware
  ioInstance.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      const token = socket.handshake.auth?.token || bearerToken;

      if (!token) {
        return next(new Error('UNAUTHORIZED: Missing socket access token'));
      }

      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
      if (decoded.type !== 'access' || !decoded.sub) {
        return next(new Error('UNAUTHORIZED: Invalid token type'));
      }

      const user = await User.findById(decoded.sub).select('_id role phone isActive isBlocked');
      if (!user || !user.isActive || user.isBlocked) {
        return next(new Error('FORBIDDEN: Account inactive or blocked'));
      }

      socket.user = {
        id: user._id.toString(),
        role: user.role,
        phone: user.phone,
      };
      return next();
    } catch (err) {
      return next(new Error(`UNAUTHORIZED: ${err.message}`));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { id: userId, role } = socket.user;
    socket.join(getUserRoom(userId));
    socket.join(getRoleRoom(role));

    logger.debug({ socketId: socket.id, userId, role }, 'Authenticated socket connected');

    socket.emit('socket:ready', {
      userId,
      role,
      connectedAt: new Date().toISOString(),
    });

    // Permission-validated ping / acknowledgement
    socket.on('notification:ack', (payload, cb) => {
      if (typeof cb === 'function') {
        cb({ received: true, id: payload?.id || null });
      }
    });

    socket.on('disconnect', (reason) => {
      logger.debug({ socketId: socket.id, userId, reason }, 'Socket client disconnected');
    });
  });

  return ioInstance;
};

export const getSocketServer = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return false;
  ioInstance.to(getUserRoom(userId)).emit(event, payload);
  return true;
};

export const emitToRole = (role, event, payload) => {
  if (!ioInstance || !role) return false;
  ioInstance.to(getRoleRoom(role)).emit(event, payload);
  return true;
};

export const closeSocketServer = async () => {
  if (ioInstance) {
    await new Promise((resolve) => ioInstance.close(() => resolve()));
    ioInstance = null;
    logger.info('Socket.io server closed');
  }
};
