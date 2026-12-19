import bcrypt from 'bcrypt';
import fs from 'fs/promises';
import pool, { classifyDbError } from '../config/db.js';
import { AUTH_COOKIE_NAME } from '../middleware/authMiddleware.js';
import { validatePasswordStrength } from '../utils/validation.js';
import { updateProfile as updateProfileController } from './profileController.js';
import {
  DEFAULT_NOTIFICATIONS,
  getOrCreateUserSettings,
  updateUserSettings,
  getAccountAndDataSummary,
  exportCandidateData,
} from '../models/settingsModel.js';

const SALT_ROUNDS = 12;
const ALLOWED_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const ALLOWED_INTERVIEW_TYPES = [
  'Technical Interview',
  'HR Interview',
  'Coding Interview',
  'Project-Based Interview',
  'Mixed Interview',
];
const ALLOWED_QUESTION_COUNTS = [5, 10, 15, 20];
const ALLOWED_THEMES = ['light', 'dark', 'system'];
const ALLOWED_LANGUAGES = ['en-US', 'en-IN', 'en-GB'];

function handleError(res, error, fallbackMessage) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }
  if (error.code && String(error.code).startsWith('ER_')) {
    const diagnostic = classifyDbError(error);
    return res.status(diagnostic.statusCode).json({
      success: false,
      message: diagnostic.message,
    });
  }
  console.error('Settings controller error:', error.message);
  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
}

function validateAndMergeSettings(current, body) {
  const preferredDifficulty = body.preferredDifficulty ?? current.preferredDifficulty;
  if (!ALLOWED_DIFFICULTIES.includes(preferredDifficulty)) {
    const err = new Error('Preferred difficulty must be Easy, Medium, or Hard.');
    err.statusCode = 400;
    throw err;
  }

  const preferredInterviewType =
    typeof body.preferredInterviewType === 'string'
      ? body.preferredInterviewType.trim()
      : current.preferredInterviewType;
  if (!ALLOWED_INTERVIEW_TYPES.includes(preferredInterviewType)) {
    const err = new Error('Invalid preferred interview type.');
    err.statusCode = 400;
    throw err;
  }

  const preferredQuestionCount = Number(
    body.preferredQuestionCount ?? current.preferredQuestionCount
  );
  if (!ALLOWED_QUESTION_COUNTS.includes(preferredQuestionCount)) {
    const err = new Error('Preferred question count must be 5, 10, 15, or 20.');
    err.statusCode = 400;
    throw err;
  }

  const preferredDuration = Number(
    body.preferredDuration ?? current.preferredDuration
  );
  if (
    !Number.isInteger(preferredDuration) ||
    preferredDuration < 5 ||
    preferredDuration > 180
  ) {
    const err = new Error('Default interview duration must be between 5 and 180 minutes.');
    err.statusCode = 400;
    throw err;
  }

  const preferredJobRole =
    typeof body.preferredJobRole === 'string'
      ? body.preferredJobRole.trim()
      : current.preferredJobRole;
  if (!preferredJobRole || preferredJobRole.length < 2) {
    const err = new Error('Preferred job role must be at least 2 characters long.');
    err.statusCode = 400;
    throw err;
  }

  const speechLanguage = body.speechLanguage ?? current.speechLanguage;
  if (!ALLOWED_LANGUAGES.includes(speechLanguage)) {
    const err = new Error('Unsupported speech language selection.');
    err.statusCode = 400;
    throw err;
  }

  const speechRate = Number(body.speechRate ?? current.speechRate);
  if (!Number.isFinite(speechRate) || speechRate < 0.5 || speechRate > 2.0) {
    const err = new Error('Speech playback speed must be between 0.5 and 2.0.');
    err.statusCode = 400;
    throw err;
  }

  const theme = body.theme ?? current.theme;
  if (!ALLOWED_THEMES.includes(theme)) {
    const err = new Error('Theme must be light, dark, or system.');
    err.statusCode = 400;
    throw err;
  }

  const notifBody = body.notificationPreferences || {};
  const notificationPreferences = {
    interviewCompletion: Boolean(
      notifBody.interviewCompletion ??
        current.notificationPreferences?.interviewCompletion ??
        DEFAULT_NOTIFICATIONS.interviewCompletion
    ),
    performanceReports: Boolean(
      notifBody.performanceReports ??
        current.notificationPreferences?.performanceReports ??
        DEFAULT_NOTIFICATIONS.performanceReports
    ),
    roadmapReminders: Boolean(
      notifBody.roadmapReminders ??
        current.notificationPreferences?.roadmapReminders ??
        DEFAULT_NOTIFICATIONS.roadmapReminders
    ),
    productUpdates: Boolean(
      notifBody.productUpdates ??
        current.notificationPreferences?.productUpdates ??
        DEFAULT_NOTIFICATIONS.productUpdates
    ),
  };

  return {
    preferredDifficulty,
    preferredInterviewType,
    preferredQuestionCount,
    preferredDuration,
    preferredJobRole,
    enableResumeQuestions: Boolean(
      body.enableResumeQuestions ?? current.enableResumeQuestions
    ),
    enableJdQuestions: Boolean(body.enableJdQuestions ?? current.enableJdQuestions),
    enableFollowUpQuestions: Boolean(
      body.enableFollowUpQuestions ?? current.enableFollowUpQuestions
    ),
    voiceEnabled: Boolean(body.voiceEnabled ?? current.voiceEnabled),
    autoReadQuestions: Boolean(body.autoReadQuestions ?? current.autoReadQuestions),
    enableQuestionReadAloud: Boolean(
      body.enableQuestionReadAloud ?? current.enableQuestionReadAloud
    ),
    speechLanguage,
    preferredVoice:
      typeof body.preferredVoice === 'string'
        ? body.preferredVoice.slice(0, 150)
        : current.preferredVoice,
    speechRate: Math.round(speechRate * 100) / 100,
    manualTypingFallback: Boolean(
      body.manualTypingFallback ?? current.manualTypingFallback
    ),
    theme,
    notificationPreferences,
  };
}

/**
 * GET /api/settings
 * Returns account info, profile, data overview, and saved user settings.
 */
export async function getSettings(req, res) {
  try {
    const [summary, settings] = await Promise.all([
      getAccountAndDataSummary(req.user.userId),
      getOrCreateUserSettings(req.user.userId),
    ]);

    if (!summary) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
    }

    return res.status(200).json({
      success: true,
      ...summary,
      settings,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to load settings.');
  }
}

/**
 * PUT /api/settings
 * Validates and persists all user settings.
 */
export async function updateSettings(req, res) {
  try {
    const current = await getOrCreateUserSettings(req.user.userId);
    const merged = validateAndMergeSettings(current, req.body || {});
    const updated = await updateUserSettings(req.user.userId, merged);

    return res.status(200).json({
      success: true,
      message: 'Settings saved successfully.',
      settings: updated,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to save settings.');
  }
}

/**
 * PUT /api/settings/account
 * Updates permitted account details (candidate full name). Email remains read-only without verification.
 */
export async function updateAccountDetails(req, res) {
  const fullName =
    typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';

  if (!fullName || fullName.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Full name must be at least 2 characters long.',
    });
  }

  try {
    await pool.query(`UPDATE users SET full_name = ? WHERE user_id = ?`, [
      fullName,
      req.user.userId,
    ]);
    const summary = await getAccountAndDataSummary(req.user.userId);
    return res.status(200).json({
      success: true,
      message: 'Account details updated successfully.',
      account: summary.account,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to update account details.');
  }
}

/**
 * PUT /api/settings/profile
 * Delegates to the existing profile controller to keep candidate_profiles consistent.
 */
export async function updateSettingsProfile(req, res) {
  return updateProfileController(req, res);
}

/**
 * GET /api/settings/preferences
 * Returns saved interview & voice preferences.
 */
export async function getPreferences(req, res) {
  try {
    const settings = await getOrCreateUserSettings(req.user.userId);
    return res.status(200).json({
      success: true,
      preferences: settings,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to load preferences.');
  }
}

/**
 * PUT /api/settings/preferences
 * Updates interview & voice preferences.
 */
export async function updatePreferences(req, res) {
  try {
    const current = await getOrCreateUserSettings(req.user.userId);
    const merged = validateAndMergeSettings(current, req.body || {});
    const updated = await updateUserSettings(req.user.userId, merged);
    return res.status(200).json({
      success: true,
      message: 'Preferences updated successfully.',
      preferences: updated,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to update preferences.');
  }
}

/**
 * PUT /api/settings/password
 * Verifies current password via bcrypt and updates to a new hashed password.
 */
export async function changePassword(req, res) {
  const currentPassword = req.body?.currentPassword;
  const newPassword = req.body?.newPassword;
  const confirmNewPassword = req.body?.confirmNewPassword;

  if (typeof currentPassword !== 'string' || !currentPassword) {
    return res.status(400).json({
      success: false,
      message: 'Please enter your current password.',
    });
  }

  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    return res.status(400).json({
      success: false,
      message: strengthError,
    });
  }

  if (newPassword !== confirmNewPassword) {
    return res.status(400).json({
      success: false,
      message: 'New passwords do not match.',
    });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({
      success: false,
      message: 'New password must be different from your current password.',
    });
  }

  try {
    const [rows] = await pool.query(
      `SELECT password_hash FROM users WHERE user_id = ?`,
      [req.user.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const isValid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await pool.query(`UPDATE users SET password_hash = ? WHERE user_id = ?`, [
      newHash,
      req.user.userId,
    ]);

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (error) {
    return handleError(res, error, 'Failed to update password.');
  }
}

/**
 * GET /api/settings/export
 * Downloads the authenticated user's personal data as JSON.
 */
export async function downloadPersonalData(req, res) {
  try {
    const data = await exportCandidateData(req.user.userId);
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="InterviewIQ_Personal_Data_${req.user.userId}.json"`
    );
    return res.status(200).send(JSON.stringify(data, null, 2));
  } catch (error) {
    return handleError(res, error, 'Failed to export personal data.');
  }
}

/**
 * DELETE /api/settings/account
 * Verifies password and explicit confirmation text ('DELETE'), removes uploaded files,
 * deletes the user (cascading all foreign-keyed records), and clears the auth cookie.
 */
export async function deleteAccount(req, res) {
  const password = req.body?.password;
  const confirmation =
    typeof req.body?.confirmation === 'string'
      ? req.body.confirmation.trim()
      : '';

  if (confirmation !== 'DELETE') {
    return res.status(400).json({
      success: false,
      message: 'Please type DELETE to confirm account deletion.',
    });
  }

  if (typeof password !== 'string' || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please enter your password to confirm account deletion.',
    });
  }

  let connection;
  try {
    const [userRows] = await pool.query(
      `SELECT password_hash FROM users WHERE user_id = ?`,
      [req.user.userId]
    );

    if (userRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
    }

    const isValid = await bcrypt.compare(password, userRows[0].password_hash);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Password is incorrect. Account deletion aborted.',
      });
    }

    // Fetch resume file paths before deleting user row
    const [resumes] = await pool.query(
      `SELECT file_path FROM resumes WHERE user_id = ?`,
      [req.user.userId]
    );

    connection = await pool.getConnection();
    await connection.beginTransaction();
    await connection.query(`DELETE FROM users WHERE user_id = ?`, [
      req.user.userId,
    ]);
    await connection.commit();

    // Clean up stored resume PDFs safely
    for (const r of resumes) {
      if (r.file_path) {
        await fs.unlink(r.file_path).catch(() => {});
      }
    }

    const isProduction = process.env.NODE_ENV === 'production';
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
    });

    return res.status(200).json({
      success: true,
      message: 'Your account and associated data have been permanently deleted.',
    });
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    return handleError(res, error, 'Failed to delete account.');
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
