import mongoose from 'mongoose';
import { SHOP_CATEGORIES } from '../constants/enums.js';
import { geoPointSchema } from './schemas/geoPoint.schema.js';

const shopSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: SHOP_CATEGORIES,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: geoPointSchema,
      required: true,
    },
    address: {
      line1: { type: String, trim: true, maxlength: 150, default: '' },
      area: { type: String, trim: true, maxlength: 100, default: '' },
      city: { type: String, trim: true, maxlength: 80, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    openingHours: {
      type: String,
      trim: true,
      default: '08:30 AM – 08:30 PM',
    },
    isOpenNow: {
      type: Boolean,
      default: true,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 4.5,
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

shopSchema.index({ location: '2dsphere' });
shopSchema.index({ category: 1, isOpenNow: 1 });

export const Shop = mongoose.model('Shop', shopSchema);
