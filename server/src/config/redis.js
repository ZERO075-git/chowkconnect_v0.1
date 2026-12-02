import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let redisClient = null;
let redisPubClient = null;
let redisSubClient = null;

const createRedisClient = (label) => {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy: (times) => {
      if (times > 10) {
        logger.error({ label, times }, 'Redis max retry attempts reached');
        return null;
      }
      return Math.min(times * 200, 3000);
    },
  });

  client.on('connect', () => logger.info({ label }, 'Redis connected'));
  client.on('error', (err) => logger.warn({ label, err: err.message }, 'Redis error'));
  client.on('close', () => logger.warn({ label }, 'Redis connection closed'));

  return client;
};

export const getRedisClient = () => {
  if (!redisClient) {
    redisClient = createRedisClient('primary');
  }
  return redisClient;
};

export const connectRedis = async () => {
  const client = getRedisClient();
  if (client.status === 'wait') {
    await client.connect();
  }
  return client;
};

export const getRedisPubSubClients = async () => {
  if (!redisPubClient) {
    redisPubClient = createRedisClient('socket-pub');
    await redisPubClient.connect();
  }
  if (!redisSubClient) {
    redisSubClient = redisPubClient.duplicate();
    await redisSubClient.connect();
  }
  return { pubClient: redisPubClient, subClient: redisSubClient };
};

export const disconnectRedis = async () => {
  const clients = [redisClient, redisPubClient, redisSubClient].filter(Boolean);
  await Promise.allSettled(
    clients.map((c) => (c.status !== 'end' ? c.quit() : Promise.resolve()))
  );
  redisClient = null;
  redisPubClient = null;
  redisSubClient = null;
};

export const getRedisHealth = async () => {
  try {
    const client = getRedisClient();
    if (client.status !== 'ready') {
      return { ok: false, state: client.status };
    }
    const pong = await client.ping();
    return { ok: pong === 'PONG', state: client.status };
  } catch (err) {
    return { ok: false, state: 'error', error: err.message };
  }
};
