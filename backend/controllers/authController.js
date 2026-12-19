import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool, { classifyDbError } from '../config/db.js';
import { AUTH_COOKIE_NAME } from '../middleware/authMiddleware.js';
import { isValidEmail, validatePasswordStrength } from '../utils/validation.js';

const SALT_ROUNDS = 12;

function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  };
}

/**
 * POST /api/auth/register
 * Registers a new candidate account with hashed password.
 */
export async function register(req, res) {
  const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  const confirmPassword = req.body.confirmPassword;

  if (!fullName || fullName.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Full name must be at least 2 characters long.',
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
    });
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    return res.status(400).json({
      success: false,
      message: passwordError,
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({
      success: false,
      message: 'Passwords do not match.',
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [existingUsers] = await connection.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    await connection.beginTransaction();
    const [userResult] = await connection.query(
      'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
      [fullName, email, passwordHash]
    );

    const newUserId = userResult.insertId;
    await connection.query(
      'INSERT INTO candidate_profiles (user_id) VALUES (?)',
      [newUserId]
    );
    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Registration successful! Please log in with your credentials.',
      user: {
        userId: newUserId,
        fullName,
        email,
      },
    });
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    const diagnostic = classifyDbError(error);
    console.error(`Registration error [${diagnostic.code}]:`, diagnostic.message);
    return res.status(diagnostic.statusCode).json({
      success: false,
      message:
        diagnostic.statusCode === 503
          ? diagnostic.message
          : 'Unable to complete registration. Please try again later.',
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

/**
 * POST /api/auth/login
 * Authenticates user credentials and sets an HTTP-only JWT cookie.
 */
export async function login(req, res) {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;

  if (!isValidEmail(email) || typeof password !== 'string' || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid email and password.',
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'replace_with_a_long_random_secret') {
    console.error('JWT_SECRET is not configured.');
    return res.status(500).json({
      success: false,
      message: 'Server authentication configuration error.',
    });
  }

  try {
    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, password_hash FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const user = rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = jwt.sign(
      { userId: user.user_id, email: user.email },
      secret,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Login error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to log in right now. Please try again later.',
    });
  }
}

/**
 * POST /api/auth/logout
 * Clears the HTTP-only authentication cookie.
 */
export function logout(req, res) {
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated candidate's basic user info.
 */
export async function getCurrentUser(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, created_at FROM users WHERE user_id = ?',
      [req.user.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const user = rows[0];
    return res.status(200).json({
      success: true,
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        email: user.email,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error('Get current user error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to verify current session.',
    });
  }
}
