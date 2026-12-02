import mongoose from 'mongoose';
import { HIRER_TYPE } from '../constants/enums.js';
import { geoPointSchema } from './schemas/geoPoint.schema.js';

const hirerProfileSchema = new mongoose.Schema(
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
    hirerType: {
      type: String,
      enum: Object.values(HIRER_TYPE),
      default: HIRER_TYPE.HOUSEHOLD,
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: '',
    },
    profileImage: {
      url: { type: String, trim: true, default: '' },
      publicId: { type: String, trim: true, default: '' },
    },
    defaultLocation: {
      type: geoPointSchema,
      default: undefined,
    },
    address: {
      line1: { type: String, trim: true, maxlength: 150, default: '' },
      area: { type: String, trim: true, maxlength: 100, default: '' },
      city: { type: String, trim: true, maxlength: 80, default: '' },
      state: { type: String, trim: true, maxlength: 80, default: '' },
      pincode: {
        type: String,
        trim: true,
        match: [/^\d{6}$/, 'Pincode must be 6 digits'],
      },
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
      default: 60,
    },
    totalJobsPosted: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalBookingsCompleted: {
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

hirerProfileSchema.index({ user: 1 }, { unique: true });
hirerProfileSchema.index({ defaultLocation: '2dsphere' }, { sparse: true });
hirerProfileSchema.index({ hirerType: 1, trustScore: -1 });

export const HirerProfile = mongoose.model('HirerProfile', hirerProfileSchema);
