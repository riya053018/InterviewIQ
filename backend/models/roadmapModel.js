import pool from '../config/db.js';
import { parseJsonColumn } from '../utils/validation.js';

function formatTopic(row) {
  return {
    topicId: row.topic_id,
    roadmapId: row.roadmap_id,
    title: row.title,
    whyImportant: row.why_important || '',
    currentWeakness: row.current_weakness || '',
    priority: row.priority,
    learningOrder: row.learning_order,
    practicalExercises: parseJsonColumn(row.practical_exercises_json, []),
    suggestedProjects: parseJsonColumn(row.suggested_projects_json, []),
    estimatedDuration: row.estimated_duration || '',
    status: row.status,
    updatedAt: row.updated_at,
  };
}

export async function getLatestRoadmapForUser(userId) {
  const [roadmaps] = await pool.query(
    `SELECT * FROM learning_roadmaps
     WHERE user_id = ?
     ORDER BY updated_at DESC, roadmap_id DESC
     LIMIT 1`,
    [userId]
  );

  if (roadmaps.length === 0) {
    return null;
  }

  const roadmap = roadmaps[0];
  const [topics] = await pool.query(
    `SELECT * FROM roadmap_topics
     WHERE roadmap_id = ?
     ORDER BY learning_order ASC, topic_id ASC`,
    [roadmap.roadmap_id]
  );

  return {
    roadmapId: roadmap.roadmap_id,
    userId: roadmap.user_id,
    targetRole: roadmap.target_role,
    summary: roadmap.summary || '',
    createdAt: roadmap.created_at,
    updatedAt: roadmap.updated_at,
    topics: topics.map(formatTopic),
  };
}

export async function saveNewRoadmapForUser(userId, { targetRole, summary, topics }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [roadmapRes] = await connection.query(
      `INSERT INTO learning_roadmaps (user_id, target_role, summary)
       VALUES (?, ?, ?)`,
      [userId, targetRole, summary]
    );
    const roadmapId = roadmapRes.insertId;

    for (let i = 0; i < topics.length; i += 1) {
      const t = topics[i];
      await connection.query(
        `INSERT INTO roadmap_topics (
           roadmap_id, title, why_important, current_weakness, priority,
           learning_order, practical_exercises_json, suggested_projects_json,
           estimated_duration, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_started')`,
        [
          roadmapId,
          t.title,
          t.whyImportant,
          t.currentWeakness,
          t.priority,
          t.learningOrder || i + 1,
          JSON.stringify(t.practicalExercises || []),
          JSON.stringify(t.suggestedProjects || []),
          t.estimatedDuration || '1 week',
        ]
      );
    }

    await connection.commit();
    return getLatestRoadmapForUser(userId);
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

export async function updateTopicStatusForUser(topicId, userId, status) {
  const [rows] = await pool.query(
    `SELECT rt.topic_id
     FROM roadmap_topics rt
     INNER JOIN learning_roadmaps lr ON lr.roadmap_id = rt.roadmap_id
     WHERE rt.topic_id = ? AND lr.user_id = ?`,
    [topicId, userId]
  );

  if (rows.length === 0) {
    return null;
  }

  await pool.query(
    `UPDATE roadmap_topics SET status = ? WHERE topic_id = ?`,
    [status, topicId]
  );

  const [updated] = await pool.query(
    `SELECT * FROM roadmap_topics WHERE topic_id = ?`,
    [topicId]
  );
  return formatTopic(updated[0]);
}

/**
 * Gathers weak areas, study topics, and recent target role for roadmap generation.
 */
export async function getRoadmapInputContext(userId) {
  const [profileRows] = await pool.query(
    `SELECT career_interests, technical_skills, experience_level
     FROM candidate_profiles
     WHERE user_id = ?`,
    [userId]
  );

  const [recentInterviews] = await pool.query(
    `SELECT job_role, difficulty, interview_type
     FROM interviews
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 3`,
    [userId]
  );

  const [evalRows] = await pool.query(
    `SELECT
       e.overall_score,
       e.technical_accuracy,
       e.communication_clarity,
       e.weaknesses_json,
       e.study_topics_json,
       q.topic,
       q.category
     FROM evaluations e
     INNER JOIN answers a ON a.answer_id = e.answer_id
     INNER JOIN questions q ON q.question_id = a.question_id
     WHERE a.user_id = ?
     ORDER BY e.created_at DESC
     LIMIT 20`,
    [userId]
  );

  const [resumeRows] = await pool.query(
    `SELECT ra.weaknesses_json, ra.suggested_roles_json
     FROM resume_analyses ra
     INNER JOIN resumes r ON r.resume_id = ra.resume_id
     WHERE r.user_id = ?
     ORDER BY ra.created_at DESC
     LIMIT 1`,
    [userId]
  );

  return {
    profile: profileRows[0] || null,
    recentInterviews,
    evaluations: evalRows.map((e) => ({
      overallScore: Number(e.overall_score),
      technicalAccuracy: Number(e.technical_accuracy),
      communicationClarity: Number(e.communication_clarity),
      topic: e.topic,
      category: e.category,
      weaknesses: parseJsonColumn(e.weaknesses_json, []),
      studyTopics: parseJsonColumn(e.study_topics_json, []),
    })),
    resumeWeaknesses: resumeRows[0]
      ? parseJsonColumn(resumeRows[0].weaknesses_json, {})
      : null,
  };
}
