import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  ACCEPTANCE_MODE,
  BOOKING_STATUS,
  JOB_STATUS,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/enums.js';
import { Booking, Job, Notification, User, WorkerProfile } from '../models/index.js';
import { expireSingleJob } from '../queues/workers.js';
import { initSocketServer, closeSocketServer } from '../sockets/index.js';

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

describe('Phase 3 Integration: Jobs, 2dsphere Geo-Matching, Concurrency & Notifications', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    // Ensure 2dsphere indexes are built before $geoNear queries run
    await Promise.all([WorkerProfile.syncIndexes(), Job.syncIndexes()]);
  }, 60000);

  afterAll(async () => {
    await closeSocketServer();
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  it('geo-matches only nearby verified available workers and protects location privacy in discovery', async () => {
    const hirer = await registerAndVerifyViaOtp({
      phone: '9800000001',
      role: ROLES.HIRER,
      name: 'Rajesh Contractor',
    });

    const nearbyVerified = await registerAndVerifyViaOtp({
      phone: '9800000002',
      role: ROLES.WORKER,
      name: 'Verified Mason',
    });
    const nearbyUnverified = await registerAndVerifyViaOtp({
      phone: '9800000003',
      role: ROLES.WORKER,
      name: 'Unverified Mason',
    });
    const farVerified = await registerAndVerifyViaOtp({
      phone: '9800000004',
      role: ROLES.WORKER,
      name: 'Far Mason',
    });

    // Connaught Place, Delhi: [77.2167, 28.6315]
    await WorkerProfile.create([
      {
        user: nearbyVerified.user.id,
        displayName: 'Verified Mason',
        skills: ['mason'],
        dailyRate: 850,
        workingRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.221234, 28.635678] }, // ~0.6 km away
        isAvailable: true,
        verificationStatus: VERIFICATION_STATUS.VERIFIED,
        trustScore: 72,
      },
      {
        user: nearbyUnverified.user.id,
        displayName: 'Unverified Mason',
        skills: ['mason'],
        dailyRate: 700,
        workingRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.219, 28.633] },
        isAvailable: true,
        verificationStatus: VERIFICATION_STATUS.PENDING,
      },
      {
        user: farVerified.user.id,
        displayName: 'Far Mason',
        skills: ['mason'],
        dailyRate: 800,
        workingRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.5, 28.9] }, // >35 km away
        isAvailable: true,
        verificationStatus: VERIFICATION_STATUS.VERIFIED,
      },
    ]);

    const postRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({
        title: 'Plastering 2 rooms',
        skill: 'mason',
        workersNeeded: 1,
        wagePerDay: 900,
        workDate: new Date(Date.now() + 86400000).toISOString(),
        durationDays: 2,
        location: { type: 'Point', coordinates: [77.2167, 28.6315] },
        searchRadiusKm: 5,
        acceptanceMode: ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
      });

    expect(postRes.statusCode).toBe(201);
    expect(postRes.body.data.matchedWorkersNotified).toBe(1);

    const notifs = await Notification.find({ recipient: nearbyVerified.user.id });
    expect(notifs).toHaveLength(1);
    expect(await Notification.countDocuments({ recipient: nearbyUnverified.user.id })).toBe(0);
    expect(await Notification.countDocuments({ recipient: farVerified.user.id })).toBe(0);

    // Hirer worker discovery returns only verified nearby workers with fuzzed coordinates
    const discoverRes = await request(app)
      .get('/api/v1/workers/discover?lat=28.6315&lng=77.2167&radiusKm=5&skill=mason')
      .set('Authorization', `Bearer ${hirer.token}`);

    expect(discoverRes.statusCode).toBe(200);
    expect(discoverRes.body.data.workers).toHaveLength(1);
    expect(discoverRes.body.data.workers[0].displayName).toBe('Verified Mason');
    expect(discoverRes.body.data.workers[0].approximateLocation.coordinates).toEqual([77.221, 28.636]);

    // Unverified worker cannot accept job
    const unverifiedAccept = await request(app)
      .post(`/api/v1/jobs/${postRes.body.data.job._id}/accept`)
      .set('Authorization', `Bearer ${nearbyUnverified.token}`);
    expect(unverifiedAccept.statusCode).toBe(403);
    expect(unverifiedAccept.body.code).toBe('WORKER_NOT_VERIFIED');
  });

  it('prevents overbooking under concurrent FIRST_ACCEPT_WINS requests', async () => {
    const hirer = await registerAndVerifyViaOtp({
      phone: '9800000010',
      role: ROLES.HIRER,
      name: 'Anita Home',
    });
    const workerA = await registerAndVerifyViaOtp({
      phone: '9800000011',
      role: ROLES.WORKER,
      name: 'Worker A',
    });
    const workerB = await registerAndVerifyViaOtp({
      phone: '9800000012',
      role: ROLES.WORKER,
      name: 'Worker B',
    });

    await WorkerProfile.create([
      {
        user: workerA.user.id,
        displayName: 'Worker A',
        skills: ['plumber'],
        dailyRate: 700,
        location: { type: 'Point', coordinates: [77.21, 28.61] },
        verificationStatus: VERIFICATION_STATUS.VERIFIED,
      },
      {
        user: workerB.user.id,
        displayName: 'Worker B',
        skills: ['plumber'],
        dailyRate: 700,
        location: { type: 'Point', coordinates: [77.215, 28.615] },
        verificationStatus: VERIFICATION_STATUS.VERIFIED,
      },
    ]);

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({
        title: 'Urgent Pipe Leak Fix',
        skill: 'plumber',
        workersNeeded: 1,
        wagePerDay: 800,
        workDate: new Date(Date.now() + 86400000).toISOString(),
        durationDays: 1,
        location: { type: 'Point', coordinates: [77.212, 28.612] },
        searchRadiusKm: 10,
        acceptanceMode: ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
      });

    const jobId = jobRes.body.data.job._id;

    // Concurrent race between Worker A and Worker B
    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/v1/jobs/${jobId}/accept`)
        .set('Authorization', `Bearer ${workerA.token}`),
      request(app)
        .post(`/api/v1/jobs/${jobId}/accept`)
        .set('Authorization', `Bearer ${workerB.token}`),
    ]);

    const statuses = [resA.statusCode, resB.statusCode].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const updatedJob = await Job.findById(jobId);
    expect(updatedJob.workersFilled).toBe(1);
    expect(updatedJob.status).toBe(JOB_STATUS.FILLED);

    const bookingsCount = await Booking.countDocuments({ job: jobId });
    expect(bookingsCount).toBe(1);
  });

  it('supports HIRER_SELECTION workflow, job cancellation, and job expiry', async () => {
    const hirer = await registerAndVerifyViaOtp({
      phone: '9800000020',
      role: ROLES.HIRER,
      name: 'Vikram Builders',
    });
    const worker = await registerAndVerifyViaOtp({
      phone: '9800000021',
      role: ROLES.WORKER,
      name: 'Karan Painter',
    });

    await WorkerProfile.create({
      user: worker.user.id,
      displayName: 'Karan Painter',
      skills: ['painter'],
      dailyRate: 750,
      location: { type: 'Point', coordinates: [77.22, 28.62] },
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      trustScore: 70,
    });

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({
        title: 'Office Interior Painting',
        skill: 'painter',
        workersNeeded: 1,
        wagePerDay: 850,
        workDate: new Date(Date.now() + 86400000).toISOString(),
        durationDays: 3,
        location: { type: 'Point', coordinates: [77.221, 28.621] },
        searchRadiusKm: 10,
        acceptanceMode: ACCEPTANCE_MODE.HIRER_SELECTION,
      });

    const jobId = jobRes.body.data.job._id;

    // Worker sees nearby job & applies
    const nearbyRes = await request(app)
      .get('/api/v1/jobs/nearby?radiusKm=10')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(nearbyRes.statusCode).toBe(200);
    expect(nearbyRes.body.data.jobs).toHaveLength(1);

    const applyRes = await request(app)
      .post(`/api/v1/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ proposedWage: 850, note: 'Can start at 9 AM' });
    expect(applyRes.statusCode).toBe(200);

    // Hirer reviews & selects applicant
    const applicantsRes = await request(app)
      .get(`/api/v1/jobs/${jobId}/applicants`)
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(applicantsRes.statusCode).toBe(200);
    expect(applicantsRes.body.data.applicants).toHaveLength(1);

    const selectRes = await request(app)
      .post(`/api/v1/jobs/${jobId}/applicants/${worker.user.id}/select`)
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(selectRes.statusCode).toBe(201);
    expect(selectRes.body.data.booking.status).toBe(BOOKING_STATUS.CONFIRMED);
    expect(selectRes.body.data.booking.totalAmount).toBe(2550);

    // Cancel job -> cancels booking & blocks second cancel
    const cancelRes = await request(app)
      .patch(`/api/v1/jobs/${jobId}/cancel`)
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({ reason: 'Site delayed' });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.body.data.job.status).toBe(JOB_STATUS.CANCELLED);

    const cancelledBooking = await Booking.findById(selectRes.body.data.booking._id);
    expect(cancelledBooking.status).toBe(BOOKING_STATUS.CANCELLED);

    const cancelAgain = await request(app)
      .patch(`/api/v1/jobs/${jobId}/cancel`)
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(cancelAgain.statusCode).toBe(409);
    expect(cancelAgain.body.code).toBe('INVALID_STATE_TRANSITION');

    // Expiry worker logic test
    const expiredJob = await Job.create({
      hirer: hirer.user.id,
      title: 'Expired Test Job',
      skill: 'painter',
      workersNeeded: 1,
      wagePerDay: 600,
      workDate: new Date(Date.now() + 86400000),
      durationDays: 1,
      location: { type: 'Point', coordinates: [77.22, 28.62] },
      status: JOB_STATUS.OPEN,
      expiresAt: new Date(Date.now() - 5000),
    });
    const expResult = await expireSingleJob(expiredJob._id);
    expect(expResult.status).toBe(JOB_STATUS.EXPIRED);
  });

  it('initializes authenticated Socket.io server safely', async () => {
    const server = http.createServer(app);
    const io = await initSocketServer(server, { enableRedisAdapter: false });
    expect(io).toBeTruthy();
    await closeSocketServer();
  });
});
