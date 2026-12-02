import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    participantPairKey: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['DIRECT', 'BOOKING'],
      default: 'DIRECT',
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    lastMessageText: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    lastMessageBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

conversationSchema.index({ participantPairKey: 1 }, { unique: true });
conversationSchema.index({ participants: 1, lastMessageAt: -1 });
conversationSchema.index({ booking: 1 }, { sparse: true });

export const Conversation = mongoose.model('Conversation', conversationSchema);
