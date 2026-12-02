import mongoose from 'mongoose';
import { ROLES } from '../constants/enums.js';

const ratingSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    rater: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    raterRole: {
      type: String,
      enum: [ROLES.WORKER, ROLES.HIRER],
      required: true,
    },
    ratee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rateeRole: {
      type: String,
      enum: [ROLES.WORKER, ROLES.HIRER],
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    tags: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      default: [],
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    isModerated: {
      type: Boolean,
      default: false,
    },
    isHidden: {
      type: Boolean,
      default: false,
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    moderationReason: {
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

// One rating per rater per booking
ratingSchema.index({ booking: 1, rater: 1 }, { unique: true });
ratingSchema.index({ ratee: 1, isHidden: 1, createdAt: -1 });
ratingSchema.index({ rater: 1, createdAt: -1 });

export const Rating = mongoose.model('Rating', ratingSchema);
