import { Worker } from 'bullmq';
import { getRedisClient } from '../config/redis.js';
import { JOB_STATUS, NOTIFICATION_CHANNEL, NOTIFICATION_TYPE } from '../constants/enums.js';
import { Job } from '../models/Job.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { smsAdapter } from '../config/integrations.js';
import { emitToUser } from '../sockets/index.js';
import { logger } from '../utils/logger.js';
import { QUEUE_NAMES, getQueue } from './index.js';

const activeWorkers = [];

export const expireSingleJob = async (jobId) => {
  const now = new Date();
  const job = await Job.findOneAndUpdate(
    {
      _id: jobId,
      status: JOB_STATUS.OPEN,
      expiresAt: { $lte: now },
    },
    { $set: { status: JOB_STATUS.EXPIRED } },
    { new: true }
  );

  if (!job) return null;

  const notif = await Notification.findOneAndUpdate(
    { dedupeKey: `job-expired:${job._id}` },
    {
      $setOnInsert: {
        recipient: job.hirer,
        type: NOTIFICATION_TYPE.REMINDER,
        channel: NOTIFICATION_CHANNEL.SOCKET,
        title: 'Job Posting Expired',
        body: `Your job "${job.title}" expired without being filled.`,
        titleHi: 'काम की पोस्ट समाप्त हुई',
        bodyHi: `आपका काम "${job.title}" बिना भरे समाप्त हो गया।`,
        data: { jobId: job._id.toString() },
        deliveryStatus: 'SENT',
        dedupeKey: `job-expired:${job._id}`,
      },
    },
    { upsert: true, new: true }
  );

  emitToUser(job.hirer, 'job:expired', {
    eventId: `job-expired:${job._id}`,
    jobId: job._id.toString(),
    notification: notif,
  });

  return job;
};

export const sweepExpiredJobs = async () => {
  const now = new Date();
  const candidates = await Job.find({
    status: JOB_STATUS.OPEN,
    expiresAt: { $lte: now },
  })
    .select('_id')
    .limit(200)
    .lean();

  let expiredCount = 0;
  for (const item of candidates) {
    const res = await expireSingleJob(item._id);
    if (res) expiredCount += 1;
  }
  return expiredCount;
};

export const processNotificationDelivery = async ({ notificationId, sendSmsFallback = false }) => {
  const notif = await Notification.findById(notificationId);
  if (!notif) return null;

  notif.attempts += 1;

  emitToUser(notif.recipient, 'notification:new', {
    eventId: notif.dedupeKey || notif._id.toString(),
    notification: notif.toObject(),
  });

  if (sendSmsFallback) {
    const user = await User.findById(notif.recipient).select('phone').lean();
    if (user?.phone) {
      await smsAdapter.sendOtp({
        phone: user.phone,
        otp: 'ALERT',
        purpose: notif.type,
      });
    }
  }

  notif.deliveryStatus = 'SENT';
  await notif.save();
  return notif;
};

export const startQueueWorkers = async () => {
  const connection = getRedisClient();

  const expiryWorker = new Worker(
    QUEUE_NAMES.JOB_EXPIRY,
    async (job) => {
      if (job.name === 'sweep-expired-jobs') {
        return { expiredCount: await sweepExpiredJobs() };
      }
      const expired = await expireSingleJob(job.data.jobId);
      return { expired: Boolean(expired) };
    },
    { connection, concurrency: 5 }
  );

  const notificationWorker = new Worker(
    QUEUE_NAMES.NOTIFICATIONS,
    async (job) => {
      const res = await processNotificationDelivery(job.data);
      return { delivered: Boolean(res) };
    },
    { connection, concurrency: 10 }
  );

  [expiryWorker, notificationWorker].forEach((worker) => {
    worker.on('failed', (job, err) => {
      logger.error({ queue: worker.name, jobId: job?.id, err: err.message }, 'BullMQ job failed');
    });
    activeWorkers.push(worker);
  });

  // Schedule repeatable sweep every 5 minutes as a safety net for job expiration
  const expiryQueue = getQueue(QUEUE_NAMES.JOB_EXPIRY);
  await expiryQueue.add(
    'sweep-expired-jobs',
    {},
    {
      jobId: 'repeat:sweep-expired-jobs',
      repeat: { every: 5 * 60 * 1000 },
    }
  );

  logger.info('BullMQ workers started (job-expiry, notifications)');
  return activeWorkers;
};

export const stopQueueWorkers = async () => {
  await Promise.allSettled(activeWorkers.map((w) => w.close()));
  activeWorkers.length = 0;
  logger.info('BullMQ workers stopped');
};
