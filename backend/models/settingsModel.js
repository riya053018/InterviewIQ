import pool from '../config/db.js';
import { parseJsonColumn } from '../utils/validation.js';

export const DEFAULT_NOTIFICATIONS = {
  interviewCompletion: true,
  performanceReports: true,
  roadmapReminders: true,
  productUpdates: false,
};

function formatSettingsRow(row) {
  const notifications = parseJsonColumn(
    row.notification_preferences,
    DEFAULT_NOTIFICATIONS
  );

  return {
    settingId: row.setting_id,
    userId: row.user_id,
    preferredDifficulty: row.preferred_difficulty,
    preferredInterviewType: row.preferred_interview_type,
    preferredQuestionCount: Number(row.preferred_question_count),
    preferredDuration: Number(row.preferred_duration),
    preferredJobRole: row.preferred_job_role,
    enableResumeQuestions: Boolean(row.enable_resume_questions),
    enableJdQuestions: Boolean(row.enable_jd_questions),
    enableFollowUpQuestions: Boolean(row.enable_follow_up_questions),
    voiceEnabled: Boolean(row.voice_enabled),
    autoReadQuestions: Boolean(row.auto_read_questions),
    enableQuestionReadAloud: Boolean(
      row.read_aloud_enabled ?? row.enable_question_read_aloud ?? 1
    ),
    speechLanguage: row.speech_language || 'en-US',
    preferredVoice: row.preferred_voice || '',
    speechRate: Number(row.speech_rate || 1.0),
    manualTypingFallback: Boolean(
      row.manual_text_fallback ?? row.manual_typing_fallback ?? 1
    ),
    theme: row.theme || 'light',
    notificationPreferences: {
      ...DEFAULT_NOTIFICATIONS,
      ...notifications,
    },
    updatedAt: row.updated_at,
  };
}

/**
 * Ensures a default settings row exists for the user and returns it.
 */
export async function getOrCreateUserSettings(userId) {
  await pool.query(
    `INSERT IGNORE INTO user_settings (user_id, notification_preferences)
     VALUES (?, ?)`,
    [userId, JSON.stringify(DEFAULT_NOTIFICATIONS)]
  );

  const [rows] = await pool.query(
    `SELECT * FROM user_settings WHERE user_id = ?`,
    [userId]
  );

  return formatSettingsRow(rows[0]);
}

/**
 * Updates user settings and returns the updated record.
 */
export async function updateUserSettings(userId, data) {
  await getOrCreateUserSettings(userId);

  await pool.query(
    `UPDATE user_settings
     SET
       preferred_difficulty = ?,
       preferred_interview_type = ?,
       preferred_question_count = ?,
       preferred_duration = ?,
       preferred_job_role = ?,
       enable_resume_questions = ?,
       enable_jd_questions = ?,
       enable_follow_up_questions = ?,
       voice_enabled = ?,
       auto_read_questions = ?,
       read_aloud_enabled = ?,
       speech_language = ?,
       preferred_voice = ?,
       speech_rate = ?,
       manual_text_fallback = ?,
       theme = ?,
       notification_preferences = ?
     WHERE user_id = ?`,
    [
      data.preferredDifficulty,
      data.preferredInterviewType,
      data.preferredQuestionCount,
      data.preferredDuration,
      data.preferredJobRole,
      data.enableResumeQuestions ? 1 : 0,
      data.enableJdQuestions ? 1 : 0,
      data.enableFollowUpQuestions ? 1 : 0,
      data.voiceEnabled ? 1 : 0,
      data.autoReadQuestions ? 1 : 0,
      data.enableQuestionReadAloud ? 1 : 0,
      data.speechLanguage,
      data.preferredVoice,
      data.speechRate,
      data.manualTypingFallback ? 1 : 0,
      data.theme,
      JSON.stringify(data.notificationPreferences),
      userId,
    ]
  );

  return getOrCreateUserSettings(userId);
}

/**
 * Fetches account metadata, profile fields, and stored data overview counts.
 */
export async function getAccountAndDataSummary(userId) {
  const [userRows] = await pool.query(
    `SELECT u.user_id, u.full_name, u.email, u.created_at,
            p.phone, p.education, p.college, p.degree, p.specialization,
            p.graduation_year, p.experience_level, p.technical_skills, p.career_interests
     FROM users u
     LEFT JOIN candidate_profiles p ON p.user_id = u.user_id
     WHERE u.user_id = ?`,
    [userId]
  );

  if (userRows.length === 0) return null;
  const u = userRows[0];

  const [[resumeCountRow]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM resumes WHERE user_id = ?`,
    [userId]
  );
  const [[interviewCountRow]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM interviews WHERE user_id = ?`,
    [userId]
  );
  const [[reportCountRow]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM interview_reports WHERE user_id = ?`,
    [userId]
  );

  return {
    account: {
      userId: u.user_id,
      fullName: u.full_name || '',
      email: u.email || '',
      createdAt: u.created_at,
      status: 'Active',
    },
    profile: {
      fullName: u.full_name || '',
      email: u.email || '',
      phone: u.phone || '',
      education: u.education || '',
      college: u.college || '',
      degree: u.degree || '',
      specialization: u.specialization || '',
      graduationYear: u.graduation_year || '',
      experienceLevel: u.experience_level || '',
      technicalSkills: u.technical_skills || '',
      careerInterests: u.career_interests || '',
    },
    dataOverview: {
      resumesCount: Number(resumeCountRow?.cnt || 0),
      interviewsCount: Number(interviewCountRow?.cnt || 0),
      reportsCount: Number(reportCountRow?.cnt || 0),
    },
  };
}

/**
 * Exports all candidate-owned data for download.
 */
export async function exportCandidateData(userId) {
  const summary = await getAccountAndDataSummary(userId);
  if (!summary) return null;

  const settings = await getOrCreateUserSettings(userId);

  const [interviews] = await pool.query(
    `SELECT interview_id, job_role, experience_level, difficulty, interview_type,
            total_questions, duration_minutes, status, started_at, completed_at
     FROM interviews
     WHERE user_id = ?
     ORDER BY created_at DESC`,
    [userId]
  );

  const [reports] = await pool.query(
    `SELECT interview_id, overall_score, performance_grade, overall_assessment, created_at
     FROM interview_reports
     WHERE user_id = ?
     ORDER BY created_at DESC`,
    [userId]
  );

  return {
    exportedAt: new Date().toISOString(),
    account: summary.account,
    profile: summary.profile,
    settings,
    interviews,
    reports,
  };
}
