import { testDatabaseConnection, classifyDbError } from '../config/db.js';

/**
 * GET /api/health
 * Checks backend availability and MySQL database connectivity.
 */
export async function getHealthStatus(req, res) {
  try {
    await testDatabaseConnection();
    return res.status(200).json({
      success: true,
      message: 'InterviewIQ backend and MySQL connected successfully!',
    });
  } catch (error) {
    if (error.code === 'MISSING_ENV_VARS') {
      console.error('Health check failed:', error.message);
      return res.status(503).json({
        success: false,
        message: error.message,
      });
    }

    const diagnostic = classifyDbError(error);
    console.error(`Health check failed [${diagnostic.code}]:`, diagnostic.message);
    return res.status(diagnostic.statusCode).json({
      success: false,
      message: diagnostic.message,
    });
  }
}
