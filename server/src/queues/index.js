import { Queue } from 'bullmq';
import { getRedisClient, getRedisHealth } from '../config/redis.js';
import { logger } from '../utils/logger.js';

export const QUEUE_NAMES = Object.freeze({
  JOB_EXPIRY: 'job-expiry',
  NOTIFICATIONS: 'notifications',
  REMINDERS: 'reminders',
});

const queues = new Map();

export const isQueueBackendReady = async () => {
  const health = await getRedisHealth();
  return health.ok;
};

export const getQueue = (name) => {
  if (!queues.has(name)) {
    const connection = getRedisClient();
    const queue = new Queue(name, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });
    queues.set(name, queue);
  }
  return queues.get(name);
};

export const scheduleJobExpiryTask = async ({ jobId, expiresAt }) => {
  try {
    if (!(await isQueueBackendReady())) return false;
    const delayMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
    const queue = getQueue(QUEUE_NAMES.JOB_EXPIRY);
    await queue.add(
      'expire-job',
      { jobId: String(jobId) },
      {
        jobId: `expire-${String(jobId)}`,
        delay: delayMs,
      }
    );
    return true;
  } catch (err) {
    logger.warn({ err: err.message, jobId }, 'Failed to enqueue job expiry task');
    return false;
  }
};

export const enqueueNotificationDelivery = async ({ notificationId, sendSmsFallback = false }) => {
  try {
    if (!(await isQueueBackendReady())) return false;
    const queue = getQueue(QUEUE_NAMES.NOTIFICATIONS);
    await queue.add(
      'deliver-notification',
      { notificationId: String(notificationId), sendSmsFallback },
      { jobId: `notif-${String(notificationId)}` }
    );
    return true;
  } catch (err) {
    logger.warn({ err: err.message, notificationId }, 'Failed to enqueue notification job');
    return false;
  }
};

export const closeQueues = async () => {
  const entries = Array.from(queues.values());
  await Promise.allSettled(entries.map((q) => q.close()));
  queues.clear();
  logger.info('BullMQ queues closed');
};
