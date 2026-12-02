import * as bookingService from '../services/booking.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.listBookingsForUser({
    user: req.user,
    status: req.query.status,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { bookings: result.bookings },
    'Bookings fetched',
    200,
    result.pagination
  );
});

export const getBookingDetails = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingById({
    bookingId: req.params.id,
    user: req.user,
  });
  return ApiResponse.success(res, { booking }, 'Booking fetched');
});

export const generateStartOtp = asyncHandler(async (req, res) => {
  const data = await bookingService.generateAttendanceOtp({
    bookingId: req.params.id,
    hirerUser: req.user,
    kind: 'start',
    req,
  });
  return ApiResponse.success(res, data, 'Start OTP generated. Share this code with the worker on arrival.');
});

export const verifyStartOtp = asyncHandler(async (req, res) => {
  const result = await bookingService.verifyAttendanceOtp({
    bookingId: req.params.id,
    workerUser: req.user,
    otp: req.body.otp,
    kind: 'start',
    req,
  });
  return ApiResponse.success(res, result, 'Start OTP verified. Work started!');
});

export const generateEndOtp = asyncHandler(async (req, res) => {
  const data = await bookingService.generateAttendanceOtp({
    bookingId: req.params.id,
    hirerUser: req.user,
    kind: 'end',
    req,
  });
  return ApiResponse.success(res, data, 'End OTP generated. Share this code once work is finished.');
});

export const verifyEndOtp = asyncHandler(async (req, res) => {
  const result = await bookingService.verifyAttendanceOtp({
    bookingId: req.params.id,
    workerUser: req.user,
    otp: req.body.otp,
    kind: 'end',
    req,
  });
  return ApiResponse.success(res, result, 'End OTP verified and UPI payment link created!');
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking({
    bookingId: req.params.id,
    user: req.user,
    reason: req.body.reason,
    req,
  });
  return ApiResponse.success(res, { booking }, 'Booking cancelled');
});

export const addBonus = asyncHandler(async (req, res) => {
  const booking = await bookingService.updateBookingBonus({
    bookingId: req.params.id,
    hirerUser: req.user,
    bonusAmountInr: req.body.bonusAmountInr,
    bonusReason: req.body.bonusReason,
  });
  return ApiResponse.success(res, { booking }, 'Booking bonus updated');
});

export const logDailyCheckIn = asyncHandler(async (req, res) => {
  const booking = await bookingService.recordDailyCheckIn({
    bookingId: req.params.id,
    workerUser: req.user,
    dayNumber: req.body.dayNumber,
    action: req.body.action,
    notes: req.body.notes,
  });
  return ApiResponse.success(res, { booking }, 'Daily attendance check-in recorded');
});

export const getReceipt = asyncHandler(async (req, res) => {
  const receipt = await bookingService.getBookingReceipt({
    bookingId: req.params.id,
    user: req.user,
  });
  return ApiResponse.success(res, { receipt }, 'Booking receipt generated');
});
