import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import {
  AuditLog,
  Booking,
  Dispute,
  HirerProfile,
  Job,
  LedgerEntry,
  Notification,
  OtpSession,
  Rating,
  RefreshToken,
  User,
  WorkerProfile,
} from '../models/index.js';
import { ACCEPTANCE_MODE, BOOKING_STATUS, JOB_STATUS, ROLES } from '../constants/enums.js';

describe('ChowkConnect Mongoose Models (Phase 1)', () => {
  it('registers all 12 core Mongoose models', () => {
    const models = [
      User,
      WorkerProfile,
      HirerProfile,
      Job,
      Booking,
      Rating,
      Dispute,
      LedgerEntry,
      Notification,
      RefreshToken,
      OtpSession,
      AuditLog,
    ];
    expect(models).toHaveLength(12);
    models.forEach((Model) => {
      expect(Model.modelName).toBeTypeOf('string');
    });
  });

  it('validates Indian E.164 phone numbers and rejects invalid numbers on User', async () => {
    const validUser = new User({ phone: '+919876543210', name: 'Ramesh Kumar', role: ROLES.WORKER });
    await expect(validUser.validate()).resolves.toBeUndefined();

    const invalidUser = new User({ phone: '12345', role: ROLES.WORKER });
    await expect(invalidUser.validate()).rejects.toThrow(/Phone must be a valid Indian E\.164/);
  });

  it('validates WorkerProfile GeoJSON coordinates, skills, and dailyRate', async () => {
    const validWorker = new WorkerProfile({
      user: new mongoose.Types.ObjectId(),
      displayName: 'Suresh Mistri',
      skills: ['mason', 'tiler'],
      dailyRate: 850,
      workingRadiusKm: 10,
      location: { type: 'Point', coordinates: [77.209, 28.6139] },
      locality: { area: 'Karol Bagh', city: 'New Delhi', pincode: '110005' },
    });
    await expect(validWorker.validate()).resolves.toBeUndefined();

    const badGeoWorker = new WorkerProfile({
      user: new mongoose.Types.ObjectId(),
      displayName: 'Invalid Geo',
      skills: ['painter'],
      dailyRate: 600,
      location: { type: 'Point', coordinates: [220, 28.6] },
    });
    await expect(badGeoWorker.validate()).rejects.toThrow(/coordinates/);

    const noSkillWorker = new WorkerProfile({
      user: new mongoose.Types.ObjectId(),
      displayName: 'No Skill',
      skills: [],
      dailyRate: 600,
      location: { type: 'Point', coordinates: [77.2, 28.6] },
    });
    await expect(noSkillWorker.validate()).rejects.toThrow(/At least one skill/);
  });

  it('validates Job, Booking, Rating, Dispute, and LedgerEntry schemas', async () => {
    const hirerId = new mongoose.Types.ObjectId();
    const workerId = new mongoose.Types.ObjectId();

    const job = new Job({
      hirer: hirerId,
      title: '2-Day House Painting',
      skill: 'painter',
      workersNeeded: 2,
      wagePerDay: 900,
      workDate: new Date(Date.now() + 86400000),
      durationDays: 2,
      location: { type: 'Point', coordinates: [72.8777, 19.076] },
      acceptanceMode: ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
      status: JOB_STATUS.OPEN,
      expiresAt: new Date(Date.now() + 43200000),
    });
    await expect(job.validate()).resolves.toBeUndefined();

    const booking = new Booking({
      job: job._id,
      hirer: hirerId,
      worker: workerId,
      agreedWage: 900,
      durationDays: 2,
      totalAmount: 1800,
      workDate: job.workDate,
      location: job.location,
      status: BOOKING_STATUS.CONFIRMED,
    });
    await expect(booking.validate()).resolves.toBeUndefined();

    const rating = new Rating({
      booking: booking._id,
      job: job._id,
      rater: hirerId,
      raterRole: ROLES.HIRER,
      ratee: workerId,
      rateeRole: ROLES.WORKER,
      score: 5,
      comment: 'Punctual and clean work',
    });
    await expect(rating.validate()).resolves.toBeUndefined();

    const dispute = new Dispute({
      booking: booking._id,
      reporter: workerId,
      reporterRole: ROLES.WORKER,
      againstUser: hirerId,
      type: 'WAGE_ISSUE',
      title: 'Pending wage clarification',
      description: 'Payment link not received yet',
    });
    await expect(dispute.validate()).resolves.toBeUndefined();

    const ledger = new LedgerEntry({
      worker: workerId,
      hirer: hirerId,
      booking: booking._id,
      type: 'WAGE_CREDIT',
      direction: 'CREDIT',
      amountInr: 1800,
      balanceAfterInr: 1800,
    });
    await expect(ledger.validate()).resolves.toBeUndefined();
  });

  it('defines geospatial 2dsphere, unique, and TTL indexes', () => {
    const workerIndexes = WorkerProfile.schema.indexes();
    expect(workerIndexes.some(([fields]) => fields.location === '2dsphere')).toBe(true);
    expect(workerIndexes.some(([fields, opts]) => fields.user === 1 && opts.unique)).toBe(true);

    const jobIndexes = Job.schema.indexes();
    expect(jobIndexes.some(([fields]) => fields.location === '2dsphere')).toBe(true);

    const otpIndexes = OtpSession.schema.indexes();
    expect(otpIndexes.some(([fields, opts]) => fields.expiresAt === 1 && opts.expireAfterSeconds === 0)).toBe(true);

    const refreshIndexes = RefreshToken.schema.indexes();
    expect(
      refreshIndexes.some(([fields, opts]) => fields.expiresAt === 1 && opts.expireAfterSeconds === 0)
    ).toBe(true);
  });
});
