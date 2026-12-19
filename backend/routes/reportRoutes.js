import { Router } from 'express';
import {
  getInterviewReport,
  regenerateInterviewReport,
  downloadInterviewReportPdf,
  getInterviewHistory,
  getPerformanceAnalytics,
  getLearningRoadmap,
  generateLearningRoadmap,
  updateRoadmapTopicProgress,
} from '../controllers/reportController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();
router.use(authenticateToken);

// Reports
router.get('/reports/:interviewId', getInterviewReport);
router.post('/reports/:interviewId/generate', aiLimiter, regenerateInterviewReport);
router.get('/reports/:interviewId/pdf', downloadInterviewReportPdf);

// History & Analytics
router.get('/interviews/history', getInterviewHistory);
router.get('/analytics/performance', getPerformanceAnalytics);

// Learning Roadmap
router.get('/roadmap', getLearningRoadmap);
router.post('/roadmap/generate', aiLimiter, generateLearningRoadmap);
router.patch('/roadmap/topics/:topicId/progress', updateRoadmapTopicProgress);

export default router;
