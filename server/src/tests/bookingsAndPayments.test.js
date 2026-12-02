import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import {
  ACCEPTANCE_MODE,
  BOOKING_STATUS,
  JOB_STATUS,
  PAYMENT_STATUS,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/enums.js';
import { Booking, Job, LedgerEntry, WorkerProfile } from '../models/index.js';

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
  };
};

const signWebhookBody = (payloadObj) => {
  const raw = JSON.stringify(payloadObj);
  const sig = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
  return { raw, sig };
};

describe('Phase 4 Integration: Bookings, Attendance OTPs, Razorpay Webhook & Wage Ledger', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await Promise.all([WorkerProfile.syncIndexes(), Job.syncIndexes(), LedgerEntry.syncIndexes()]);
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

  const setupConfirmedBooking = async () => {
    const hirer = await registerAndVerifyViaOtp({
      phone: '9855551111',
      role: ROLES.HIRER,
      name: 'Meena Patel',
    });
    const worker = await registerAndVerifyViaOtp({
      phone: '9855552222',
      role: ROLES.WORKER,
      name: 'Mahesh Electrician',
    });

    await WorkerProfile.create({
      user: worker.user.id,
      displayName: 'Mahesh Electrician',
      skills: ['electrician'],
      dailyRate: 900,
      location: { type: 'Point', coordinates: [77.21, 28.61] },
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      trustScore: 65,
    });

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({
        title: 'Main Board Wiring',
        skill: 'electrician',
        workersNeeded: 1,
        wagePerDay: 950,
        workDate: new Date(Date.now() + 86400000).toISOString(),
        durationDays: 2,
        location: { type: 'Point', coordinates: [77.211, 28.611] },
        searchRadiusKm: 10,
        acceptanceMode: ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
      });

    const acceptRes = await request(app)
      .post(`/api/v1/jobs/${jobRes.body.data.job._id}/accept`)
      .set('Authorization', `Bearer ${worker.token}`);

    return {
      hirer,
      worker,
      jobId: jobRes.body.data.job._id,
      bookingId: acceptRes.body.data.booking._id,
    };
  };

  it('enforces Start OTP, attempt limits, End OTP, signed Razorpay webhook & idempotent wage ledger', async () => {
    const { hirer, worker, jobId, bookingId } = await setupConfirmedBooking();

    // Cannot verify End OTP before Start OTP
    const prematureEnd = await request(app)
      .post(`/api/v1/bookings/${bookingId}/verify-end-otp`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ otp: '123456' });
    expect(prematureEnd.statusCode).toBe(409);
    expect(prematureEnd.body.code).toBe('INVALID_STATE_TRANSITION');

    // Hirer generates Start OTP
    const startGen = await request(app)
      .post(`/api/v1/bookings/${bookingId}/start-otp`)
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(startGen.statusCode).toBe(200);
    const firstStartOtp = startGen.body.data.otp;

    // 3 wrong attempts lock Start OTP
    for (let i = 0; i < 3; i += 1) {
      const bad = await request(app)
        .post(`/api/v1/bookings/${bookingId}/verify-start-otp`)
        .set('Authorization', `Bearer ${worker.token}`)
        .send({ otp: '000000' });
      expect(bad.statusCode).toBe(400);
    }
    const locked = await request(app)
      .post(`/api/v1/bookings/${bookingId}/verify-start-otp`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ otp: firstStartOtp });
    expect(locked.statusCode).toBe(429);
    expect(locked.body.code).toBe('OTP_MAX_ATTEMPTS');

    // Hirer regenerates Start OTP & Worker verifies it
    const startRegen = await request(app)
      .post(`/api/v1/bookings/${bookingId}/start-otp`)
      .set('Authorization', `Bearer ${hirer.token}`);
    const validStartOtp = startRegen.body.data.otp;

    const startVerify = await request(app)
      .post(`/api/v1/bookings/${bookingId}/verify-start-otp`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ otp: validStartOtp });
    expect(startVerify.statusCode).toBe(200);
    expect(startVerify.body.data.booking.status).toBe(BOOKING_STATUS.STARTED);

    // Replay of Start OTP blocked
    const replayStart = await request(app)
      .post(`/api/v1/bookings/${bookingId}/verify-start-otp`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ otp: validStartOtp });
    expect(replayStart.statusCode).toBe(409);

    // Hirer generates End OTP & Worker verifies it -> triggers payment link
    const endGen = await request(app)
      .post(`/api/v1/bookings/${bookingId}/end-otp`)
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(endGen.statusCode).toBe(200);

    const endVerify = await request(app)
      .post(`/api/v1/bookings/${bookingId}/verify-end-otp`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ otp: endGen.body.data.otp });
    expect(endVerify.statusCode).toBe(200);
    expect(endVerify.body.data.booking.status).toBe(BOOKING_STATUS.ENDED);
    expect(endVerify.body.data.booking.payment.status).toBe(PAYMENT_STATUS.LINK_CREATED);

    const paymentLinkId = endVerify.body.data.booking.payment.paymentLinkId;
    const expectedPaise = 190000; // 950 * 2 * 100

    // Invalid webhook signature rejected
    const badWebhookPayload = {
      id: 'evt_bad_1',
      event: 'payment_link.paid',
      payload: {
        payment_link: { entity: { id: paymentLinkId, amount: expectedPaise, currency: 'INR' } },
        payment: { entity: { id: 'pay_bad_1', amount: expectedPaise, currency: 'INR' } },
      },
    };
    const badSigRes = await request(app)
      .post('/api/v1/payments/webhook')
      .set('X-Razorpay-Signature', 'tampered_signature')
      .send(badWebhookPayload);
    expect(badSigRes.statusCode).toBe(401);

    // Tampered amount rejected even with valid signature
    const tamperedPayload = {
      id: 'evt_tamper_1',
      event: 'payment_link.paid',
      payload: {
        payment_link: { entity: { id: paymentLinkId, amount: 100, currency: 'INR' } },
        payment: { entity: { id: 'pay_tamper_1', amount: 100, currency: 'INR' } },
      },
    };
    const tamperedSig = signWebhookBody(tamperedPayload);
    const tamperRes = await request(app)
      .post('/api/v1/payments/webhook')
      .set('X-Razorpay-Signature', tamperedSig.sig)
      .set('Content-Type', 'application/json')
      .send(tamperedSig.raw);
    expect(tamperRes.statusCode).toBe(400);
    expect(tamperRes.body.code).toBe('PAYMENT_AMOUNT_MISMATCH');

    // Valid signed webhook settles booking & creates wage ledger
    const validPayload = {
      id: 'evt_valid_1',
      event: 'payment_link.paid',
      payload: {
        payment_link: { entity: { id: paymentLinkId, amount: expectedPaise, currency: 'INR' } },
        payment: { entity: { id: 'pay_valid_1', amount: expectedPaise, currency: 'INR' } },
      },
    };
    const validSig = signWebhookBody(validPayload);
    const webhookOk = await request(app)
      .post('/api/v1/payments/webhook')
      .set('X-Razorpay-Signature', validSig.sig)
      .set('X-Razorpay-Event-Id', 'evt_valid_1')
      .set('Content-Type', 'application/json')
      .send(validSig.raw);
    expect(webhookOk.statusCode).toBe(200);
    expect(webhookOk.body.data.booking.status).toBe(BOOKING_STATUS.PAID);
    expect(webhookOk.body.data.deduplicated).toBe(false);

    // Duplicate webhook replay is idempotent (no duplicate ledger credit)
    const webhookReplay = await request(app)
      .post('/api/v1/payments/webhook')
      .set('X-Razorpay-Signature', validSig.sig)
      .set('X-Razorpay-Event-Id', 'evt_valid_1')
      .set('Content-Type', 'application/json')
      .send(validSig.raw);
    expect(webhookReplay.statusCode).toBe(200);
    expect(webhookReplay.body.data.deduplicated).toBe(true);

    expect(await LedgerEntry.countDocuments({ worker: worker.user.id })).toBe(1);

    // Check Wage Ledger & Hirer Payment History
    const ledgerRes = await request(app)
      .get('/api/v1/payments/ledger')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(ledgerRes.statusCode).toBe(200);
    expect(ledgerRes.body.data.summary.totalEarnedInr).toBe(1900);
    expect(ledgerRes.body.data.summary.currentBalanceInr).toBe(1900);

    const historyRes = await request(app)
      .get('/api/v1/payments/history')
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.body.data.payments).toHaveLength(1);
    expect(historyRes.body.data.payments[0].bookingStatus).toBe(BOOKING_STATUS.PAID);

    // Parent job transitioned to COMPLETED
    const completedJob = await Job.findById(jobId);
    expect(completedJob.status).toBe(JOB_STATUS.COMPLETED);
  });

  it('re-opens job slot and updates worker trust score on booking cancellation', async () => {
    const { worker, jobId, bookingId } = await setupConfirmedBooking();

    const cancelRes = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ reason: 'Medical emergency' });

    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe(BOOKING_STATUS.CANCELLED);

    const reopenedJob = await Job.findById(jobId);
    expect(reopenedJob.workersFilled).toBe(0);
    expect(reopenedJob.status).toBe(JOB_STATUS.OPEN);

    const wp = await WorkerProfile.findOne({ user: worker.user.id });
    expect(wp.cancelledBookingsCount).toBe(1);
    expect(wp.trustScore).toBe(62); // 45 + 20 verified - 3 cancellation
  });
});
