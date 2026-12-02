import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  BOOKING_STATUS,
  DISPUTE_STATUS,
  JOB_STATUS,
  LEDGER_ENTRY_TYPE,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/enums.js';
import {
  AuditLog,
  Booking,
  HirerProfile,
  Job,
  LedgerEntry,
  Notification,
  Rating,
  User,
  WorkerProfile,
} from '../models/index.js';

let mongoServer;
const app = createApp();

const registerAndVerifyViaOtp = async ({ phone, role, name }) => {
  const otpReq = await request(app).post('/api/v1/auth/request-otp').send({ phone });
  const verify = await request(app).post('/api/v1/auth/verify-otp').send({
    phone,
    otp: otpReq.body.data.devOtp,
    role,
    name,
  });
  return {
    user: verify.body.data.user,
    token: verify.body.data.accessToken,
    refreshToken: verify.body.data.refreshToken,
  };
};

describe('Phase 5 Integration: Ratings, Trust Score, SOS, Disputes & Admin Panel', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await Promise.all([Rating.syncIndexes(), LedgerEntry.syncIndexes()]);
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  it('enforces two-way ratings on PAID bookings, recalculates trustScore, and supports admin moderation', async () => {
    const hirer = await registerAndVerifyViaOtp({
      phone: '9866661111',
      role: ROLES.HIRER,
      name: 'Suresh Contractor',
    });
    const worker = await registerAndVerifyViaOtp({
      phone: '9866662222',
      role: ROLES.WORKER,
      name: 'Deepak Carpenter',
    });

    await WorkerProfile.create({
      user: worker.user.id,
      displayName: 'Deepak Carpenter',
      skills: ['carpenter'],
      dailyRate: 800,
      location: { type: 'Point', coordinates: [77.21, 28.61] },
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      trustScore: 65,
      completedJobsCount: 1,
    });
    await HirerProfile.create({
      user: hirer.user.id,
      displayName: 'Suresh Contractor',
      hirerType: 'CONTRACTOR',
      trustScore: 60,
      totalBookingsCompleted: 1,
    });

    const job = await Job.create({
      hirer: hirer.user.id,
      title: 'Door Frame Repair',
      skill: 'carpenter',
      workersNeeded: 1,
      workersFilled: 1,
      wagePerDay: 800,
      workDate: new Date(),
      durationDays: 1,
      location: { type: 'Point', coordinates: [77.21, 28.61] },
      status: JOB_STATUS.COMPLETED,
      expiresAt: new Date(Date.now() + 86400000),
    });

    const unpaidBooking = await Booking.create({
      job: job._id,
      hirer: hirer.user.id,
      worker: worker.user.id,
      agreedWage: 800,
      durationDays: 1,
      totalAmount: 800,
      workDate: new Date(),
      location: job.location,
      status: BOOKING_STATUS.ENDED,
    });

    // Cannot rate unpaid booking
    const unpaidRate = await request(app)
      .post('/api/v1/ratings')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({ bookingId: unpaidBooking._id.toString(), score: 5 });
    expect(unpaidRate.statusCode).toBe(409);
    expect(unpaidRate.body.code).toBe('BOOKING_NOT_PAID');

    // Mark booking PAID
    unpaidBooking.status = BOOKING_STATUS.PAID;
    unpaidBooking.paidAt = new Date();
    await unpaidBooking.save();

    await LedgerEntry.create({
      worker: worker.user.id,
      hirer: hirer.user.id,
      booking: unpaidBooking._id,
      type: LEDGER_ENTRY_TYPE.WAGE_CREDIT,
      direction: 'CREDIT',
      amountInr: 800,
      balanceAfterInr: 800,
    });

    // Hirer rates Worker (5 stars)
    const rateWorker = await request(app)
      .post('/api/v1/ratings')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({
        bookingId: unpaidBooking._id.toString(),
        score: 5,
        tags: ['Punctual', 'Skilled'],
        comment: 'Great carpentry work',
      });
    expect(rateWorker.statusCode).toBe(201);
    expect(rateWorker.body.data.updatedAverageRating).toBe(5);
    // 45 base + 20 verified + 2.5 (1/10 * 25) + 1 completed = 68.5 -> 69
    expect(rateWorker.body.data.updatedTrustScore).toBe(69);

    // Duplicate rating rejected
    const dupRate = await request(app)
      .post('/api/v1/ratings')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({ bookingId: unpaidBooking._id.toString(), score: 4 });
    expect(dupRate.statusCode).toBe(409);
    expect(dupRate.body.code).toBe('ALREADY_RATED');

    // Worker rates Hirer (4 stars)
    const rateHirer = await request(app)
      .post('/api/v1/ratings')
      .set('Authorization', `Bearer ${worker.token}`)
      .send({
        bookingId: unpaidBooking._id.toString(),
        score: 4,
        comment: 'Paid promptly',
      });
    expect(rateHirer.statusCode).toBe(201);
    expect(rateHirer.body.data.updatedAverageRating).toBe(4);

    // Admin hides abusive rating -> recalculates trust score
    await User.create({
      phone: '+919999000001',
      name: 'Admin One',
      role: ROLES.ADMIN,
      phoneVerifiedAt: new Date(),
    });
    const admin = await registerAndVerifyViaOtp({ phone: '9999000001', role: ROLES.WORKER });

    const ratingId = rateWorker.body.data.rating._id;
    const modRes = await request(app)
      .patch(`/api/v1/admin/ratings/${ratingId}/moderate`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isHidden: true, moderationReason: 'Moderated in test' });

    expect(modRes.statusCode).toBe(200);
    const wpAfterMod = await WorkerProfile.findOne({ user: worker.user.id });
    expect(wpAfterMod.totalRatings).toBe(0);
    expect(wpAfterMod.trustScore).toBe(66); // 45 + 20 verified + 1 completed
  });

  it('handles SOS alerts, dispute resolution, user blocking, analytics & audit logs', async () => {
    await User.create({
      phone: '+919999000002',
      name: 'Safety Admin',
      role: ROLES.ADMIN,
      phoneVerifiedAt: new Date(),
    });
    const admin = await registerAndVerifyViaOtp({ phone: '9999000002' });
    const worker = await registerAndVerifyViaOtp({
      phone: '9877771111',
      role: ROLES.WORKER,
      name: 'Ravi Helper',
    });
    const hirer = await registerAndVerifyViaOtp({
      phone: '9877772222',
      role: ROLES.HIRER,
      name: 'Kiran Firm',
    });

    const job = await Job.create({
      hirer: hirer.user.id,
      title: 'Site Cleanup',
      skill: 'helper',
      workersNeeded: 1,
      workersFilled: 1,
      wagePerDay: 600,
      workDate: new Date(),
      durationDays: 1,
      location: { type: 'Point', coordinates: [77.21, 28.61] },
      status: JOB_STATUS.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 86400000),
    });

    const booking = await Booking.create({
      job: job._id,
      hirer: hirer.user.id,
      worker: worker.user.id,
      agreedWage: 600,
      durationDays: 1,
      totalAmount: 600,
      workDate: new Date(),
      location: job.location,
      status: BOOKING_STATUS.ENDED,
    });

    // Worker triggers SOS alert
    const sosRes = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${worker.token}`)
      .send({
        bookingId: booking._id.toString(),
        description: 'Unsafe site conditions',
        location: { type: 'Point', coordinates: [77.21, 28.61] },
      });
    expect(sosRes.statusCode).toBe(201);
    expect(sosRes.body.data.sos.isSos).toBe(true);
    expect(sosRes.body.data.sos.priority).toBe('CRITICAL');

    const adminSosNotifs = await Notification.countDocuments({
      recipient: admin.user.id,
      type: 'SOS_ALERT',
    });
    expect(adminSosNotifs).toBe(1);

    // Worker raises booking dispute -> booking becomes DISPUTED
    const disputeRes = await request(app)
      .post('/api/v1/disputes')
      .set('Authorization', `Bearer ${worker.token}`)
      .send({
        bookingId: booking._id.toString(),
        type: 'WAGE_ISSUE',
        priority: 'HIGH',
        title: 'Wage not released',
        description: 'Hirer delayed UPI settlement after End OTP',
      });
    expect(disputeRes.statusCode).toBe(201);

    const disputedBooking = await Booking.findById(booking._id);
    expect(disputedBooking.status).toBe(BOOKING_STATUS.DISPUTED);

    // Non-admin blocked from admin routes
    const workerAdminAttempt = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(workerAdminAttempt.statusCode).toBe(403);

    // Admin resolves dispute
    const resolveRes = await request(app)
      .patch(`/api/v1/admin/disputes/${disputeRes.body.data.dispute._id}/resolve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        status: DISPUTE_STATUS.RESOLVED,
        resolutionNote: 'Verified attendance and instructed payout',
        bookingResolutionStatus: BOOKING_STATUS.PAID,
      });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.body.data.dispute.status).toBe(DISPUTE_STATUS.RESOLVED);

    // Admin blocks hirer -> revokes tokens and blocks API calls
    const blockRes = await request(app)
      .patch(`/api/v1/admin/users/${hirer.user.id}/block`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isBlocked: true, blockedReason: 'Repeated payment delays' });
    expect(blockRes.statusCode).toBe(200);

    const blockedCall = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(blockedCall.statusCode).toBe(403);
    expect(blockedCall.body.code).toBe('ACCOUNT_BLOCKED');

    // Admin analytics, system health, and audit logs
    const [analyticsRes, healthRes, auditsRes] = await Promise.all([
      request(app).get('/api/v1/admin/analytics').set('Authorization', `Bearer ${admin.token}`),
      request(app).get('/api/v1/admin/system-health').set('Authorization', `Bearer ${admin.token}`),
      request(app).get('/api/v1/admin/audit-logs').set('Authorization', `Bearer ${admin.token}`),
    ]);

    expect(analyticsRes.statusCode).toBe(200);
    expect(analyticsRes.body.data.overview.totalUsers).toBe(3);
    expect(analyticsRes.body.data.overview.openSosAlerts).toBe(1);
    expect(healthRes.statusCode).toBe(200);
    expect(auditsRes.statusCode).toBe(200);
    expect(auditsRes.body.data.logs.length).toBeGreaterThanOrEqual(3);
    expect(await AuditLog.countDocuments({ action: 'SOS_TRIGGERED' })).toBe(1);
  });
});
