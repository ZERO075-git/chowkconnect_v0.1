import * as chatService from '../services/chat.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getContacts = asyncHandler(async (req, res) => {
  const contacts = await chatService.listChatContacts({
    currentUser: req.user,
    role: req.query.role,
    search: req.query.search,
  });
  return ApiResponse.success(res, { contacts }, 'Contacts loaded');
});

export const getConversations = asyncHandler(async (req, res) => {
  const conversations = await chatService.listMyConversations(req.user._id);
  return ApiResponse.success(res, { conversations }, 'Conversations loaded');
});

export const startConversation = asyncHandler(async (req, res) => {
  const conversation = await chatService.getOrCreateConversation({
    currentUser: req.user,
    recipientId: req.body.recipientId,
    bookingId: req.body.bookingId,
  });
  return ApiResponse.success(res, { conversation }, 'Conversation ready');
});

export const getMessages = asyncHandler(async (req, res) => {
  const result = await chatService.listConversationMessages({
    conversationId: req.params.id,
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { messages: result.messages },
    'Messages loaded',
    200,
    result.pagination
  );
});

export const sendMessage = asyncHandler(async (req, res) => {
  const message = await chatService.sendChatMessage({
    conversationId: req.params.id,
    senderUser: req.user,
    body: req.body.body,
    isQuickReply: req.body.isQuickReply,
  });
  return ApiResponse.created(res, { message }, 'Message sent');
});
