import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_DEV_DB_PATH = path.resolve(__dirname, '../../storage/local-db');

let isConnected = false;
let memoryServer = null;

export const connectDatabase = async () => {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    isConnected = true;
    logger.info('MongoDB connected');
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    logger.error({ err: err.message }, 'MongoDB connection error');
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    logger.warn('MongoDB disconnected');
  });

  const connectOptions = {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: env.isDevelopment ? 2000 : 5000,
    socketTimeoutMS: 45000,
    autoIndex: !env.isProduction,
  };

  try {
    await mongoose.connect(env.MONGO_URI, connectOptions);
    return mongoose.connection;
  } catch (err) {
    if (!env.isDevelopment) {
      throw err;
    }

    logger.warn(
      { err: err.message },
      'External MongoDB not reachable in development; starting embedded local MongoDB'
    );

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    await fs.mkdir(LOCAL_DEV_DB_PATH, { recursive: true });

    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbPath: LOCAL_DEV_DB_PATH,
          storageEngine: 'wiredTiger',
        },
      });
    } catch {
      // Fallback to ephemeral in-memory if persistent lock is held during hot reload
      memoryServer = await MongoMemoryServer.create();
    }

    const uri = memoryServer.getUri('chowkconnect');
    await mongoose.connect(uri, connectOptions);
    logger.info({ uri }, 'Embedded local MongoDB ready for development');
    return mongoose.connection;
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('MongoDB connection closed');
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
    logger.info('Embedded local MongoDB stopped');
  }
};

export const getDatabaseHealth = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    ok: readyState === 1,
    state: states[readyState] || 'unknown',
    mode: memoryServer ? 'embedded-dev' : 'external',
  };
};
