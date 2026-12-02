import { Router } from 'express';
import * as shopController from '../controllers/shop.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addShopProductSchema,
  compareProductsQuerySchema,
  createShopSchema,
  nearbyShopsQuerySchema,
  shopIdParamSchema,
  updateShopProductSchema,
} from '../validators/shop.validator.js';

const router = Router();

// Public browsing for nearby shops and product price/availability analysis
router.get('/nearby', validate(nearbyShopsQuerySchema), shopController.getNearbyShops);
router.get(
  '/products/compare',
  validate(compareProductsQuerySchema),
  shopController.compareProducts
);
router.get('/:id', validate(shopIdParamSchema), shopController.getShopDetails);

// Authenticated shop & inventory updates
router.use(authenticate);
router.post('/', validate(createShopSchema), shopController.createShop);
router.post('/:id/products', validate(addShopProductSchema), shopController.addProduct);
router.patch(
  '/:shopId/products/:productId',
  validate(updateShopProductSchema),
  shopController.updateProduct
);

export default router;
