import { Router } from 'express';
import {
  getInterviews,
  createInterview,
  getInterview,
  getInterviewQuestions,
  submitAnswer,
  evaluateAnswer,
  nextQuestion,
  completeInterview,
  transcribeAnswerAudio,
} from '../controllers/interviewController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimitMiddleware.js';
import { uploadAudioMiddleware } from '../middleware/audioUploadMiddleware.js';

const router = Router();

router.use(authenticateToken);

router.get('/', getInterviews);
router.post('/create', aiLimiter, createInterview);
router.get('/:id', getInterview);
router.get('/:id/questions', getInterviewQuestions);
router.post('/:id/answer', submitAnswer);
router.post('/:id/evaluate', aiLimiter, evaluateAnswer);
router.post('/:id/next-question', aiLimiter, nextQuestion);
router.post('/:id/complete', completeInterview);
router.post('/:id/transcribe', aiLimiter, uploadAudioMiddleware, transcribeAnswerAudio);

export default router;
