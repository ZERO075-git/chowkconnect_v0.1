import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

export const recordAuditLog = async ({
  actor = null,
  actorRole = 'system',
  action,
  entityType,
  entityId,
  before = null,
  after = null,
  req = null,
  metadata = {},
}) => {
  try {
    await AuditLog.create({
      actor,
      actorRole,
      action,
      entityType,
      entityId: String(entityId),
      before,
      after,
      ipAddress: req?.ip || '',
      userAgent: req?.get?.('user-agent') || '',
      metadata,
    });
  } catch (err) {
    logger.warn({ err: err.message, action, entityType }, 'Failed to persist audit log');
  }
};
