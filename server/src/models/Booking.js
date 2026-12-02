import mongoose from 'mongoose';
import { BOOKING_STATUS, PAYMENT_STATUS } from '../constants/enums.js';
import { geoPointSchema } from './schemas/geoPoint.schema.js';

const attendanceOtpSchema = new mongoose.Schema(
  {
    hash: { type: String, select: false, default: null },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, min: 0, default: 0 },
    maxAttempts: { type: Number, min: 1, default: 3 },
    lockedUntil: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    used: { type: Boolean, default: false },
  },
  { _id: false }
);

const bookingPaymentSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    provider: {
      type: String,
      enum: ['razorpay', 'mock'],
      default: 'mock',
    },
    paymentLinkId: { type: String, trim: true, default: null },
    paymentLinkUrl: { type: String, trim: true, default: null },
    paymentId: { type: String, trim: true, default: null },
    orderId: { type: String, trim: true, default: null },
    referenceId: { type: String, trim: true, default: null },
    amountPaise: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: 'INR' },
    webhookEventIds: { type: [String], default: [] },
    paidAt: { type: Date, default: null },
    failureReason: { type: String, trim: true, default: null },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    hirer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    agreedWage: {
      type: Number,
      required: true,
      min: 100,
      max: 50000,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
      max: 90,
      default: 1,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 100,
    },
    bonusAmountInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    bonusReason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    receiptNumber: {
      type: String,
      trim: true,
      default: null,
    },
    dailyCheckIns: {
      type: [
        new mongoose.Schema(
          {
            dayNumber: { type: Number, required: true, min: 1 },
            date: { type: Date, default: Date.now },
            checkedInAt: { type: Date, default: null },
            checkedOutAt: { type: Date, default: null },
            notes: { type: String, trim: true, maxlength: 200, default: '' },
          },
          { _id: true }
        ),
      ],
      default: [],
    },
    workDate: {
      type: Date,
      required: true,
    },
    location: {
      type: geoPointSchema,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.CONFIRMED,
    },
    startOtp: {
      type: attendanceOtpSchema,
      default: () => ({}),
    },
    endOtp: {
      type: attendanceOtpSchema,
      default: () => ({}),
    },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    payment: {
      type: bookingPaymentSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Prevent duplicate active bookings for the same worker on the same job
bookingSchema.index(
  { job: 1, worker: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $ne: BOOKING_STATUS.CANCELLED } },
  }
);
bookingSchema.index({ worker: 1, status: 1, workDate: -1 });
bookingSchema.index({ hirer: 1, status: 1, workDate: -1 });
bookingSchema.index({ 'payment.paymentLinkId': 1 }, { sparse: true });
bookingSchema.index({ 'payment.paymentId': 1 }, { sparse: true });
bookingSchema.index({ status: 1, createdAt: -1 });

export const Booking = mongoose.model('Booking', bookingSchema);
