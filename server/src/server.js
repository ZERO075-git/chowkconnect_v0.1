import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { connectRedis, disconnectRedis } from './config/redis.js';
import { closeSocketServer, initSocketServer } from './sockets/index.js';
import { closeQueues } from './queues/index.js';
import { startQueueWorkers, stopQueueWorkers } from './queues/workers.js';
import { logger } from './utils/logger.js';

const startServer = async () => {
  const app = createApp();
  const httpServer = http.createServer(app);

  try {
    await connectDatabase();
  } catch (err) {
    logger.error({ err: err.message }, 'Initial MongoDB connection failed; starting in degraded mode');
  }

  let redisReady = false;
  try {
    await connectRedis();
    redisReady = true;
  } catch (err) {
    logger.warn({ err: err.message }, 'Initial Redis connection failed; starting without Redis');
  }

  await initSocketServer(httpServer, { enableRedisAdapter: redisReady });

  if (redisReady) {
    await startQueueWorkers();
  }

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'ChowkConnect server listening');
  });

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');

    const forceTimer = setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
    forceTimer.unref();

    try {
      await new Promise((resolve) => httpServer.close(() => resolve()));
      await closeSocketServer();
      await stopQueueWorkers();
      await closeQueues();
      await disconnectRedis();
      await disconnectDatabase();
      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGUSR2', async () => {
    await closeSocketServer();
    await stopQueueWorkers();
    await closeQueues();
    await disconnectRedis();
    await disconnectDatabase();
    process.kill(process.pid, 'SIGUSR2');
  });
};

startServer();
