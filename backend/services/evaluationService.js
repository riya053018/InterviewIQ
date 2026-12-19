import { GoogleGenAI, Type } from '@google/genai';

const RUBRIC_WEIGHTS = {
  technicalAccuracy: 0.35,
  conceptualUnderstanding: 0.25,
  relevance: 0.15,
  communicationClarity: 0.15,
  completeness: 0.1,
};

const GEMINI_TIMEOUT_MS = 35000;

async function withTimeout(promiseFactory, timeoutMs) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error('AI answer evaluation timed out. Please try again.');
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

function clampScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num * 10) / 10));
}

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
    throw error;
  }

  return { ai: new GoogleGenAI({ apiKey }), model };
}

function mapGeminiError(error) {
  if (error.statusCode) {
    throw error;
  }

  const message = String(error?.message || '');
  const status = error?.status || error?.statusCode;

  if (status === 429 || message.toLowerCase().includes('quota') || message.toLowerCase().includes('rate')) {
    const rateErr = new Error(
      'Gemini API rate limit or quota exceeded. Please wait a moment and try again.'
    );
    rateErr.statusCode = 429;
    throw rateErr;
  }

  if (status === 401 || status === 403 || message.toLowerCase().includes('api key')) {
    const authErr = new Error(
      'Gemini API authentication failed. Please verify GEMINI_API_KEY in backend/.env.'
    );
    authErr.statusCode = 503;
    throw authErr;
  }

  console.error('Gemini evaluation error:', message);
  const apiErr = new Error('AI answer evaluation service is temporarily unavailable. Please try again.');
  apiErr.statusCode = 502;
  throw apiErr;
}

const evaluationSchema = {
  type: Type.OBJECT,
  properties: {
    technicalAccuracy: { type: Type.NUMBER },
    conceptualUnderstanding: { type: Type.NUMBER },
    relevance: { type: Type.NUMBER },
    communicationClarity: { type: Type.NUMBER },
    completeness: { type: Type.NUMBER },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
    incorrectConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    sampleAnswer: { type: Type.STRING },
    studyTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'technicalAccuracy',
    'conceptualUnderstanding',
    'relevance',
    'communicationClarity',
    'completeness',
    'strengths',
    'weaknesses',
    'incorrectConcepts',
    'improvementSuggestions',
    'sampleAnswer',
    'studyTopics',
  ],
};

/**
 * Evaluates a candidate's answer using Google Gemini and computes the weighted overall score.
 */
export async function evaluateAnswerWithGemini({ interview, question, answerText }) {
  const { ai, model } = getGeminiClient();

  const prompt = `You are a fair, constructive senior technical interviewer evaluating a candidate's written answer.

Interview Context:
- Target Role: ${interview.jobRole}
- Experience Level: ${interview.experienceLevel}
- Difficulty: ${question.difficulty}
- Category: ${question.category}

Question:
"${question.questionText}"

Expected Concepts:
${(question.expectedConcepts || []).join(', ') || 'Role-appropriate technical accuracy'}

Evaluation Criteria:
${(question.evaluationCriteria || []).join(', ') || 'Accuracy, clarity, and completeness'}

Candidate's Answer:
"""
${answerText.slice(0, 8000)}
"""

Scoring Rules (score each criterion from 0 to 100):
- technicalAccuracy (35% weight): correctness of technical facts and terminology
- conceptualUnderstanding (25% weight): depth of understanding of the underlying principles
- relevance (15% weight): how directly the answer addresses the question asked
- communicationClarity (15% weight): structure, conciseness, and clarity
- completeness (10% weight): coverage of key concepts and edge cases

Important Guidelines:
1. Evaluate ONLY the substance of the answer. Do not reward unnecessary verbosity.
2. Do not fabricate technical facts.
3. Provide constructive, educational feedback:
   - strengths: what the candidate did well
   - weaknesses: what was missing from the answer
   - incorrectConcepts: any inaccurate statements (empty array [] if none)
   - improvementSuggestions: actionable tips to improve
   - sampleAnswer: a clear, concise model answer
   - studyTopics: key concepts the candidate should review`;

  try {
    const response = await withTimeout(
      () =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: evaluationSchema,
            temperature: 0.2,
          },
        }),
      GEMINI_TIMEOUT_MS
    );

    if (!response.text) {
      const err = new Error('Received an empty evaluation from Gemini.');
      err.statusCode = 502;
      throw err;
    }

    let parsed;
    try {
      parsed = JSON.parse(response.text);
    } catch {
      const err = new Error('Gemini returned malformed evaluation JSON. Please try again.');
      err.statusCode = 502;
      throw err;
    }

    const technicalAccuracy = clampScore(parsed.technicalAccuracy);
    const conceptualUnderstanding = clampScore(parsed.conceptualUnderstanding);
    const relevance = clampScore(parsed.relevance);
    const communicationClarity = clampScore(parsed.communicationClarity);
    const completeness = clampScore(parsed.completeness);

    // Deterministic weighted calculation matching the rubric:
    // 35% + 25% + 15% + 15% + 10% = 100%
    const overallScore =
      Math.round(
        (technicalAccuracy * RUBRIC_WEIGHTS.technicalAccuracy +
          conceptualUnderstanding * RUBRIC_WEIGHTS.conceptualUnderstanding +
          relevance * RUBRIC_WEIGHTS.relevance +
          communicationClarity * RUBRIC_WEIGHTS.communicationClarity +
          completeness * RUBRIC_WEIGHTS.completeness) *
          10
      ) / 10;

    return {
      technicalAccuracy,
      conceptualUnderstanding,
      relevance,
      communicationClarity,
      completeness,
      overallScore,
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
      weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.map(String) : [],
      incorrectConcepts: Array.isArray(parsed.incorrectConcepts)
        ? parsed.incorrectConcepts.map(String)
        : [],
      improvementSuggestions: Array.isArray(parsed.improvementSuggestions)
        ? parsed.improvementSuggestions.map(String)
        : [],
      sampleAnswer: String(parsed.sampleAnswer || ''),
      studyTopics: Array.isArray(parsed.studyTopics) ? parsed.studyTopics.map(String) : [],
    };
  } catch (error) {
    return mapGeminiError(error);
  }
}
