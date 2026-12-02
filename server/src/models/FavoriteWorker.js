import mongoose from 'mongoose';

const favoriteWorkerSchema = new mongoose.Schema(
  {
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
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

favoriteWorkerSchema.index({ hirer: 1, worker: 1 }, { unique: true });

export const FavoriteWorker = mongoose.model('FavoriteWorker', favoriteWorkerSchema);
