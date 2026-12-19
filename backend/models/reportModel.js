import pool from '../config/db.js';
import { parseJsonColumn } from '../utils/validation.js';

function formatReport(row) {
  if (!row) return null;
  return {
    reportId: row.report_id,
    interviewId: row.interview_id,
    userId: row.user_id,
    overallScore: Number(row.overall_score),
    performanceGrade: row.performance_grade,
    overallAssessment: row.overall_assessment || '',
    strongestAreas: parseJsonColumn(row.strongest_areas_json, []),
    weakestAreas: parseJsonColumn(row.weakest_areas_json, []),
    communicationAssessment: row.communication_assessment || '',
    technicalReadiness: row.technical_readiness || '',
    recommendations: parseJsonColumn(row.recommendations_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getSavedReport(interviewId, userId) {
  const [rows] = await pool.query(
    `SELECT * FROM interview_reports WHERE interview_id = ? AND user_id = ?`,
    [interviewId, userId]
  );
  return rows.length > 0 ? formatReport(rows[0]) : null;
}

export async function upsertInterviewReport(interviewId, userId, reportData) {
  await pool.query(
    `INSERT INTO interview_reports (
       interview_id, user_id, overall_score, performance_grade,
       overall_assessment, strongest_areas_json, weakest_areas_json,
       communication_assessment, technical_readiness, recommendations_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       overall_score = VALUES(overall_score),
       performance_grade = VALUES(performance_grade),
       overall_assessment = VALUES(overall_assessment),
       strongest_areas_json = VALUES(strongest_areas_json),
       weakest_areas_json = VALUES(weakest_areas_json),
       communication_assessment = VALUES(communication_assessment),
       technical_readiness = VALUES(technical_readiness),
       recommendations_json = VALUES(recommendations_json)`,
    [
      interviewId,
      userId,
      reportData.overallScore,
      reportData.performanceGrade,
      reportData.overallAssessment,
      JSON.stringify(reportData.strongestAreas || []),
      JSON.stringify(reportData.weakestAreas || []),
      reportData.communicationAssessment,
      reportData.technicalReadiness,
      JSON.stringify(reportData.recommendations || []),
    ]
  );

  return getSavedReport(interviewId, userId);
}

/**
 * Fetches candidate's interview history with optional search, filters, and sorting.
 */
export async function getInterviewHistoryForUser(
  userId,
  { search = '', difficulty = '', interviewType = '', sortBy = 'date_desc' } = {}
) {
  const conditions = ['i.user_id = ?'];
  const params = [userId];

  if (search.trim()) {
    conditions.push('i.job_role LIKE ?');
    params.push(`%${search.trim()}%`);
  }
  if (difficulty.trim()) {
    conditions.push('i.difficulty = ?');
    params.push(difficulty.trim());
  }
  if (interviewType.trim()) {
    conditions.push('i.interview_type = ?');
    params.push(interviewType.trim());
  }

  let orderClause = 'i.created_at DESC';
  if (sortBy === 'date_asc') orderClause = 'i.created_at ASC';
  else if (sortBy === 'score_desc') orderClause = 'COALESCE(average_score, -1) DESC, i.created_at DESC';
  else if (sortBy === 'score_asc') orderClause = 'COALESCE(average_score, 999) ASC, i.created_at DESC';

  const [rows] = await pool.query(
    `SELECT
       i.interview_id,
       i.job_role,
       i.experience_level,
       i.difficulty,
       i.interview_type,
       i.total_questions,
       i.duration_minutes,
       i.status,
       i.started_at,
       i.completed_at,
       i.created_at,
       COUNT(DISTINCT a.answer_id) AS answered_count,
       COUNT(DISTINCT e.evaluation_id) AS evaluated_count,
       ROUND(AVG(e.overall_score), 1) AS average_score
     FROM interviews i
     LEFT JOIN answers a ON a.interview_id = i.interview_id
     LEFT JOIN evaluations e ON e.answer_id = a.answer_id
     WHERE ${conditions.join(' AND ')}
     GROUP BY i.interview_id
     ORDER BY ${orderClause}`,
    params
  );

  return rows.map((r) => ({
    interviewId: r.interview_id,
    jobRole: r.job_role,
    experienceLevel: r.experience_level,
    difficulty: r.difficulty,
    interviewType: r.interview_type,
    totalQuestions: r.total_questions,
    durationMinutes: r.duration_minutes,
    status: r.status === 'in_progress' ? 'ongoing' : r.status,
    answeredCount: Number(r.answered_count || 0),
    evaluatedCount: Number(r.evaluated_count || 0),
    averageScore: r.average_score !== null ? Number(r.average_score) : null,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    createdAt: r.created_at,
  }));
}

/**
 * Computes performance analytics across all completed interviews for a candidate.
 */
export async function getPerformanceAnalyticsForUser(userId) {
  const [rows] = await pool.query(
    `SELECT
       i.interview_id,
       i.job_role,
       i.difficulty,
       i.interview_type,
       COALESCE(i.completed_at, i.created_at) AS session_date,
       ROUND(AVG(e.overall_score), 1) AS overall_score,
       ROUND(AVG(e.technical_accuracy), 1) AS technical_accuracy,
       ROUND(AVG(e.conceptual_understanding), 1) AS conceptual_understanding,
       ROUND(AVG(e.relevance), 1) AS relevance,
       ROUND(AVG(e.communication_clarity), 1) AS communication_clarity,
       ROUND(AVG(e.completeness), 1) AS completeness
     FROM interviews i
     INNER JOIN answers a ON a.interview_id = i.interview_id
     INNER JOIN evaluations e ON e.answer_id = a.answer_id
     WHERE i.user_id = ? AND i.status = 'completed'
     GROUP BY i.interview_id
     ORDER BY session_date ASC`,
    [userId]
  );

  const sessions = rows.map((r, idx) => ({
    sessionNumber: idx + 1,
    interviewId: r.interview_id,
    jobRole: r.job_role,
    difficulty: r.difficulty,
    interviewType: r.interview_type,
    date: r.session_date,
    overallScore: Number(r.overall_score),
    technicalAccuracy: Number(r.technical_accuracy),
    conceptualUnderstanding: Number(r.conceptual_understanding),
    relevance: Number(r.relevance),
    communicationClarity: Number(r.communication_clarity),
    completeness: Number(r.completeness),
  }));

  const totalCompleted = sessions.length;
  if (totalCompleted === 0) {
    return {
      summary: {
        totalCompleted: 0,
        averageScore: null,
        highestScore: null,
        lowestScore: null,
        improvementPercentage: null,
      },
      trends: [],
    };
  }

  const scores = sessions.map((s) => s.overallScore);
  const averageScore =
    Math.round((scores.reduce((sum, s) => sum + s, 0) / scores.length) * 10) / 10;
  const highestScore = Math.max(...scores);
  const lowestScore = Math.min(...scores);

  // Only compute improvement percentage when there are at least 2 completed sessions
  let improvementPercentage = null;
  if (totalCompleted >= 2) {
    const first = scores[0];
    const latest = scores[scores.length - 1];
    improvementPercentage =
      first > 0
        ? Math.round(((latest - first) / first) * 1000) / 10
        : Math.round((latest - first) * 10) / 10;
  }

  return {
    summary: {
      totalCompleted,
      averageScore,
      highestScore,
      lowestScore,
      improvementPercentage,
    },
    trends: sessions,
  };
}
