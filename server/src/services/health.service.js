import { getDatabaseHealth } from '../config/db.js';
import { getRedisHealth } from '../config/redis.js';
import { paymentAdapter, smsAdapter, storageAdapter } from '../config/integrations.js';
import { env } from '../config/env.js';

export const getLivenessStatus = () => {
  return {
    status: 'ok',
    service: 'chowkconnect-api',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
};

export const getReadinessStatus = async () => {
  const db = getDatabaseHealth();
  const redis = await getRedisHealth();

  const ready = db.ok && redis.ok;

  return {
    status: ready ? 'ready' : 'degraded',
    ready,
    timestamp: new Date().toISOString(),
    dependencies: {
      mongodb: db,
      redis,
      integrations: {
        sms: smsAdapter.getStatus(),
        storage: storageAdapter.getStatus(),
        payments: paymentAdapter.getStatus(),
      },
    },
  };
};
