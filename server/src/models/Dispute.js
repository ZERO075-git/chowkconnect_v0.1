import mongoose from 'mongoose';
import {
  DISPUTE_PRIORITY,
  DISPUTE_STATUS,
  DISPUTE_TYPE,
  ROLES,
} from '../constants/enums.js';
import { geoPointSchema } from './schemas/geoPoint.schema.js';

const disputeSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      default: null,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reporterRole: {
      type: String,
      enum: [ROLES.WORKER, ROLES.HIRER],
      required: true,
    },
    againstUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: Object.values(DISPUTE_TYPE),
      required: true,
    },
    priority: {
      type: String,
      enum: Object.values(DISPUTE_PRIORITY),
      default: DISPUTE_PRIORITY.MEDIUM,
    },
    isSos: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: Object.values(DISPUTE_STATUS),
      default: DISPUTE_STATUS.OPEN,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    evidenceUrls: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    sosLocation: {
      type: geoPointSchema,
      default: undefined,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

disputeSchema.index({ status: 1, isSos: -1, priority: -1, createdAt: -1 });
disputeSchema.index({ reporter: 1, createdAt: -1 });
disputeSchema.index({ booking: 1 }, { sparse: true });
disputeSchema.index({ sosLocation: '2dsphere' }, { sparse: true });

export const Dispute = mongoose.model('Dispute', disputeSchema);
