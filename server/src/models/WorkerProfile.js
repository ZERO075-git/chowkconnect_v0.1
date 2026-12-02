import mongoose from 'mongoose';
import {
  ID_DOCUMENT_TYPES,
  SEARCH_RADII_KM,
  VERIFICATION_STATUS,
  WORKER_SKILLS,
} from '../constants/enums.js';
import { geoPointSchema } from './schemas/geoPoint.schema.js';

const identityDocumentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      enum: ID_DOCUMENT_TYPES,
    },
    maskedNumber: {
      type: String,
      trim: true,
      maxlength: 32,
    },
    frontUrl: {
      type: String,
      trim: true,
    },
    frontPublicId: {
      type: String,
      trim: true,
    },
    backUrl: {
      type: String,
      trim: true,
    },
    backPublicId: {
      type: String,
      trim: true,
    },
    uploadedAt: {
      type: Date,
    },
  },
  { _id: false }
);

const workerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    profileImage: {
      url: { type: String, trim: true, default: '' },
      publicId: { type: String, trim: true, default: '' },
    },
    headline: {
      type: String,
      trim: true,
      maxlength: 140,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    workExperience: {
      type: [
        new mongoose.Schema(
          {
            roleTitle: { type: String, required: true, trim: true, maxlength: 100 },
            companyOrSite: { type: String, required: true, trim: true, maxlength: 120 },
            location: { type: String, trim: true, maxlength: 100, default: '' },
            startDate: { type: String, trim: true, maxlength: 30, default: '' },
            endDate: { type: String, trim: true, maxlength: 30, default: '' },
            isCurrent: { type: Boolean, default: false },
            description: { type: String, trim: true, maxlength: 400, default: '' },
          },
          { _id: true }
        ),
      ],
      default: [],
    },
    certifications: {
      type: [{ type: String, trim: true, maxlength: 100 }],
      default: [],
    },
    badges: {
      type: [{ type: String, trim: true, maxlength: 50 }],
      default: [],
    },
    skills: {
      type: [
        {
          type: String,
          enum: WORKER_SKILLS,
        },
      ],
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length >= 1;
        },
        message: 'At least one skill is required',
      },
      required: true,
    },
    experienceYears: {
      type: Number,
      min: 0,
      max: 60,
      default: 0,
    },
    dailyRate: {
      type: Number,
      required: [true, 'Daily rate is required'],
      min: [100, 'Daily rate must be at least ₹100'],
      max: [50000, 'Daily rate cannot exceed ₹50,000'],
    },
    workingRadiusKm: {
      type: Number,
      enum: SEARCH_RADII_KM,
      default: 10,
    },
    location: {
      type: geoPointSchema,
      required: [true, 'GeoJSON location is required'],
    },
    locality: {
      area: { type: String, trim: true, maxlength: 100, default: '' },
      city: { type: String, trim: true, maxlength: 80, default: '' },
      state: { type: String, trim: true, maxlength: 80, default: '' },
      pincode: {
        type: String,
        trim: true,
        match: [/^\d{6}$/, 'Pincode must be 6 digits'],
      },
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    identityDocument: {
      type: identityDocumentSchema,
      default: null,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.UNSUBMITTED,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    totalRatings: {
      type: Number,
      min: 0,
      default: 0,
    },
    trustScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
    },
    completedJobsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    cancelledBookingsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

workerProfileSchema.index({ user: 1 }, { unique: true });
workerProfileSchema.index({ location: '2dsphere' });
workerProfileSchema.index({ verificationStatus: 1, isAvailable: 1, skills: 1 });
workerProfileSchema.index({ trustScore: -1, averageRating: -1 });
workerProfileSchema.index({ dailyRate: 1 });

export const WorkerProfile = mongoose.model('WorkerProfile', workerProfileSchema);
