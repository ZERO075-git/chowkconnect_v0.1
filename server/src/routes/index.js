import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import bookingRoutes from './booking.routes.js';
import chatRoutes from './chat.routes.js';
import disputeRoutes from './dispute.routes.js';
import docsRoutes from './docs.routes.js';
import healthRoutes from './health.routes.js';
import hirerRoutes from './hirer.routes.js';
import jobRoutes from './job.routes.js';
import notificationRoutes from './notification.routes.js';
import paymentRoutes from './payment.routes.js';
import ratingRoutes from './rating.routes.js';
import shopRoutes from './shop.routes.js';
import sosRoutes from './sos.routes.js';
import workerRoutes from './worker.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/', docsRoutes);
router.use('/auth', authRoutes);
router.use('/workers', workerRoutes);
router.use('/hirers', hirerRoutes);
router.use('/jobs', jobRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);
router.use('/ratings', ratingRoutes);
router.use('/disputes', disputeRoutes);
router.use('/sos', sosRoutes);
router.use('/notifications', notificationRoutes);
router.use('/chat', chatRoutes);
router.use('/shops', shopRoutes);
router.use('/admin', adminRoutes);

export default router;
