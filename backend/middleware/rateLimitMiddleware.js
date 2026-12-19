import { rateLimit } from 'express-rate-limit';

/**
 * Rate limiter for authentication endpoints (login, register)
 * to mitigate brute-force and credential-stuffing attacks.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
  },
});

/**
 * Rate limiter for AI-powered endpoints (resume analysis, job matching)
 * to protect Gemini API quota and server resources.
 */
export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI analysis requests. Please wait a few minutes before trying again.',
  },
});
