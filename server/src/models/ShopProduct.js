import mongoose from 'mongoose';
import { PRODUCT_UNITS, SHOP_CATEGORIES } from '../constants/enums.js';

const shopProductSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    brand: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    category: {
      type: String,
      enum: SHOP_CATEGORIES,
      required: true,
    },
    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: 'piece',
    },
    priceInr: {
      type: Number,
      required: true,
      min: 1,
    },
    mrpInr: {
      type: Number,
      min: 1,
      default: null,
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    stockQty: {
      type: Number,
      min: 0,
      default: 20,
    },
    specs: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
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

shopProductSchema.index({ shop: 1, category: 1 });
shopProductSchema.index({ name: 'text', brand: 'text', specs: 'text' });
shopProductSchema.index({ inStock: 1, priceInr: 1 });

export const ShopProduct = mongoose.model('ShopProduct', shopProductSchema);
