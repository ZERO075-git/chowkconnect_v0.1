import mongoose from 'mongoose';
import {
  ACCEPTANCE_MODE,
  APPLICATION_STATUS,
  JOB_STATUS,
  SEARCH_RADII_KM,
  WORKER_SKILLS,
} from '../constants/enums.js';
import { geoPointSchema } from './schemas/geoPoint.schema.js';

const jobApplicationSchema = new mongoose.Schema(
  {
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(APPLICATION_STATUS),
      default: APPLICATION_STATUS.APPLIED,
    },
    proposedWage: {
      type: Number,
      min: 100,
      max: 50000,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    appliedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const jobSchema = new mongoose.Schema(
  {
    hirer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    skill: {
      type: String,
      enum: WORKER_SKILLS,
      required: [true, 'Required skill is mandatory'],
    },
    workersNeeded: {
      type: Number,
      required: true,
      min: [1, 'At least 1 worker is required'],
      max: [50, 'Maximum 50 workers per job posting'],
      default: 1,
    },
    workersFilled: {
      type: Number,
      min: 0,
      default: 0,
    },
    wagePerDay: {
      type: Number,
      required: [true, 'Daily wage is required'],
      min: [100, 'Wage must be at least ₹100'],
      max: [50000, 'Wage cannot exceed ₹50,000'],
    },
    workDate: {
      type: Date,
      required: [true, 'Work start date is required'],
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
      max: 90,
      default: 1,
    },
    startTimeSlot: {
      type: String,
      trim: true,
      default: '09:00',
    },
    location: {
      type: geoPointSchema,
      required: [true, 'Job GeoJSON location is required'],
    },
    address: {
      area: { type: String, trim: true, maxlength: 120, default: '' },
      city: { type: String, trim: true, maxlength: 80, default: '' },
      landmark: { type: String, trim: true, maxlength: 120, default: '' },
      pincode: {
        type: String,
        trim: true,
        match: [/^\d{6}$/, 'Pincode must be 6 digits'],
      },
    },
    searchRadiusKm: {
      type: Number,
      enum: SEARCH_RADII_KM,
      default: 10,
    },
    acceptanceMode: {
      type: String,
      enum: Object.values(ACCEPTANCE_MODE),
      default: ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
    },
    isDirectInvite: {
      type: Boolean,
      default: false,
    },
    invitedWorker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(JOB_STATUS),
      default: JOB_STATUS.OPEN,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    applications: {
      type: [jobApplicationSchema],
      default: [],
    },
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
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

jobSchema.index({ location: '2dsphere' });
jobSchema.index({ status: 1, skill: 1, workDate: 1 });
jobSchema.index({ hirer: 1, status: 1, createdAt: -1 });
jobSchema.index({ status: 1, expiresAt: 1 });
jobSchema.index({ 'applications.worker': 1, status: 1 });

export const Job = mongoose.model('Job', jobSchema);
