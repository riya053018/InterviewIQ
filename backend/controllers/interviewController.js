import { classifyDbError } from '../config/db.js';
import {
  listUserInterviews,
  createNewInterview,
  getInterviewDetails,
  getInterviewQuestionsOnly,
  submitCandidateAnswer,
  evaluateCandidateAnswer,
  generateOrAdvanceNextQuestion,
  completeInterviewSession,
} from '../services/interviewService.js';
import { getInterviewByIdForUser } from '../models/interviewModel.js';
import { transcribeAudioFile } from '../services/audioTranscriptionService.js';

function handleControllerError(res, error, fallbackMessage) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code && String(error.code).startsWith('ER_')) {
    const diagnostic = classifyDbError(error);
    console.error(`Interview DB error [${diagnostic.code}]:`, diagnostic.message);
    return res.status(diagnostic.statusCode).json({
      success: false,
      message: diagnostic.message,
    });
  }

  console.error('Interview controller error:', error.message);
  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
}

function parseInterviewId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error('Invalid interview ID.');
    err.statusCode = 400;
    throw err;
  }
  return id;
}

/**
 * GET /api/interview
 * Returns candidate's recent interviews and summary statistics.
 */
export async function getInterviews(req, res) {
  try {
    const summary = await listUserInterviews(req.user.userId);
    return res.status(200).json({
      success: true,
      ...summary,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to load interviews.');
  }
}

/**
 * POST /api/interview/create
 * Validates configuration, generates questions with Gemini, and creates an interview.
 */
export async function createInterview(req, res) {
  try {
    const result = await createNewInterview(req.user.userId, req.body);
    return res.status(201).json({
      success: true,
      message: 'Interview created successfully.',
      ...result,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to create interview.');
  }
}

/**
 * GET /api/interview/:id
 * Returns full interview state including questions, submitted answers, and evaluations.
 */
export async function getInterview(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const result = await getInterviewDetails(interviewId, req.user.userId);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to load interview.');
  }
}

/**
 * GET /api/interview/:id/questions
 * Returns ordered questions for an interview.
 */
export async function getInterviewQuestions(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const result = await getInterviewQuestionsOnly(interviewId, req.user.userId);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to load interview questions.');
  }
}

/**
 * POST /api/interview/:id/answer
 * Saves candidate's answer for a question.
 */
export async function submitAnswer(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const answer = await submitCandidateAnswer(interviewId, req.user.userId, req.body);
    return res.status(201).json({
      success: true,
      message: 'Answer submitted successfully.',
      answer,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to submit answer.');
  }
}

/**
 * POST /api/interview/:id/evaluate
 * Evaluates a submitted answer using Gemini AI and stores the rubric-weighted score.
 */
export async function evaluateAnswer(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const result = await evaluateCandidateAnswer(interviewId, req.user.userId, req.body);
    return res.status(200).json({
      success: true,
      message: 'Answer evaluated successfully.',
      ...result,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to evaluate answer.');
  }
}

/**
 * POST /api/interview/:id/next-question
 * Adaptive engine: generates a follow-up question or advances to the next question.
 */
export async function nextQuestion(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const result = await generateOrAdvanceNextQuestion(
      interviewId,
      req.user.userId,
      req.body
    );
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to determine next question.');
  }
}

/**
 * POST /api/interview/:id/complete
 * Marks an interview session as completed.
 */
export async function completeInterview(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const interview = await completeInterviewSession(interviewId, req.user.userId);
    return res.status(200).json({
      success: true,
      message: 'Interview marked as completed.',
      interview,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to complete interview.');
  }
}

/**
 * POST /api/interview/:id/transcribe
 * Fallback audio transcription for browsers without Web Speech API support.
 */
export async function transcribeAnswerAudio(req, res) {
  try {
    const interviewId = parseInterviewId(req.params.id);
    const interview = await getInterviewByIdForUser(interviewId, req.user.userId);
    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Interview not found or access denied.',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an audio recording to transcribe.',
      });
    }

    const transcript = await transcribeAudioFile(req.file.path, req.file.mimetype);
    return res.status(200).json({
      success: true,
      transcript,
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to transcribe audio recording.');
  }
}
