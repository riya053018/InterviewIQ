import pool, { classifyDbError } from '../config/db.js';
import { getOrGenerateInterviewReport } from '../services/reportService.js';
import { streamInterviewReportPdf } from '../services/pdfReportService.js';
import {
  getInterviewHistoryForUser,
  getPerformanceAnalyticsForUser,
} from '../models/reportModel.js';
import { getOrGenerateRoadmap } from '../services/roadmapService.js';
import { updateTopicStatusForUser } from '../models/roadmapModel.js';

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
  console.error('Report/Roadmap controller error:', error.message);
  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
}

function parsePositiveId(raw, label) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error(`Invalid ${label}.`);
    err.statusCode = 400;
    throw err;
  }
  return id;
}

export async function getInterviewReport(req, res) {
  try {
    const interviewId = parsePositiveId(req.params.interviewId, 'interview ID');
    const data = await getOrGenerateInterviewReport(interviewId, req.user.userId);
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return handleError(res, error, 'Failed to load interview report.');
  }
}

export async function regenerateInterviewReport(req, res) {
  try {
    const interviewId = parsePositiveId(req.params.interviewId, 'interview ID');
    const data = await getOrGenerateInterviewReport(interviewId, req.user.userId, {
      forceRegenerate: true,
    });
    return res.status(200).json({
      success: true,
      message: 'Interview report regenerated successfully.',
      ...data,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to regenerate interview report.');
  }
}

export async function downloadInterviewReportPdf(req, res) {
  try {
    const interviewId = parsePositiveId(req.params.interviewId, 'interview ID');
    const reportData = await getOrGenerateInterviewReport(interviewId, req.user.userId);

    const [userRows] = await pool.query(
      'SELECT full_name, email FROM users WHERE user_id = ?',
      [req.user.userId]
    );
    const candidate = {
      fullName: userRows[0]?.full_name || 'Candidate',
      email: userRows[0]?.email || req.user.email,
    };

    streamInterviewReportPdf(res, { candidate, reportData });
  } catch (error) {
    if (!res.headersSent) {
      return handleError(res, error, 'Failed to generate PDF report.');
    }
  }
}

export async function getInterviewHistory(req, res) {
  try {
    const { search, difficulty, interviewType, sortBy } = req.query;
    const interviews = await getInterviewHistoryForUser(req.user.userId, {
      search: typeof search === 'string' ? search : '',
      difficulty: typeof difficulty === 'string' ? difficulty : '',
      interviewType: typeof interviewType === 'string' ? interviewType : '',
      sortBy: typeof sortBy === 'string' ? sortBy : 'date_desc',
    });
    return res.status(200).json({ success: true, interviews });
  } catch (error) {
    return handleError(res, error, 'Failed to load interview history.');
  }
}

export async function getPerformanceAnalytics(req, res) {
  try {
    const analytics = await getPerformanceAnalyticsForUser(req.user.userId);
    return res.status(200).json({ success: true, ...analytics });
  } catch (error) {
    return handleError(res, error, 'Failed to load performance analytics.');
  }
}

export async function getLearningRoadmap(req, res) {
  try {
    const roadmap = await getOrGenerateRoadmap(req.user.userId);
    return res.status(200).json({ success: true, roadmap });
  } catch (error) {
    return handleError(res, error, 'Failed to load learning roadmap.');
  }
}

export async function generateLearningRoadmap(req, res) {
  try {
    const targetRole =
      typeof req.body?.targetRole === 'string' ? req.body.targetRole.trim() : '';
    const roadmap = await getOrGenerateRoadmap(req.user.userId, {
      forceRegenerate: true,
      targetRole,
    });
    return res.status(200).json({
      success: true,
      message: 'Personalized learning roadmap generated.',
      roadmap,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to generate learning roadmap.');
  }
}

export async function updateRoadmapTopicProgress(req, res) {
  try {
    const topicId = parsePositiveId(req.params.topicId, 'topic ID');
    const status = req.body?.status;
    if (!['not_started', 'in_progress', 'completed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be not_started, in_progress, or completed.',
      });
    }

    const updated = await updateTopicStatusForUser(topicId, req.user.userId, status);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Roadmap topic not found or access denied.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Topic progress updated.',
      topic: updated,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to update roadmap topic progress.');
  }
}
