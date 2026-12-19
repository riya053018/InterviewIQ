import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';

const app = express();

// Security headers
app.use(helmet());

// Allow requests from the React Vite development server with credentials (cookies)
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Parse incoming JSON request bodies and cookies
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Welcome endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to the InterviewIQ API',
  });
});

// Phase 1: Health check routes
app.use('/api/health', healthRoutes);

// Phase 2: Authentication & Candidate Profile routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);

// Phase 3: Resume Intelligence & Job Matching routes
app.use('/api/resume', resumeRoutes);

// Phase 4 & 5: AI Interview Engine & Answer Evaluation routes
app.use('/api/interview', interviewRoutes);

// Phase 7: Reports, History, Analytics, Roadmap & PDF Export routes
app.use('/api', reportRoutes);

// Settings Module routes
app.use('/api/settings', settingsRoutes);

// 404 and global error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
