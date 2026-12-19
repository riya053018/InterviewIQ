import pool from '../config/db.js';
import { parseJsonColumn } from '../utils/validation.js';

function formatEvaluation(row) {
  if (!row) return null;
  return {
    evaluationId: row.evaluation_id,
    answerId: row.answer_id,
    technicalAccuracy: Number(row.technical_accuracy),
    conceptualUnderstanding: Number(row.conceptual_understanding),
    relevance: Number(row.relevance),
    communicationClarity: Number(row.communication_clarity),
    completeness: Number(row.completeness),
    overallScore: Number(row.overall_score),
    strengths: parseJsonColumn(row.strengths_json, []),
    weaknesses: parseJsonColumn(row.weaknesses_json, []),
    incorrectConcepts: parseJsonColumn(row.incorrect_concepts_json, []),
    improvementSuggestions: parseJsonColumn(row.improvement_suggestions_json, []),
    sampleAnswer: row.sample_answer || '',
    studyTopics: parseJsonColumn(row.study_topics_json, []),
    createdAt: row.created_at,
  };
}

/**
 * Retrieves an existing evaluation for an answer if already evaluated.
 */
export async function getEvaluationByAnswerId(answerId) {
  const [rows] = await pool.query(
    `SELECT * FROM evaluations WHERE answer_id = ?`,
    [answerId]
  );
  return rows.length > 0 ? formatEvaluation(rows[0]) : null;
}

/**
 * Saves an evaluation for an answer. Uses a transaction to ensure atomic persistence.
 */
export async function createEvaluation(answerId, evalData) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO evaluations (
         answer_id, technical_accuracy, conceptual_understanding,
         relevance, communication_clarity, completeness, overall_score,
         strengths_json, weaknesses_json, incorrect_concepts_json,
         improvement_suggestions_json, sample_answer, study_topics_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        answerId,
        evalData.technicalAccuracy,
        evalData.conceptualUnderstanding,
        evalData.relevance,
        evalData.communicationClarity,
        evalData.completeness,
        evalData.overallScore,
        JSON.stringify(evalData.strengths || []),
        JSON.stringify(evalData.weaknesses || []),
        JSON.stringify(evalData.incorrectConcepts || []),
        JSON.stringify(evalData.improvementSuggestions || []),
        evalData.sampleAnswer || '',
        JSON.stringify(evalData.studyTopics || []),
      ]
    );

    const [rows] = await connection.query(
      `SELECT * FROM evaluations WHERE evaluation_id = ?`,
      [result.insertId]
    );

    await connection.commit();
    return formatEvaluation(rows[0]);
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Fetches all evaluations for an interview joined with their answer's question_id.
 */
export async function getEvaluationsByInterviewId(interviewId) {
  const [rows] = await pool.query(
    `SELECT e.*, a.question_id
     FROM evaluations e
     INNER JOIN answers a ON a.answer_id = e.answer_id
     WHERE a.interview_id = ?
     ORDER BY e.created_at ASC`,
    [interviewId]
  );

  return rows.map((row) => ({
    ...formatEvaluation(row),
    questionId: row.question_id,
  }));
}
