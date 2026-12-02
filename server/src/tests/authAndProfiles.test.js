import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { ROLES, VERIFICATION_STATUS } from '../constants/enums.js';
import { AuditLog, OtpSession, User, WorkerProfile } from '../models/index.js';
import { PRIVATE_UPLOAD_DIR } from '../services/storage.service.js';

let mongoServer;
const app = createApp();

describe('Phase 2 Integration: Auth, Profiles, Uploads & Admin Verification', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
    await fs.rm(path.join(PRIVATE_UPLOAD_DIR, 'identity-docs'), { recursive: true, force: true });
  });

  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  it('rejects public admin registration and enforces OTP cooldown and 3-attempt lock', async () => {
    const adminAttempt = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: '9876543210', otp: '123456', role: 'admin' });
    expect(adminAttempt.statusCode).toBe(400);
    expect(adminAttempt.body.code).toBe('VALIDATION_ERROR');

    const otpReq = await request(app)
      .post('/api/v1/auth/request-otp')
      .send({ phone: '9876543210', role: 'worker' });
    expect(otpReq.statusCode).toBe(200);
    expect(otpReq.body.data.devOtp).toMatch(/^\d{6}$/);

    // Resend within cooldown window must fail
    const resendTooSoon = await request(app)
      .post('/api/v1/auth/request-otp')
      .send({ phone: '9876543210' });
    expect(resendTooSoon.statusCode).toBe(429);
    expect(resendTooSoon.body.code).toBe('OTP_RESEND_COOLDOWN');

    // 3 invalid attempts
    for (let i = 0; i < 3; i += 1) {
      const bad = await request(app)
        .post('/api/v1/auth/verify-otp')
        .send({ phone: '9876543210', otp: '000000', role: 'worker' });
      expect(bad.statusCode).toBe(400);
      expect(bad.body.code).toBe('INVALID_OTP');
    }

    // 4th attempt locked
    const locked = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: '9876543210', otp: otpReq.body.data.devOtp, role: 'worker' });
    expect(locked.statusCode).toBe(429);
    expect(locked.body.code).toBe('OTP_MAX_ATTEMPTS');
  });

  it('rejects expired OTP sessions', async () => {
    const otpReq = await request(app)
      .post('/api/v1/auth/request-otp')
      .send({ phone: '9811112222' });

    await OtpSession.updateMany(
      { phone: '+919811112222' },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: '9811112222', otp: otpReq.body.data.devOtp, role: 'worker' });

    expect(verifyRes.statusCode).toBe(400);
    expect(verifyRes.body.code).toBe('OTP_EXPIRED');
  });

  it('rotates refresh tokens and revokes token family on replay reuse', async () => {
    const otpReq = await request(app)
      .post('/api/v1/auth/request-otp')
      .send({ phone: '9822223333' });

    const loginRes = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: '9822223333', otp: otpReq.body.data.devOtp, role: 'worker' });

    expect(loginRes.statusCode).toBe(200);
    const firstRefresh = loginRes.body.data.refreshToken;
    expect(loginRes.body.data.accessToken).toBeTruthy();

    // Rotate once
    const rotate1 = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(rotate1.statusCode).toBe(200);
    const secondRefresh = rotate1.body.data.refreshToken;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Replay firstRefresh -> reuse detected!
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(replay.statusCode).toBe(401);
    expect(replay.body.code).toBe('TOKEN_REUSE_DETECTED');

    // Now even secondRefresh in the same family must be revoked
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondRefresh });
    expect(afterRevoke.statusCode).toBe(401);
  });

  it('completes worker profile, private ID upload, hirer isolation, and admin verification', async () => {
    // 1. Register Worker
    const wOtp = await request(app).post('/api/v1/auth/request-otp').send({ phone: '9833334444' });
    const wAuth = await request(app).post('/api/v1/auth/verify-otp').send({
      phone: '9833334444',
      otp: wOtp.body.data.devOtp,
      role: 'worker',
      name: 'Ramesh Mistri',
    });
    const workerToken = wAuth.body.data.accessToken;

    // 2. Register Hirer
    const hOtp = await request(app).post('/api/v1/auth/request-otp').send({ phone: '9844445555' });
    const hAuth = await request(app).post('/api/v1/auth/verify-otp').send({
      phone: '9844445555',
      otp: hOtp.body.data.devOtp,
      role: 'hirer',
      name: 'Anil Sharma',
    });
    const hirerToken = hAuth.body.data.accessToken;

    // Role isolation: worker cannot hit hirer profile or admin routes
    const workerHitsHirer = await request(app)
      .get('/api/v1/hirers/me')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(workerHitsHirer.statusCode).toBe(403);

    const workerHitsAdmin = await request(app)
      .get('/api/v1/admin/workers')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(workerHitsAdmin.statusCode).toBe(403);

    // 3. Worker creates profile
    const saveWorker = await request(app)
      .put('/api/v1/workers/me')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        displayName: 'Ramesh Mistri',
        skills: ['mason', 'tiler'],
        experienceYears: 6,
        dailyRate: 850,
        workingRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.209123, 28.613945] },
        locality: { area: 'Karol Bagh', city: 'New Delhi', pincode: '110005' },
      });
    expect(saveWorker.statusCode).toBe(200);
    const workerProfileId = saveWorker.body.data.profile._id;

    // 4. Worker toggles availability
    const availRes = await request(app)
      .patch('/api/v1/workers/me/availability')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ isAvailable: false });
    expect(availRes.statusCode).toBe(200);
    expect(availRes.body.data.profile.isAvailable).toBe(false);

    // 5. Worker uploads private ID document
    const fakePng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    const idUploadRes = await request(app)
      .post('/api/v1/workers/me/identity-document')
      .set('Authorization', `Bearer ${workerToken}`)
      .field('docType', 'AADHAAR')
      .field('docNumber', '123456789012')
      .attach('front', fakePng, { filename: 'aadhaar.png', contentType: 'image/png' });

    expect(idUploadRes.statusCode).toBe(200);
    expect(idUploadRes.body.data.profile.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
    expect(idUploadRes.body.data.profile.identityDocument.maskedNumber).toBe('XXXXXXXX9012');

    // 6. Hirer views public worker profile -> coordinates fuzzed & no identityDocument leaked
    const publicView = await request(app)
      .get(`/api/v1/workers/${workerProfileId}`)
      .set('Authorization', `Bearer ${hirerToken}`);
    expect(publicView.statusCode).toBe(200);
    expect(publicView.body.data.worker.identityDocument).toBeUndefined();
    expect(publicView.body.data.worker.approximateLocation.coordinates).toEqual([77.209, 28.614]);

    // 7. Hirer creates profile
    const saveHirer = await request(app)
      .put('/api/v1/hirers/me')
      .set('Authorization', `Bearer ${hirerToken}`)
      .send({
        displayName: 'Anil Sharma',
        hirerType: 'CONTRACTOR',
        companyName: 'Sharma Builders',
        address: { area: 'Rohini', city: 'New Delhi', pincode: '110085' },
      });
    expect(saveHirer.statusCode).toBe(200);

    // 8. Seed Admin & login via OTP
    await User.create({
      phone: '+919999999999',
      name: 'Super Admin',
      role: ROLES.ADMIN,
      phoneVerifiedAt: new Date(),
    });
    const aOtp = await request(app).post('/api/v1/auth/request-otp').send({ phone: '9999999999' });
    const aAuth = await request(app).post('/api/v1/auth/verify-otp').send({
      phone: '9999999999',
      otp: aOtp.body.data.devOtp,
      role: 'worker', // Even if frontend sends worker, existing admin role is preserved
    });
    expect(aAuth.body.data.user.role).toBe(ROLES.ADMIN);
    const adminToken = aAuth.body.data.accessToken;

    // Admin views private ID document file
    const docAccess = await request(app)
      .get(`/api/v1/admin/workers/${workerProfileId}/identity-document/front`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(docAccess.statusCode).toBe(200);

    // Admin approves worker
    const verifyRes = await request(app)
      .patch(`/api/v1/admin/workers/${workerProfileId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: VERIFICATION_STATUS.VERIFIED });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.data.profile.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    expect(verifyRes.body.data.profile.trustScore).toBe(65); // 45 base + 20 verified

    const updated = await WorkerProfile.findById(workerProfileId);
    expect(updated.verifiedBy).toBeTruthy();

    const auditCount = await AuditLog.countDocuments({ action: 'WORKER_VERIFIED' });
    expect(auditCount).toBe(1);
  });

  it('registers and logs in multiple users via Gmail ID without phone collision and blocks admin registration', async () => {
    const adminAttempt = await request(app)
      .post('/api/v1/auth/email/register')
      .send({
        name: 'Bad Admin',
        email: 'admin.try@gmail.com',
        password: 'password123',
        role: 'admin',
      });
    expect(adminAttempt.statusCode).toBe(400);

    // Register first Gmail-only worker
    const wReg = await request(app)
      .post('/api/v1/auth/email/register')
      .send({
        name: 'Sohan Mistri',
        email: 'Sohan.Mistri@gmail.com',
        password: 'secretPassword1',
        role: 'worker',
      });
    expect(wReg.statusCode).toBe(201);
    expect(wReg.body.data.user.email).toBe('sohan.mistri@gmail.com');
    expect(wReg.body.data.user.role).toBe('worker');
    expect(wReg.body.data.accessToken).toBeTruthy();

    // Register second Gmail-only hirer (ensuring sparse phone index allows multiple phone-less users)
    const hReg = await request(app)
      .post('/api/v1/auth/email/register')
      .send({
        name: 'Priya Home',
        email: 'priya.home@gmail.com',
        password: 'secretPassword2',
        role: 'hirer',
      });
    expect(hReg.statusCode).toBe(201);
    expect(hReg.body.data.user.role).toBe('hirer');

    // Duplicate Gmail rejected
    const dup = await request(app)
      .post('/api/v1/auth/email/register')
      .send({
        name: 'Duplicate',
        email: 'sohan.mistri@gmail.com',
        password: 'secretPassword1',
        role: 'worker',
      });
    expect(dup.statusCode).toBe(409);
    expect(dup.body.code).toBe('EMAIL_ALREADY_REGISTERED');

    // Wrong password rejected
    const badLogin = await request(app)
      .post('/api/v1/auth/email/login')
      .send({
        email: 'sohan.mistri@gmail.com',
        password: 'wrongPassword',
      });
    expect(badLogin.statusCode).toBe(401);
    expect(badLogin.body.code).toBe('INVALID_CREDENTIALS');

    // Valid Gmail login succeeds & accesses /auth/me
    const okLogin = await request(app)
      .post('/api/v1/auth/email/login')
      .send({
        email: 'sohan.mistri@gmail.com',
        password: 'secretPassword1',
      });
    expect(okLogin.statusCode).toBe(200);
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${okLogin.body.data.accessToken}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.user.email).toBe('sohan.mistri@gmail.com');
  });
});
