import { Booking } from '../models/Booking.js';
import * as paymentService from '../services/payment.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createPaymentLink = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');

  const isParty =
    booking.hirer.toString() === req.user._id.toString() ||
    booking.worker.toString() === req.user._id.toString() ||
    req.user.role === 'admin';
  if (!isParty) throw ApiError.forbidden('Access denied', 'FORBIDDEN');

  const updated = await paymentService.createPaymentLinkForBooking({ booking, req });
  return ApiResponse.success(
    res,
    {
      bookingId: updated._id,
      payment: updated.payment,
    },
    'Payment link ready'
  );
});

export const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-razorpay-signature') || '';
  const eventIdHeader = req.get('x-razorpay-event-id') || '';

  const result = await paymentService.handleRazorpayWebhook({
    rawBody: req.rawBody,
    payload: req.body,
    signature,
    eventIdHeader,
    req,
  });

  return ApiResponse.success(res, result, 'Webhook processed');
});

export const mockCompletePayment = asyncHandler(async (req, res) => {
  const result = await paymentService.simulateMockPaymentViaWebhook({
    paymentLinkId: req.params.paymentLinkId,
    hirerUser: req.user,
    req,
  });
  return ApiResponse.success(res, result, 'Mock UPI payment verified via webhook');
});

export const reconcilePayment = asyncHandler(async (req, res) => {
  const result = await paymentService.reconcileBookingPayment({
    bookingId: req.params.bookingId,
    user: req.user,
    req,
  });
  return ApiResponse.success(res, result, 'Payment reconciliation checked');
});

export const getWageLedger = asyncHandler(async (req, res) => {
  const result = await paymentService.getWorkerWageLedger({
    workerId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    {
      entries: result.entries,
      summary: result.summary,
    },
    'Worker wage ledger fetched',
    200,
    result.pagination
  );
});

export const getHirerPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.getHirerPaymentHistory({
    hirerId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { payments: result.payments },
    'Hirer payment history fetched',
    200,
    result.pagination
  );
});
