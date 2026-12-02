import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { BOOKING_STATUS, ROLES, VERIFICATION_STATUS } from '../constants/enums.js';
import {
  Booking,
  Job,
  Shop,
  ShopProduct,
  WorkerProfile,
} from '../models/index.js';

let mongoServer;
const app = createApp();

const registerEmailUser = async ({ email, password = 'Password123!', name, role }) => {
  const res = await request(app).post('/api/v1/auth/email/register').send({
    email,
    password,
    name,
    role,
  });
  return {
    user: res.body.data.user,
    token: res.body.data.accessToken,
  };
};

describe('Marketplace Extensions Integration Tests', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await Promise.all([
      WorkerProfile.syncIndexes(),
      Job.syncIndexes(),
      Shop.syncIndexes(),
      ShopProduct.syncIndexes(),
    ]);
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

  it('supports direct real-time chat between workers and customers as well as worker-to-worker', async () => {
    const hirer = await registerEmailUser({
      email: 'customer.chat@gmail.com',
      name: 'Anita Customer',
      role: ROLES.HIRER,
    });
    const workerA = await registerEmailUser({
      email: 'mason.a@gmail.com',
      name: 'Ramesh Mason',
      role: ROLES.WORKER,
    });
    const workerB = await registerEmailUser({
      email: 'plumber.b@gmail.com',
      name: 'Suresh Plumber',
      role: ROLES.WORKER,
    });

    // Worker directory filter check
    const workersList = await request(app)
      .get('/api/v1/chat/contacts?role=worker')
      .set('Authorization', `Bearer ${workerA.token}`);
    expect(workersList.statusCode).toBe(200);
    expect(workersList.body.data.contacts.some((c) => c.id === workerB.user.id)).toBe(true);

    // Worker A starts direct chat with Worker B
    const w2wConv = await request(app)
      .post('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${workerA.token}`)
      .send({ recipientId: workerB.user.id });
    expect(w2wConv.statusCode).toBe(200);

    const w2wMsg = await request(app)
      .post(`/api/v1/chat/conversations/${w2wConv.body.data.conversation._id}/messages`)
      .set('Authorization', `Bearer ${workerA.token}`)
      .send({ body: 'Can you join my site tomorrow with your pipe wrench?', isQuickReply: false });
    expect(w2wMsg.statusCode).toBe(201);

    // Worker B reads messages and sees the message
    const w2wRead = await request(app)
      .get(`/api/v1/chat/conversations/${w2wConv.body.data.conversation._id}/messages`)
      .set('Authorization', `Bearer ${workerB.token}`);
    expect(w2wRead.statusCode).toBe(200);
    expect(w2wRead.body.data.messages).toHaveLength(1);

    // Worker A starts direct chat with Customer
    const w2cConv = await request(app)
      .post('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${workerA.token}`)
      .send({ recipientId: hirer.user.id });
    expect(w2cConv.statusCode).toBe(200);

    await request(app)
      .post(`/api/v1/chat/conversations/${w2cConv.body.data.conversation._id}/messages`)
      .set('Authorization', `Bearer ${workerA.token}`)
      .send({ body: 'Reached the main gate!', isQuickReply: true });

    const customerInbox = await request(app)
      .get('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${hirer.token}`);
    expect(customerInbox.statusCode).toBe(200);
    expect(customerInbox.body.data.conversations).toHaveLength(1);
    expect(customerInbox.body.data.conversations[0].unreadCount).toBe(1);
  });

  it('finds nearby material shops, compares prices & stock availability, and computes best deal', async () => {
    const owner = await registerEmailUser({
      email: 'shop.owner@gmail.com',
      name: 'Gupta Traders',
      role: ROLES.HIRER,
    });

    const shopA = await request(app)
      .post('/api/v1/shops')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Shakti Cement Depot',
        category: 'CEMENT_STEEL',
        address: { line1: 'Plot 12', area: 'Karol Bagh', city: 'New Delhi' },
        phone: '+919811110001',
        location: { type: 'Point', coordinates: [77.1905, 28.6519] },
      });
    expect(shopA.statusCode).toBe(201);

    const shopB = await request(app)
      .post('/api/v1/shops')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Metro Hardware Store',
        category: 'CEMENT_STEEL',
        address: { line1: 'Gate 4', area: 'Connaught Place', city: 'New Delhi' },
        phone: '+919811110002',
        location: { type: 'Point', coordinates: [77.2167, 28.6315] },
      });
    expect(shopB.statusCode).toBe(201);

    const prodA = await request(app)
      .post(`/api/v1/shops/${shopA.body.data.shop._id}/products`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'UltraTech OPC 43 Cement Bag',
        brand: 'UltraTech',
        category: 'CEMENT_STEEL',
        unit: 'bag',
        priceInr: 365,
        mrpInr: 410,
        inStock: true,
        stockQty: 80,
        specs: '50 kg moisture-resistant bag',
      });
    expect(prodA.statusCode).toBe(201);

    await request(app)
      .post(`/api/v1/shops/${shopB.body.data.shop._id}/products`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'UltraTech OPC 43 Cement Bag',
        brand: 'UltraTech',
        category: 'CEMENT_STEEL',
        unit: 'bag',
        priceInr: 395,
        mrpInr: 410,
        inStock: false,
        stockQty: 0,
        specs: '50 kg bag',
      });

    const nearbyRes = await request(app).get('/api/v1/shops/nearby?lat=28.63&lng=77.21&radiusKm=20');
    expect(nearbyRes.statusCode).toBe(200);
    expect(nearbyRes.body.data.shops).toHaveLength(2);

    const compareRes = await request(app).get(
      '/api/v1/shops/products/compare?query=Cement&lat=28.63&lng=77.21&radiusKm=20'
    );
    expect(compareRes.statusCode).toBe(200);
    expect(compareRes.body.data.analysis.lowestPriceInr).toBe(365);
    expect(compareRes.body.data.analysis.inStockCount).toBe(1);
    expect(compareRes.body.data.analysis.outOfStockCount).toBe(1);
    expect(compareRes.body.data.analysis.bestDeal.shopName).toBe('Shakti Cement Depot');
    expect(compareRes.body.data.items[0].shopAddress?.line1).toBe('Plot 12');
    expect(compareRes.body.data.items[0].shopCoordinates).toHaveLength(2);
    expect(compareRes.body.data.items[0].stockQty).toBe(80);
    expect(compareRes.body.data.items[0].shopOpeningHours).toBeTruthy();

    // Mark product out of stock
    const toggleStock = await request(app)
      .patch(`/api/v1/shops/${shopA.body.data.shop._id}/products/${prodA.body.data.product._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ inStock: false, stockQty: 0 });
    expect(toggleStock.statusCode).toBe(200);
    expect(toggleStock.body.data.product.inStock).toBe(false);
  });

  it('saves LinkedIn-style work experience, generates QR digital ID card, supports favorites, wage guide, direct invite, check-in, bonus & receipt', async () => {
    const hirer = await registerEmailUser({
      email: 'hirer.pro@gmail.com',
      name: 'Vikram Builders',
      role: ROLES.HIRER,
    });
    const worker = await registerEmailUser({
      email: 'worker.pro@gmail.com',
      name: 'Mohan Mistri',
      role: ROLES.WORKER,
    });

    // Save LinkedIn-style worker profile
    const upsertRes = await request(app)
      .put('/api/v1/workers/me')
      .set('Authorization', `Bearer ${worker.token}`)
      .send({
        displayName: 'Mohan Mistri',
        headline: 'Master Mason & Marble Flooring Specialist • 9+ yrs',
        bio: 'Completed 40+ residential waterproofing & tile projects across Delhi NCR.',
        skills: ['mason', 'tiler'],
        experienceYears: 9,
        dailyRate: 950,
        workingRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.209, 28.6139] },
        locality: { area: 'Lajpat Nagar', city: 'New Delhi', pincode: '110024' },
        workExperience: [
          {
            roleTitle: 'Lead Tile Mason',
            companyOrSite: 'DLF Urban Greens',
            location: 'Gurugram',
            startDate: 'Jan 2021',
            isCurrent: true,
            description: 'Flooring & bathroom waterproofing for 120 flats.',
          },
        ],
        certifications: ['PMKVY Masonry Level 4'],
      });
    expect(upsertRes.statusCode).toBe(200);
    const profileId = upsertRes.body.data.profile._id;

    // Digital ID card & public verify-card endpoint
    const myCard = await request(app)
      .get('/api/v1/workers/me/id-card')
      .set('Authorization', `Bearer ${worker.token}`);
    expect(myCard.statusCode).toBe(200);
    expect(myCard.body.data.card.headline).toContain('Master Mason');

    const publicVerify = await request(app).get(`/api/v1/workers/${profileId}/verify-card`);
    expect(publicVerify.statusCode).toBe(200);
    expect(publicVerify.body.data.card.displayName).toBe('Mohan Mistri');

    // Favorite worker & Wage guide & Direct invite job
    const favRes = await request(app)
      .post(`/api/v1/hirers/favorites/${worker.user.id}`)
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({ note: 'Great finish on Italian marble' });
    expect(favRes.statusCode).toBe(201);

    const guideRes = await request(app).get('/api/v1/jobs/wage-guide');
    expect(guideRes.statusCode).toBe(200);
    expect(guideRes.body.data.wageGuide.mason.recommendedInr).toBeGreaterThan(0);

    // Mark worker verified so job flows allow direct booking scenarios
    await WorkerProfile.findByIdAndUpdate(profileId, {
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    });

    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({
        title: 'Living Room Vitrified Flooring',
        skill: 'mason',
        workersNeeded: 1,
        wagePerDay: 950,
        workDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
        durationDays: 2,
        searchRadiusKm: 10,
        acceptanceMode: 'FIRST_ACCEPT_WINS',
        location: { type: 'Point', coordinates: [77.209, 28.6139] },
        address: { area: 'Lajpat Nagar', city: 'New Delhi' },
        invitedWorkerId: worker.user.id,
      });
    expect(jobRes.statusCode).toBe(201);
    expect(jobRes.body.data.job.isDirectInvite).toBe(true);

    // Create a started booking to test check-in, bonus & receipt
    const booking = await Booking.create({
      job: jobRes.body.data.job._id,
      hirer: hirer.user.id,
      worker: worker.user.id,
      agreedWage: 950,
      workDate: new Date(),
      durationDays: 2,
      totalAmount: 1900,
      location: { type: 'Point', coordinates: [77.209, 28.6139] },
      status: BOOKING_STATUS.STARTED,
    });

    const checkInRes = await request(app)
      .post(`/api/v1/bookings/${booking._id}/check-in`)
      .set('Authorization', `Bearer ${worker.token}`)
      .send({ dayNumber: 1, action: 'CHECK_IN', notes: 'Reached on time' });
    expect(checkInRes.statusCode).toBe(200);
    expect(checkInRes.body.data.booking.dailyCheckIns).toHaveLength(1);

    const bonusRes = await request(app)
      .patch(`/api/v1/bookings/${booking._id}/bonus`)
      .set('Authorization', `Bearer ${hirer.token}`)
      .send({ bonusAmountInr: 250, bonusReason: 'Extra 2 hours grouting' });
    expect(bonusRes.statusCode).toBe(200);
    expect(bonusRes.body.data.booking.totalAmount).toBe(2150);

    const receiptRes = await request(app)
      .get(`/api/v1/bookings/${booking._id}/receipt`)
      .set('Authorization', `Bearer ${worker.token}`);
    expect(receiptRes.statusCode).toBe(200);
    expect(receiptRes.body.data.receipt.baseWagesInr).toBe(1900);
    expect(receiptRes.body.data.receipt.bonusAmountInr).toBe(250);
    expect(receiptRes.body.data.receipt.totalAmountInr).toBe(2150);
  });
});
