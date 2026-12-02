import mongoose from 'mongoose';
import { ROLES } from '../constants/enums.js';

const userSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      trim: true,
      match: [/^\+91[6-9]\d{9}$/, 'Phone must be a valid Indian E.164 number (+91XXXXXXXXXX)'],
      default: undefined,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
      default: undefined,
    },
    passwordHash: {
      type: String,
      select: false,
      default: null,
    },
    authProvider: {
      type: String,
      enum: ['phone_otp', 'email_password', 'both'],
      default: 'phone_otp',
    },
    name: {
      type: String,
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
      validate: {
        validator(v) {
          return !v || v.length >= 2;
        },
        message: 'Name must be at least 2 characters',
      },
      default: '',
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: [true, 'User role is required'],
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    preferredLanguage: {
      type: String,
      enum: ['en'],
      default: 'en',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    blockedReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    phoneVerifiedAt: {
      type: Date,
      default: null,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.pre('validate', function ensureContactIdentifier(next) {
  if (!this.phone && !this.email) {
    this.invalidate('phone', 'Either a mobile number or Gmail/email address is required');
  }
  next();
});

userSchema.index({ phone: 1 }, { unique: true, sparse: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, isActive: 1, isBlocked: 1 });
userSchema.index({ createdAt: -1 });

export const User = mongoose.model('User', userSchema);
