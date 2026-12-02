import { Router } from 'express';
import { openApiSpec } from '../config/openapi.js';

const router = Router();

router.get('/docs.json', (_req, res) => {
  res.json(openApiSpec);
});

export default router;
