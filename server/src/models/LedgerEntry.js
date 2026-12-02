import mongoose from 'mongoose';
import { LEDGER_ENTRY_TYPE } from '../constants/enums.js';

const ledgerEntrySchema = new mongoose.Schema(
  {
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    hirer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(LEDGER_ENTRY_TYPE),
      required: true,
    },
    direction: {
      type: String,
      enum: ['CREDIT', 'DEBIT'],
      required: true,
    },
    amountInr: {
      type: Number,
      required: true,
      min: 0,
    },
    balanceAfterInr: {
      type: Number,
      required: true,
      default: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    referenceId: {
      type: String,
      trim: true,
      default: null,
    },
    paymentId: {
      type: String,
      trim: true,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Guarantees idempotent wage ledger entries per booking & entry type
ledgerEntrySchema.index({ booking: 1, type: 1 }, { unique: true });
ledgerEntrySchema.index({ worker: 1, createdAt: -1 });
ledgerEntrySchema.index({ hirer: 1, createdAt: -1 }, { sparse: true });
ledgerEntrySchema.index({ paymentId: 1 }, { sparse: true });

export const LedgerEntry = mongoose.model('LedgerEntry', ledgerEntrySchema);
