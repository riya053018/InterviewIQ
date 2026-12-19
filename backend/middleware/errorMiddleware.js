/**
 * Middleware for handling unknown routes (404).
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Global error-handling middleware.
 * Ensures unexpected errors return a clean JSON response without leaking secrets.
 */
export function errorHandler(err, req, res, next) {
  console.error('Unhandled server error:', err.message);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error',
  });
}
