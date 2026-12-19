import {
  getCandidateContext,
  createInterviewWithQuestions,
  getInterviewByIdForUser,
  getQuestionsByInterviewId,
  getQuestionById,
  countFollowUpsForParent,
  insertFollowUpQuestion,
  createAnswer,
  getAnswersByInterviewId,
  getAnswerByQuestionId,
  markInterviewCompleted,
  getInterviewDashboardSummary,
} from '../models/interviewModel.js';
import {
  getEvaluationByAnswerId,
  createEvaluation,
  getEvaluationsByInterviewId,
} from '../models/evaluationModel.js';
import {
  generateInterviewQuestions,
  decideAdaptiveNextQuestion,
} from './questionGenerationService.js';
import { evaluateAnswerWithGemini } from './evaluationService.js';
import { getOrCreateUserSettings } from '../models/settingsModel.js';

const ALLOWED_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const ALLOWED_QUESTION_COUNTS = [5, 10, 15, 20];
const inFlightCreations = new Set();

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function listUserInterviews(userId) {
  return getInterviewDashboardSummary(userId);
}

export async function createNewInterview(userId, rawConfig) {
  const jobRole = typeof rawConfig.jobRole === 'string' ? rawConfig.jobRole.trim() : '';
  const experienceLevel =
    typeof rawConfig.experienceLevel === 'string' ? rawConfig.experienceLevel.trim() : '';
  const difficulty =
    typeof rawConfig.difficulty === 'string' ? rawConfig.difficulty.trim() : '';
  const interviewType =
    typeof rawConfig.interviewType === 'string' ? rawConfig.interviewType.trim() : '';
  const totalQuestions = Number(rawConfig.totalQuestions);
  const durationMinutes = Number(rawConfig.durationMinutes);
  const focusTopics =
    typeof rawConfig.focusTopics === 'string' ? rawConfig.focusTopics.trim() : '';
  const useResumeContext = rawConfig.useResumeContext !== false;
  const useJobDescription = Boolean(rawConfig.useJobDescription);
  const jobDescriptionText =
    typeof rawConfig.jobDescriptionText === 'string'
      ? rawConfig.jobDescriptionText.trim()
      : '';

  if (!jobRole || jobRole.length < 2) {
    throw createHttpError('Please select or enter a valid job role.', 400);
  }
  if (!experienceLevel) {
    throw createHttpError('Please select an experience level.', 400);
  }
  if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
    throw createHttpError('Difficulty must be Easy, Medium, or Hard.', 400);
  }
  if (!interviewType) {
    throw createHttpError('Please select an interview type.', 400);
  }
  if (!ALLOWED_QUESTION_COUNTS.includes(totalQuestions)) {
    throw createHttpError('Number of questions must be 5, 10, 15, or 20.', 400);
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 180) {
    throw createHttpError('Interview duration must be between 5 and 180 minutes.', 400);
  }

  const config = {
    jobRole,
    experienceLevel,
    difficulty,
    interviewType,
    totalQuestions,
    durationMinutes,
    focusTopics,
    useResumeContext,
    useJobDescription,
    jobDescriptionText,
  };

  if (inFlightCreations.has(userId)) {
    throw createHttpError(
      'An interview is already being generated for your account. Please wait a moment.',
      409
    );
  }

  inFlightCreations.add(userId);
  try {
    const candidateContext = await getCandidateContext(userId);
    const { questions: generatedQuestions, generationSource, fallbackReason } =
      await generateInterviewQuestions(config, candidateContext);

    const interviewId = await createInterviewWithQuestions(
      userId,
      config,
      generatedQuestions
    );

    const details = await getInterviewDetails(interviewId, userId);
    return {
      ...details,
      generationSource,
      fallbackReason,
    };
  } finally {
    inFlightCreations.delete(userId);
  }
}

export async function getInterviewDetails(interviewId, userId) {
  const interview = await getInterviewByIdForUser(interviewId, userId);
  if (!interview) {
    throw createHttpError('Interview not found or access denied.', 404);
  }

  const [questions, answers, evaluations] = await Promise.all([
    getQuestionsByInterviewId(interviewId),
    getAnswersByInterviewId(interviewId),
    getEvaluationsByInterviewId(interviewId),
  ]);

  const answerByQuestion = new Map(answers.map((a) => [a.questionId, a]));
  const evalByAnswer = new Map(evaluations.map((e) => [e.answerId, e]));

  const enrichedQuestions = questions.map((q) => {
    const answer = answerByQuestion.get(q.questionId) || null;
    const evaluation = answer ? evalByAnswer.get(answer.answerId) || null : null;
    return {
      ...q,
      answer,
      evaluation,
    };
  });

  const answeredCount = answers.length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const evaluatedScores = evaluations.map((e) => e.overallScore);
  const averageScore =
    evaluatedScores.length > 0
      ? Math.round(
          (evaluatedScores.reduce((sum, s) => sum + s, 0) / evaluatedScores.length) * 10
        ) / 10
      : null;

  return {
    interview,
    questions: enrichedQuestions,
    progress: {
      totalQuestions: questions.length,
      answeredCount,
      unansweredCount,
      averageScore,
    },
  };
}

export async function getInterviewQuestionsOnly(interviewId, userId) {
  const interview = await getInterviewByIdForUser(interviewId, userId);
  if (!interview) {
    throw createHttpError('Interview not found or access denied.', 404);
  }
  const questions = await getQuestionsByInterviewId(interviewId);
  return { interview, questions };
}

export async function submitCandidateAnswer(interviewId, userId, payload) {
  const interview = await getInterviewByIdForUser(interviewId, userId);
  if (!interview) {
    throw createHttpError('Interview not found or access denied.', 404);
  }

  if (interview.status === 'completed') {
    throw createHttpError('This interview has already been completed.', 400);
  }

  const questionId = Number(payload.questionId);
  const answerText =
    typeof payload.answerText === 'string' ? payload.answerText.trim() : '';
  const responseTimeSeconds = Math.max(
    0,
    Number.parseInt(payload.responseTimeSeconds, 10) || 0
  );

  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw createHttpError('Valid questionId is required.', 400);
  }

  if (!answerText) {
    throw createHttpError('Answer cannot be empty. Please write your response before submitting.', 400);
  }

  const question = await getQuestionById(questionId, interviewId);
  if (!question) {
    throw createHttpError('Question not found in this interview.', 404);
  }

  const existingAnswer = await getAnswerByQuestionId(questionId, interviewId, userId);
  if (existingAnswer) {
    throw createHttpError('An answer has already been submitted for this question.', 409);
  }

  try {
    return await createAnswer({
      questionId,
      interviewId,
      userId,
      answerText,
      responseTimeSeconds,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw createHttpError('Duplicate answer submission is not allowed.', 409);
    }
    throw error;
  }
}

export async function evaluateCandidateAnswer(interviewId, userId, payload) {
  const interview = await getInterviewByIdForUser(interviewId, userId);
  if (!interview) {
    throw createHttpError('Interview not found or access denied.', 404);
  }

  const questionId = Number(payload.questionId);
  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw createHttpError('Valid questionId is required.', 400);
  }

  const question = await getQuestionById(questionId, interviewId);
  if (!question) {
    throw createHttpError('Question not found in this interview.', 404);
  }

  const answer = await getAnswerByQuestionId(questionId, interviewId, userId);
  if (!answer) {
    throw createHttpError('Please submit an answer before requesting evaluation.', 400);
  }

  // Return existing evaluation if already computed
  const existingEval = await getEvaluationByAnswerId(answer.answerId);
  if (existingEval) {
    return { answer, evaluation: existingEval };
  }

  const evalResult = await evaluateAnswerWithGemini({
    interview,
    question,
    answerText: answer.answerText,
  });

  const savedEvaluation = await createEvaluation(answer.answerId, evalResult);
  return { answer, evaluation: savedEvaluation };
}

export async function generateOrAdvanceNextQuestion(interviewId, userId, payload) {
  const interview = await getInterviewByIdForUser(interviewId, userId);
  if (!interview) {
    throw createHttpError('Interview not found or access denied.', 404);
  }

  if (interview.status === 'completed') {
    return {
      action: 'completed',
      interview,
      nextQuestion: null,
      decisionReason: 'Interview is already completed.',
    };
  }

  const currentQuestionId = Number(payload.currentQuestionId);
  const questions = await getQuestionsByInterviewId(interviewId);
  const currentQuestion = questions.find((q) => q.questionId === currentQuestionId);

  if (!currentQuestion) {
    throw createHttpError('Current question not found in this interview.', 404);
  }

  // Respect configured duration check (if elapsed >= durationMinutes, complete)
  const elapsedMs = Date.now() - new Date(interview.startedAt).getTime();
  if (elapsedMs >= interview.durationMinutes * 60 * 1000) {
    const completed = await markInterviewCompleted(interviewId, userId);
    return {
      action: 'completed',
      interview: completed,
      nextQuestion: null,
      decisionReason: 'Configured interview duration has elapsed.',
    };
  }

  const answer = await getAnswerByQuestionId(currentQuestionId, interviewId, userId);
  const evaluation = answer ? await getEvaluationByAnswerId(answer.answerId) : null;

  // Determine parent main question ID for follow-up limit tracking
  const parentMainId = currentQuestion.isFollowUp
    ? currentQuestion.parentQuestionId
    : currentQuestion.questionId;

  const followUpCount = parentMainId
    ? await countFollowUpsForParent(interviewId, parentMainId)
    : 2;

  const userSettings = await getOrCreateUserSettings(userId).catch(() => null);
  const followUpsEnabled = userSettings ? userSettings.enableFollowUpQuestions : true;

  // Only run adaptive follow-up if enabled in user settings, answered/evaluated,
  // and we haven't hit the 2 follow-up limit for this main question
  if (followUpsEnabled && answer && evaluation && followUpCount < 2) {
    const decision = await decideAdaptiveNextQuestion({
      interview,
      previousQuestion: currentQuestion,
      previousAnswer: answer,
      evaluation,
      existingQuestions: questions,
      followUpCountForParent: followUpCount,
    });

    if (decision.action === 'follow_up' && decision.followUpQuestion) {
      const newQuestionId = await insertFollowUpQuestion(
        interviewId,
        parentMainId,
        currentQuestion.questionOrder,
        decision.followUpQuestion
      );
      const updatedQuestions = await getQuestionsByInterviewId(interviewId);
      const nextQuestion = updatedQuestions.find((q) => q.questionId === newQuestionId);

      return {
        action: 'follow_up',
        followUpType: decision.followUpType,
        decisionReason: decision.decisionReason,
        nextQuestion,
        questions: updatedQuestions,
      };
    }
  }

  // Otherwise advance to the next unanswered question in order
  const answers = await getAnswersByInterviewId(interviewId);
  const answeredIds = new Set(answers.map((a) => a.questionId));
  const nextUnanswered = questions.find(
    (q) => q.questionOrder > currentQuestion.questionOrder && !answeredIds.has(q.questionId)
  );

  if (nextUnanswered) {
    return {
      action: 'next_main',
      decisionReason: 'Advancing to the next interview question.',
      nextQuestion: nextUnanswered,
      questions,
    };
  }

  // All questions answered -> mark interview completed
  const completedInterview = await markInterviewCompleted(interviewId, userId);
  return {
    action: 'completed',
    interview: completedInterview,
    nextQuestion: null,
    decisionReason: 'All interview questions have been completed.',
  };
}

export async function completeInterviewSession(interviewId, userId) {
  const interview = await getInterviewByIdForUser(interviewId, userId);
  if (!interview) {
    throw createHttpError('Interview not found or access denied.', 404);
  }
  return markInterviewCompleted(interviewId, userId);
}
