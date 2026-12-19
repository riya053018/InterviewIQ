import { Router } from 'express';
import { getHealthStatus } from '../controllers/healthController.js';

const router = Router();

// Health check endpoint: GET /api/health
router.get('/', getHealthStatus);

export default router;
