import { Router } from 'express';
import { checkLiveness, checkReadiness } from '../controllers/health.controller.js';

const router = Router();

router.get('/', checkLiveness);
router.get('/ready', checkReadiness);

export default router;
