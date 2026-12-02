import * as shopService from '../services/shop.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getNearbyShops = asyncHandler(async (req, res) => {
  const result = await shopService.listNearbyShops(req.query);
  return ApiResponse.success(
    res,
    { shops: result.shops },
    'Nearby hardware & material shops fetched',
    200,
    result.pagination
  );
});

export const compareProducts = asyncHandler(async (req, res) => {
  const result = await shopService.compareNearbyShopProducts(req.query);
  return ApiResponse.success(res, result, 'Product price & availability analysis ready');
});

export const getShopDetails = asyncHandler(async (req, res) => {
  const result = await shopService.getShopWithCatalog(req.params.id);
  return ApiResponse.success(res, result, 'Shop catalog loaded');
});

export const createShop = asyncHandler(async (req, res) => {
  const shop = await shopService.createShop({ user: req.user, payload: req.body });
  return ApiResponse.created(res, { shop }, 'Shop created');
});

export const addProduct = asyncHandler(async (req, res) => {
  const product = await shopService.addProductToShop({
    shopId: req.params.id,
    user: req.user,
    payload: req.body,
  });
  return ApiResponse.created(res, { product }, 'Product added to shop');
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await shopService.updateShopProduct({
    shopId: req.params.shopId,
    productId: req.params.productId,
    user: req.user,
    payload: req.body,
  });
  return ApiResponse.success(res, { product }, 'Product updated');
});
