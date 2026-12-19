import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'interviewiq_token';

/**
 * Verifies the JWT stored in the HTTP-only authentication cookie
 * and attaches the decoded user payload to req.user.
 */
export function authenticateToken(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in to continue.',
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'replace_with_a_long_random_secret') {
    console.error('JWT_SECRET is not configured securely.');
    return res.status(500).json({
      success: false,
      message: 'Server authentication configuration error.',
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
    };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token. Please log in again.',
    });
  }
}
