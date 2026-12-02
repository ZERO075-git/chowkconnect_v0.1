import * as ratingService from '../services/rating.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createRating = asyncHandler(async (req, res) => {
  const result = await ratingService.submitBookingRating({
    user: req.user,
    bookingId: req.body.bookingId,
    score: req.body.score,
    tags: req.body.tags,
    comment: req.body.comment,
    req,
  });
  return ApiResponse.created(res, result, 'Rating submitted and trust score updated');
});

export const getUserRatings = asyncHandler(async (req, res) => {
  const result = await ratingService.listRatingsForUser({
    userId: req.params.userId,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { ratings: result.ratings },
    'User ratings fetched',
    200,
    result.pagination
  );
});

export const getMyRatings = asyncHandler(async (req, res) => {
  const result = await ratingService.listMyRatings({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(res, result, 'My ratings fetched');
});
