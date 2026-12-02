import { ROLES } from '../constants/enums.js';
import { Booking } from '../models/Booking.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { emitToUser } from '../sockets/index.js';
import { ApiError } from '../utils/ApiError.js';

const buildPairKey = (userA, userB) => [String(userA), String(userB)].sort().join(':');

export const listChatContacts = async ({ currentUser, role, search }) => {
  const filter = {
    _id: { $ne: currentUser._id },
    isActive: true,
    isBlocked: false,
    role: role || { $in: [ROLES.WORKER, ROLES.HIRER] },
  };

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const users = await User.find(filter)
    .select('name role avatarUrl phone email')
    .sort({ lastLoginAt: -1, createdAt: -1 })
    .limit(40)
    .lean();

  const workerIds = users.filter((u) => u.role === ROLES.WORKER).map((u) => u._id);
  const profiles = await WorkerProfile.find({ user: { $in: workerIds } })
    .select('user headline skills dailyRate verificationStatus profileImage')
    .lean();
  const profileMap = new Map(profiles.map((p) => [p.user.toString(), p]));

  return users.map((u) => {
    const wp = profileMap.get(u._id.toString());
    return {
      id: u._id.toString(),
      name: u.name || u.email || u.phone || 'ChowkConnect User',
      role: u.role,
      avatarUrl: wp?.profileImage?.url || u.avatarUrl || '',
      headline: wp?.headline || (wp?.skills?.length ? `Skilled ${wp.skills.join(', ')}` : ''),
      skills: wp?.skills || [],
      isVerified: wp?.verificationStatus === 'VERIFIED',
    };
  });
};

export const getOrCreateConversation = async ({ currentUser, recipientId, bookingId = null }) => {
  if (recipientId === currentUser._id.toString()) {
    throw ApiError.badRequest('Cannot start a chat with yourself', 'SELF_CHAT_NOT_ALLOWED');
  }

  const recipient = await User.findById(recipientId).select('_id name role isActive isBlocked avatarUrl');
  if (!recipient || !recipient.isActive || recipient.isBlocked) {
    throw ApiError.notFound('Recipient user not available', 'USER_NOT_FOUND');
  }

  if (bookingId) {
    const booking = await Booking.findById(bookingId).lean();
    if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  }

  const pairKey = buildPairKey(currentUser._id, recipientId);
  let conversation = await Conversation.findOne({ participantPairKey: pairKey });

  if (!conversation) {
    conversation = await Conversation.create({
      participants: [currentUser._id, recipientId],
      participantPairKey: pairKey,
      type: bookingId ? 'BOOKING' : 'DIRECT',
      booking: bookingId || null,
    });
  } else if (bookingId && !conversation.booking) {
    conversation.booking = bookingId;
    conversation.type = 'BOOKING';
    await conversation.save();
  }

  const populated = await Conversation.findById(conversation._id)
    .populate('participants', 'name role avatarUrl email phone')
    .lean();

  return populated;
};

export const listMyConversations = async (userId) => {
  const conversations = await Conversation.find({ participants: userId })
    .populate('participants', 'name role avatarUrl email phone')
    .sort({ lastMessageAt: -1 })
    .limit(50)
    .lean();

  const convIds = conversations.map((c) => c._id);
  const unreadAgg = await Message.aggregate([
    {
      $match: {
        conversation: { $in: convIds },
        recipient: userId,
        readAt: null,
      },
    },
    { $group: { _id: '$conversation', count: { $sum: 1 } } },
  ]);

  const unreadMap = new Map(unreadAgg.map((u) => [u._id.toString(), u.count]));

  return conversations.map((c) => {
    const other = (c.participants || []).find((p) => p._id.toString() !== userId.toString());
    return {
      ...c,
      otherUser: other
        ? {
            id: other._id.toString(),
            name: other.name || other.email || other.phone || 'User',
            role: other.role,
            avatarUrl: other.avatarUrl || '',
          }
        : null,
      unreadCount: unreadMap.get(c._id.toString()) || 0,
    };
  });
};

export const listConversationMessages = async ({ conversationId, userId, page = 1, limit = 50 }) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw ApiError.notFound('Conversation not found', 'CONVERSATION_NOT_FOUND');

  const isMember = conv.participants.some((p) => p.toString() === userId.toString());
  if (!isMember) throw ApiError.forbidden('You are not part of this conversation', 'FORBIDDEN');

  // Mark unread messages addressed to current user as read
  await Message.updateMany(
    { conversation: conversationId, recipient: userId, readAt: null },
    { $set: { readAt: new Date() } }
  );

  const skip = (page - 1) * limit;
  const [messages, total] = await Promise.all([
    Message.find({ conversation: conversationId })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Message.countDocuments({ conversation: conversationId }),
  ]);

  return {
    messages,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const sendChatMessage = async ({ conversationId, senderUser, body, isQuickReply = false }) => {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw ApiError.notFound('Conversation not found', 'CONVERSATION_NOT_FOUND');

  const isMember = conv.participants.some((p) => p.toString() === senderUser._id.toString());
  if (!isMember) throw ApiError.forbidden('You are not part of this conversation', 'FORBIDDEN');

  const recipientId = conv.participants.find((p) => p.toString() !== senderUser._id.toString());

  const message = await Message.create({
    conversation: conv._id,
    sender: senderUser._id,
    recipient: recipientId,
    body,
    isQuickReply,
  });

  conv.lastMessageText = body.slice(0, 500);
  conv.lastMessageAt = message.createdAt;
  conv.lastMessageBy = senderUser._id;
  await conv.save();

  const payload = {
    eventId: `chat:${message._id}`,
    conversationId: conv._id.toString(),
    message: message.toObject(),
    senderName: senderUser.name || senderUser.email || senderUser.phone || 'User',
    senderRole: senderUser.role,
  };

  emitToUser(recipientId, 'chat:message', payload);
  emitToUser(senderUser._id, 'chat:message', payload);

  return message;
};
