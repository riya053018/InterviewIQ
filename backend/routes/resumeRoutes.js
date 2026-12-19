import { Router } from 'express';
import {
  uploadResume,
  getResume,
  deleteResume,
  analyzeResume,
  matchJobDescription,
} from '../controllers/resumeController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { uploadResumeMiddleware } from '../middleware/uploadMiddleware.js';
import { aiLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.use(authenticateToken);

router.post('/upload', uploadResumeMiddleware, uploadResume);
router.get('/', getResume);
router.delete('/:id', deleteResume);
router.post('/analyze', aiLimiter, analyzeResume);
router.post('/match', aiLimiter, matchJobDescription);

export default router;
