import { GoogleGenAI, Type } from '@google/genai';
import { generateFallbackQuestions } from './fallbackQuestionBank.js';

const GEMINI_TIMEOUT_MS = 35000; // 35 seconds
const MAX_TRANSIENT_RETRIES = 2;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (
    !apiKey ||
    apiKey === 'your_gemini_api_key' ||
    !model ||
    model === 'your_available_gemini_model'
  ) {
    const error = new Error(
      'Gemini AI is not configured on the server. Please set GEMINI_API_KEY and GEMINI_MODEL in backend/.env.'
    );
    error.statusCode = 503;
    error.nonRetryable = true;
    throw error;
  }

  return { ai: new GoogleGenAI({ apiKey }), model };
}

function classifyGeminiFailure(error) {
  const message = String(error?.message || '');
  const lower = message.toLowerCase();
  const status = error?.status || error?.statusCode;

  if (error?.name === 'TimeoutError' || lower.includes('timed out')) {
    return {
      statusCode: 504,
      nonRetryable: true,
      reason: 'Gemini AI request timed out after 35 seconds.',
    };
  }

  if (status === 401 || status === 403 || lower.includes('api key')) {
    return {
      statusCode: 503,
      nonRetryable: true,
      reason: 'Gemini API key is invalid or unauthorized.',
    };
  }

  if (status === 404 || lower.includes('not found') || lower.includes('not supported')) {
    return {
      statusCode: 503,
      nonRetryable: true,
      reason: 'Configured Gemini model is unavailable or unsupported.',
    };
  }

  if (status === 429 || lower.includes('quota') || lower.includes('rate')) {
    return {
      statusCode: 429,
      nonRetryable: true,
      reason: 'Gemini API quota or rate limit exceeded.',
    };
  }

  if (error?.nonRetryable) {
    return {
      statusCode: error.statusCode || 503,
      nonRetryable: true,
      reason: message,
    };
  }

  return {
    statusCode: 502,
    nonRetryable: false,
    reason: 'Temporary Gemini AI service error.',
  };
}

function parseJsonWithRecovery(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    const err = new Error('Received an empty response from Gemini.');
    err.statusCode = 502;
    throw err;
  }

  // 1. Direct parse
  try {
    return JSON.parse(rawText);
  } catch {
    // 2. Strip markdown code fences and attempt recovery
    const stripped = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(stripped);
    } catch {
      // 3. Extract outermost JSON object
      const firstBrace = stripped.indexOf('{');
      const lastBrace = stripped.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
        } catch {
          // Fall through
        }
      }
      const err = new Error('Gemini returned malformed JSON.');
      err.statusCode = 502;
      throw err;
    }
  }
}

async function withTimeout(promiseFactory, timeoutMs) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error(`Gemini request timed out after ${Math.round(timeoutMs / 1000)}s.`);
      err.name = 'TimeoutError';
      err.statusCode = 504;
      reject(err);
    }, timeoutMs);
  });

  try {
    return await Promise.race([promiseFactory(), timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}

const questionItemSchema = {
  type: Type.OBJECT,
  properties: {
    questionText: { type: Type.STRING },
    category: { type: Type.STRING },
    topic: { type: Type.STRING },
    difficulty: { type: Type.STRING },
    expectedConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    evaluationCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggestedTimeSeconds: { type: Type.INTEGER },
  },
  required: [
    'questionText',
    'category',
    'topic',
    'difficulty',
    'expectedConcepts',
    'evaluationCriteria',
    'suggestedTimeSeconds',
  ],
};

const initialQuestionsSchema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: questionItemSchema,
    },
  },
  required: ['questions'],
};

const adaptiveNextSchema = {
  type: Type.OBJECT,
  properties: {
    action: { type: Type.STRING },
    decisionReason: { type: Type.STRING },
    followUpType: { type: Type.STRING },
    followUpQuestion: questionItemSchema,
  },
  required: ['action', 'decisionReason', 'followUpType', 'followUpQuestion'],
};

function validateAndNormalizeQuestions(rawQuestions, config) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return [];
  }

  return rawQuestions
    .slice(0, config.totalQuestions)
    .map((q) => ({
      questionText: String(q?.questionText || '').trim(),
      category: String(q?.category || 'Technical knowledge').trim(),
      topic: String(q?.topic || config.jobRole).trim(),
      difficulty: String(q?.difficulty || config.difficulty).trim(),
      expectedConcepts: Array.isArray(q?.expectedConcepts)
        ? q.expectedConcepts.map(String).filter(Boolean)
        : [],
      evaluationCriteria: Array.isArray(q?.evaluationCriteria)
        ? q.evaluationCriteria.map(String).filter(Boolean)
        : [],
      suggestedTimeSeconds: Math.min(
        600,
        Math.max(60, Number.parseInt(q?.suggestedTimeSeconds, 10) || 180)
      ),
    }))
    .filter((q) => q.questionText.length > 10);
}

/**
 * Generates structured interview questions with Gemini AI (35s timeout + limited retry),
 * falling back cleanly to the local question bank if Gemini is unavailable.
 */
export async function generateInterviewQuestions(config, candidateContext) {
  let resumeContextBlock =
    'No resume provided. Generate questions based on the selected job role and experience level.';
  if (config.useResumeContext && candidateContext?.resume?.extractedText) {
    resumeContextBlock = `Candidate Resume Text (use ONLY real skills, projects, certifications, and experience found here; do NOT invent projects or skills):
"""
${candidateContext.resume.extractedText.slice(0, 12000)}
"""`;
  }

  let jobDescBlock = '';
  const jdText =
    config.jobDescriptionText || candidateContext?.latestJobMatch?.job_description || '';
  if (config.useJobDescription && jdText.trim()) {
    jobDescBlock = `Target Job Description Context:
"""
${jdText.slice(0, 6000)}
"""`;
  }

  const prompt = `You are a senior technical interviewer designing a structured mock interview.

Configuration:
- Job Role: ${config.jobRole}
- Experience Level: ${config.experienceLevel}
- Difficulty: ${config.difficulty}
- Interview Type: ${config.interviewType}
- Requested Number of Questions: ${config.totalQuestions}
- Total Interview Duration: ${config.durationMinutes} minutes
- Specific Focus Topics/Skills: ${config.focusTopics || 'General role-appropriate competencies'}

${resumeContextBlock}

${jobDescBlock}

Requirements:
1. Generate EXACTLY ${config.totalQuestions} distinct, non-repetitive interview questions.
2. Allowed categories: "Technical knowledge", "Programming concepts", "Problem solving", "Data structures and algorithms", "Project-based questions", "Scenario-based questions", "HR and behavioral questions".
3. Match the "${config.interviewType}" type and "${config.difficulty}" difficulty.
4. If resume context is provided, include project-specific and experience-specific questions grounded strictly in the candidate's actual resume. Never invent projects or skills not in the resume.
5. For suggestedTimeSeconds, provide a realistic integer between 90 and 420 seconds.
6. Provide clear expectedConcepts (3-5 items) and evaluationCriteria (3-4 items) for each question.`;

  let lastReason = '';

  for (let attempt = 1; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
    try {
      const { ai, model } = getGeminiClient();

      const response = await withTimeout(
        () =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: initialQuestionsSchema,
              temperature: 0.4,
            },
          }),
        GEMINI_TIMEOUT_MS
      );

      const parsed = parseJsonWithRecovery(response.text);
      const normalized = validateAndNormalizeQuestions(parsed.questions, config);

      if (normalized.length > 0) {
        return {
          questions: normalized,
          generationSource: 'gemini',
          fallbackReason: null,
        };
      }

      lastReason = 'Gemini returned an empty or invalid question list.';
    } catch (error) {
      const info = classifyGeminiFailure(error);
      lastReason = info.reason;
      console.warn(
        `Question generation attempt ${attempt}/${MAX_TRANSIENT_RETRIES} failed: ${info.reason}`
      );

      if (info.nonRetryable || attempt === MAX_TRANSIENT_RETRIES) {
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  // Reliable local fallback when Gemini is unavailable, misconfigured, or timed out
  const fallbackQuestions = generateFallbackQuestions(config);
  return {
    questions: fallbackQuestions,
    generationSource: 'fallback',
    fallbackReason: lastReason || 'Gemini AI was unavailable.',
  };
}

/**
 * Adaptive follow-up engine: decides whether to ask a follow-up question
 * or move on to the next main question.
 */
export async function decideAdaptiveNextQuestion({
  interview,
  previousQuestion,
  previousAnswer,
  evaluation,
  existingQuestions,
  followUpCountForParent,
}) {
  if (followUpCountForParent >= 2) {
    return {
      action: 'next_main',
      decisionReason:
        'Maximum follow-up limit (2) reached for this main question. Moving to the next topic.',
      followUpType: 'none',
      followUpQuestion: null,
    };
  }

  try {
    const { ai, model } = getGeminiClient();
    const askedTexts = existingQuestions.map((q) => `- ${q.questionText}`).join('\n');

    const prompt = `You are an adaptive AI interviewer deciding the next step after evaluating a candidate's answer.

Interview Context:
- Job Role: ${interview.jobRole}
- Experience Level: ${interview.experienceLevel}
- Difficulty: ${interview.difficulty}
- Follow-ups already asked for this main question: ${followUpCountForParent} (max allowed is 2)

Previous Question (${previousQuestion.category} | ${previousQuestion.topic}):
"${previousQuestion.questionText}"

Candidate's Answer:
"""
${previousAnswer.answerText.slice(0, 4000)}
"""

Evaluation Summary:
- Overall Score: ${evaluation.overallScore}/100
- Technical Accuracy: ${evaluation.technicalAccuracy}/100
- Conceptual Understanding: ${evaluation.conceptualUnderstanding}/100
- Missing/Weak Points: ${(evaluation.weaknesses || []).join('; ') || 'None'}
- Incorrect Concepts: ${(evaluation.incorrectConcepts || []).join('; ') || 'None'}

Already Asked Questions (DO NOT repeat any of these):
${askedTexts}

Decision Rules:
1. If score >= 75 and the answer is strong: either ask a "deeper_follow_up" probing edge cases/architecture/applications, OR choose "next_main" if the topic is sufficiently covered.
2. If score is between 45 and 74 (incomplete): ask a "clarification" or "practical_scenario" follow-up to check understanding.
3. If score < 45 (incorrect or very weak): ask a simpler "clarification" follow-up giving the candidate an opportunity to explain the core concept.
4. Set action to "follow_up" if a follow-up adds value, or "next_main" to move on to the next main question.
5. Even if action is "next_main", populate followUpQuestion with placeholder strings (it will be ignored when action is "next_main").`;

    const response = await withTimeout(
      () =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: adaptiveNextSchema,
            temperature: 0.35,
          },
        }),
      GEMINI_TIMEOUT_MS
    );

    const parsed = parseJsonWithRecovery(response.text);
    const action = parsed.action === 'follow_up' ? 'follow_up' : 'next_main';

    if (action === 'next_main' || !parsed.followUpQuestion?.questionText?.trim()) {
      return {
        action: 'next_main',
        decisionReason: String(parsed.decisionReason || 'Moving to the next question.'),
        followUpType: 'none',
        followUpQuestion: null,
      };
    }

    const q = parsed.followUpQuestion;
    return {
      action: 'follow_up',
      decisionReason: String(parsed.decisionReason || 'Asking an adaptive follow-up question.'),
      followUpType: String(q.followUpType || parsed.followUpType || 'deeper_follow_up'),
      followUpQuestion: {
        questionText: String(q.questionText).trim(),
        category: String(q.category || previousQuestion.category).trim(),
        topic: String(q.topic || previousQuestion.topic).trim(),
        difficulty: String(q.difficulty || interview.difficulty).trim(),
        expectedConcepts: Array.isArray(q.expectedConcepts)
          ? q.expectedConcepts.map(String)
          : [],
        evaluationCriteria: Array.isArray(q.evaluationCriteria)
          ? q.evaluationCriteria.map(String)
          : [],
        suggestedTimeSeconds: Math.min(
          300,
          Math.max(60, Number.parseInt(q.suggestedTimeSeconds, 10) || 120)
        ),
      },
    };
  } catch (error) {
    const info = classifyGeminiFailure(error);
    console.warn(`Adaptive follow-up skipped (${info.reason}); advancing to next main question.`);
    return {
      action: 'next_main',
      decisionReason: 'Advancing to the next interview question.',
      followUpType: 'none',
      followUpQuestion: null,
    };
  }
}
