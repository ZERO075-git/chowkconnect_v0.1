import * as notificationService from '../services/notification.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const result = await notificationService.listMyNotifications({
    userId: req.user._id,
    page,
    limit,
  });
  return ApiResponse.success(
    res,
    {
      notifications: result.notifications,
      unreadCount: result.unreadCount,
    },
    'Notifications fetched',
    200,
    result.pagination
  );
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead({
    notificationId: req.params.id,
    userId: req.user._id,
  });
  return ApiResponse.success(res, { notification }, 'Notification marked as read');
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead(req.user._id);
  return ApiResponse.success(res, result, 'All notifications marked as read');
});
