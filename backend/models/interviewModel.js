import pool from '../config/db.js';
import { parseJsonColumn } from '../utils/validation.js';

function formatQuestion(row) {
  if (!row) return null;
  return {
    questionId: row.question_id,
    interviewId: row.interview_id,
    parentQuestionId: row.parent_question_id,
    questionText: row.question_text,
    category: row.category,
    topic: row.topic,
    difficulty: row.difficulty,
    expectedConcepts: parseJsonColumn(row.expected_concepts_json, []),
    evaluationCriteria: parseJsonColumn(row.evaluation_criteria_json, []),
    suggestedTimeSeconds: row.suggested_time_seconds,
    isFollowUp: Boolean(row.is_follow_up),
    questionOrder: row.question_order,
    createdAt: row.created_at,
  };
}

function formatInterview(row) {
  if (!row) return null;
  return {
    interviewId: row.interview_id,
    userId: row.user_id,
    jobRole: row.job_role,
    experienceLevel: row.experience_level,
    difficulty: row.difficulty,
    interviewType: row.interview_type,
    totalQuestions: row.total_questions,
    durationMinutes: row.duration_minutes,
    focusTopics: row.focus_topics || '',
    useResumeContext: Boolean(row.use_resume ?? row.use_resume_context),
    useJobDescription: Boolean(row.use_job_description),
    jobDescriptionText: row.job_description ?? row.job_description_text ?? '',
    status: row.status === 'in_progress' ? 'ongoing' : row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

/**
 * Fetches candidate resume text, latest resume analysis, and latest job match if available.
 */
export async function getCandidateContext(userId) {
  const [resumes] = await pool.query(
    `SELECT resume_id, original_filename, extracted_text
     FROM resumes
     WHERE user_id = ?
     ORDER BY uploaded_at DESC
     LIMIT 1`,
    [userId]
  );

  if (resumes.length === 0) {
    return { resume: null, analysis: null, latestJobMatch: null };
  }

  const resume = resumes[0];
  const [analyses] = await pool.query(
    `SELECT professional_summary, skills_json, education_json, experience_json, projects_json
     FROM resume_analyses
     WHERE resume_id = ?
     ORDER BY created_at DESC
     LIMIT 1`,
    [resume.resume_id]
  );

  const [matches] = await pool.query(
    `SELECT job_title, job_description
     FROM job_matches
     WHERE resume_id = ?
     ORDER BY created_at DESC
     LIMIT 1`,
    [resume.resume_id]
  );

  return {
    resume: {
      resumeId: resume.resume_id,
      originalFilename: resume.original_filename,
      extractedText: resume.extracted_text,
    },
    analysis: analyses[0] || null,
    latestJobMatch: matches[0] || null,
  };
}

/**
 * Creates a new interview and inserts its generated initial questions inside a transaction.
 */
export async function createInterviewWithQuestions(userId, config, generatedQuestions) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [interviewResult] = await connection.query(
      `INSERT INTO interviews (
         user_id, job_role, experience_level, difficulty, interview_type,
         total_questions, duration_minutes, focus_topics,
         use_resume, use_job_description, job_description, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_progress')`,
      [
        userId,
        config.jobRole,
        config.experienceLevel,
        config.difficulty,
        config.interviewType,
        config.totalQuestions,
        config.durationMinutes,
        config.focusTopics || null,
        config.useResumeContext ? 1 : 0,
        config.useJobDescription ? 1 : 0,
        config.jobDescriptionText || null,
      ]
    );

    const interviewId = interviewResult.insertId;

    for (let i = 0; i < generatedQuestions.length; i += 1) {
      const q = generatedQuestions[i];
      await connection.query(
        `INSERT INTO questions (
           interview_id, parent_question_id, question_text, category, topic,
           difficulty, expected_concepts_json, evaluation_criteria_json,
           suggested_time_seconds, is_follow_up, question_order
         ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          interviewId,
          q.questionText,
          q.category,
          q.topic,
          q.difficulty,
          JSON.stringify(q.expectedConcepts || []),
          JSON.stringify(q.evaluationCriteria || []),
          q.suggestedTimeSeconds || 180,
          i + 1,
        ]
      );
    }

    await connection.commit();
    return interviewId;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Fetches an interview owned by the given user. Returns null if not found or not owned.
 */
export async function getInterviewByIdForUser(interviewId, userId) {
  const [rows] = await pool.query(
    `SELECT * FROM interviews WHERE interview_id = ? AND user_id = ?`,
    [interviewId, userId]
  );
  return rows.length > 0 ? formatInterview(rows[0]) : null;
}

/**
 * Fetches all questions for an interview ordered by question_order.
 */
export async function getQuestionsByInterviewId(interviewId) {
  const [rows] = await pool.query(
    `SELECT * FROM questions
     WHERE interview_id = ?
     ORDER BY question_order ASC, question_id ASC`,
    [interviewId]
  );
  return rows.map(formatQuestion);
}

/**
 * Fetches a single question belonging to an interview.
 */
export async function getQuestionById(questionId, interviewId) {
  const [rows] = await pool.query(
    `SELECT * FROM questions WHERE question_id = ? AND interview_id = ?`,
    [questionId, interviewId]
  );
  return rows.length > 0 ? formatQuestion(rows[0]) : null;
}

/**
 * Counts how many follow-up questions already exist for a parent main question.
 */
export async function countFollowUpsForParent(interviewId, parentQuestionId) {
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS cnt
     FROM questions
     WHERE interview_id = ? AND parent_question_id = ? AND is_follow_up = 1`,
    [interviewId, parentQuestionId]
  );
  return Number(rows[0]?.cnt || 0);
}

/**
 * Inserts an adaptive follow-up question right after the current question_order.
 */
export async function insertFollowUpQuestion(interviewId, parentQuestionId, afterOrder, questionData) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Shift subsequent questions down by 1 so the follow-up appears immediately next
    await connection.query(
      `UPDATE questions
       SET question_order = question_order + 1
       WHERE interview_id = ? AND question_order > ?`,
      [interviewId, afterOrder]
    );

    const [insertResult] = await connection.query(
      `INSERT INTO questions (
         interview_id, parent_question_id, question_text, category, topic,
         difficulty, expected_concepts_json, evaluation_criteria_json,
         suggested_time_seconds, is_follow_up, question_order
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        interviewId,
        parentQuestionId,
        questionData.questionText,
        questionData.category,
        questionData.topic,
        questionData.difficulty,
        JSON.stringify(questionData.expectedConcepts || []),
        JSON.stringify(questionData.evaluationCriteria || []),
        questionData.suggestedTimeSeconds || 120,
        afterOrder + 1,
      ]
    );

    await connection.commit();
    return insertResult.insertId;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Saves a candidate's answer for a question. Unique constraint prevents duplicates.
 */
export async function createAnswer({
  questionId,
  interviewId,
  userId,
  answerText,
  responseTimeSeconds,
}) {
  const [result] = await pool.query(
    `INSERT INTO answers (question_id, interview_id, user_id, answer_text, response_time_seconds)
     VALUES (?, ?, ?, ?, ?)`,
    [questionId, interviewId, userId, answerText, responseTimeSeconds]
  );

  const [rows] = await pool.query(
    `SELECT * FROM answers WHERE answer_id = ?`,
    [result.insertId]
  );

  const row = rows[0];
  return {
    answerId: row.answer_id,
    questionId: row.question_id,
    interviewId: row.interview_id,
    userId: row.user_id,
    answerText: row.answer_text,
    responseTimeSeconds: row.response_time_seconds,
    submittedAt: row.submitted_at,
  };
}

/**
 * Fetches all answers for an interview.
 */
export async function getAnswersByInterviewId(interviewId) {
  const [rows] = await pool.query(
    `SELECT * FROM answers WHERE interview_id = ? ORDER BY submitted_at ASC`,
    [interviewId]
  );
  return rows.map((row) => ({
    answerId: row.answer_id,
    questionId: row.question_id,
    interviewId: row.interview_id,
    userId: row.user_id,
    answerText: row.answer_text,
    responseTimeSeconds: row.response_time_seconds,
    submittedAt: row.submitted_at,
  }));
}

/**
 * Fetches a single answer owned by the user for a given interview & question.
 */
export async function getAnswerByQuestionId(questionId, interviewId, userId) {
  const [rows] = await pool.query(
    `SELECT * FROM answers
     WHERE question_id = ? AND interview_id = ? AND user_id = ?`,
    [questionId, interviewId, userId]
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    answerId: row.answer_id,
    questionId: row.question_id,
    interviewId: row.interview_id,
    userId: row.user_id,
    answerText: row.answer_text,
    responseTimeSeconds: row.response_time_seconds,
    submittedAt: row.submitted_at,
  };
}

/**
 * Marks an interview as completed.
 */
export async function markInterviewCompleted(interviewId, userId) {
  await pool.query(
    `UPDATE interviews
     SET status = 'completed', completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)
     WHERE interview_id = ? AND user_id = ?`,
    [interviewId, userId]
  );
  return getInterviewByIdForUser(interviewId, userId);
}

/**
 * Lists recent interviews and aggregate stats for the candidate dashboard.
 */
export async function getInterviewDashboardSummary(userId) {
  const [interviews] = await pool.query(
    `SELECT
       i.*,
       COUNT(DISTINCT a.answer_id) AS answered_count,
       ROUND(AVG(e.overall_score), 1) AS average_score
     FROM interviews i
     LEFT JOIN answers a ON a.interview_id = i.interview_id
     LEFT JOIN evaluations e ON e.answer_id = a.answer_id
     WHERE i.user_id = ?
     GROUP BY i.interview_id
     ORDER BY i.created_at DESC
     LIMIT 15`,
    [userId]
  );

  const formatted = interviews.map((row) => ({
    ...formatInterview(row),
    answeredCount: Number(row.answered_count || 0),
    averageScore: row.average_score !== null ? Number(row.average_score) : null,
  }));

  const completedCount = formatted.filter((i) => i.status === 'completed').length;
  const ongoingCount = formatted.filter((i) => i.status === 'ongoing').length;
  const scoredInterviews = formatted.filter((i) => i.averageScore !== null);
  const overallAverageScore =
    scoredInterviews.length > 0
      ? Math.round(
          (scoredInterviews.reduce((sum, item) => sum + item.averageScore, 0) /
            scoredInterviews.length) *
            10
        ) / 10
      : null;

  return {
    interviews: formatted,
    stats: {
      totalInterviews: formatted.length,
      completedInterviews: completedCount,
      ongoingInterviews: ongoingCount,
      averageScore: overallAverageScore,
    },
  };
}
