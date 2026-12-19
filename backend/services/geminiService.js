import { GoogleGenAI, Type } from '@google/genai';

const GEMINI_TIMEOUT_MS = 40000;

async function withTimeout(promiseFactory, timeoutMs) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error('Gemini AI request timed out. Please try again.');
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

function getGeminiConfig() {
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

  return { apiKey, model };
}

function handleGeminiError(error) {
  if (error.statusCode === 503 || error.statusCode === 504) {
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

  console.error('Gemini API error:', message);
  const apiErr = new Error('AI analysis service is temporarily unavailable. Please try again.');
  apiErr.statusCode = 502;
  throw apiErr;
}

function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    const err = new Error('Received an empty response from the AI service.');
    err.statusCode = 502;
    throw err;
  }
  try {
    return JSON.parse(rawText);
  } catch {
    const err = new Error('AI service returned malformed JSON. Please try again.');
    err.statusCode = 502;
    throw err;
  }
}

const resumeAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    professionalSummary: { type: Type.STRING },
    technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    programmingLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
    frameworksAndTools: { type: Type.ARRAY, items: { type: Type.STRING } },
    educationDetails: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          degree: { type: Type.STRING },
          institution: { type: Type.STRING },
          year: { type: Type.STRING },
          details: { type: Type.STRING },
        },
        required: ['degree', 'institution', 'year', 'details'],
      },
    },
    workExperience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          role: { type: Type.STRING },
          company: { type: Type.STRING },
          duration: { type: Type.STRING },
          highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['role', 'company', 'duration', 'highlights'],
      },
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
          description: { type: Type.STRING },
        },
        required: ['name', 'technologies', 'description'],
      },
    },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingOrWeakSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    areasForImprovement: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggestedJobRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
    resumeImprovementRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'professionalSummary',
    'technicalSkills',
    'programmingLanguages',
    'frameworksAndTools',
    'educationDetails',
    'workExperience',
    'projects',
    'certifications',
    'strengths',
    'missingOrWeakSkills',
    'areasForImprovement',
    'suggestedJobRoles',
    'resumeImprovementRecommendations',
  ],
};

/**
 * Analyzes resume text using Google Gemini and returns validated structured JSON.
 */
export async function analyzeResumeWithGemini(resumeText) {
  const { apiKey, model } = getGeminiConfig();
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `You are a senior technical recruiter and career coach analyzing a candidate's resume.
Rules:
1. Extract factual details ONLY from the provided resume text. Do NOT invent qualifications, companies, degrees, or experience.
2. If a section (like certifications or work experience) is not present in the resume, return an empty array [].
3. Clearly distinguish factual extracted data (skills, education, experience, projects, certifications) from AI-generated advisory feedback (strengths, missingOrWeakSkills, areasForImprovement, suggestedJobRoles, resumeImprovementRecommendations).
4. Provide realistic, actionable, constructive feedback.

Resume Text:
"""
${resumeText.slice(0, 20000)}
"""`;

  try {
    const response = await withTimeout(
      () =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: resumeAnalysisSchema,
            temperature: 0.2,
          },
        }),
      GEMINI_TIMEOUT_MS
    );

    const parsed = parseJsonResponse(response.text);
    return {
      professionalSummary: String(parsed.professionalSummary || ''),
      technicalSkills: Array.isArray(parsed.technicalSkills) ? parsed.technicalSkills : [],
      programmingLanguages: Array.isArray(parsed.programmingLanguages) ? parsed.programmingLanguages : [],
      frameworksAndTools: Array.isArray(parsed.frameworksAndTools) ? parsed.frameworksAndTools : [],
      educationDetails: Array.isArray(parsed.educationDetails) ? parsed.educationDetails : [],
      workExperience: Array.isArray(parsed.workExperience) ? parsed.workExperience : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      missingOrWeakSkills: Array.isArray(parsed.missingOrWeakSkills) ? parsed.missingOrWeakSkills : [],
      areasForImprovement: Array.isArray(parsed.areasForImprovement) ? parsed.areasForImprovement : [],
      suggestedJobRoles: Array.isArray(parsed.suggestedJobRoles) ? parsed.suggestedJobRoles : [],
      resumeImprovementRecommendations: Array.isArray(parsed.resumeImprovementRecommendations)
        ? parsed.resumeImprovementRecommendations
        : [],
    };
  } catch (error) {
    return handleGeminiError(error);
  }
}

const jobMatchSchema = {
  type: Type.OBJECT,
  properties: {
    matchPercentage: { type: Type.NUMBER },
    matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    relevantProjectsAndExperience: { type: Type.ARRAY, items: { type: Type.STRING } },
    skillGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendationsToImproveMatch: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggestedTopicsToStudy: { type: Type.ARRAY, items: { type: Type.STRING } },
    resumeImprovementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    assessmentNote: { type: Type.STRING },
  },
  required: [
    'matchPercentage',
    'matchingSkills',
    'missingSkills',
    'relevantProjectsAndExperience',
    'skillGaps',
    'recommendationsToImproveMatch',
    'suggestedTopicsToStudy',
    'resumeImprovementSuggestions',
    'assessmentNote',
  ],
};

/**
 * Compares a candidate's resume against a target job title and description using Gemini.
 */
export async function matchResumeToJobWithGemini(resumeText, jobTitle, jobDescription) {
  const { apiKey, model } = getGeminiConfig();
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `You are a senior technical recruiter evaluating how well a candidate's resume aligns with a target job description.
Rules:
1. Base your comparison strictly on the provided resume and job description. Do NOT invent experience or skills not found in the resume.
2. matchPercentage must be an integer or decimal between 0 and 100 representing an indicative AI-estimated alignment score (not a guaranteed hiring probability).
3. In assessmentNote, briefly explain that this score is an AI-generated indicative estimate based on skill and experience alignment, not a hiring guarantee.

Target Job Title: ${jobTitle}

Job Description:
"""
${jobDescription.slice(0, 10000)}
"""

Candidate Resume:
"""
${resumeText.slice(0, 20000)}
"""`;

  try {
    const response = await withTimeout(
      () =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: jobMatchSchema,
            temperature: 0.2,
          },
        }),
      GEMINI_TIMEOUT_MS
    );

    const parsed = parseJsonResponse(response.text);
    const rawPct = Number(parsed.matchPercentage);
    const matchPercentage = Number.isFinite(rawPct)
      ? Math.min(100, Math.max(0, Math.round(rawPct * 10) / 10))
      : 0;

    return {
      matchPercentage,
      matchingSkills: Array.isArray(parsed.matchingSkills) ? parsed.matchingSkills : [],
      missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
      relevantProjectsAndExperience: Array.isArray(parsed.relevantProjectsAndExperience)
        ? parsed.relevantProjectsAndExperience
        : [],
      skillGaps: Array.isArray(parsed.skillGaps) ? parsed.skillGaps : [],
      recommendationsToImproveMatch: Array.isArray(parsed.recommendationsToImproveMatch)
        ? parsed.recommendationsToImproveMatch
        : [],
      suggestedTopicsToStudy: Array.isArray(parsed.suggestedTopicsToStudy)
        ? parsed.suggestedTopicsToStudy
        : [],
      resumeImprovementSuggestions: Array.isArray(parsed.resumeImprovementSuggestions)
        ? parsed.resumeImprovementSuggestions
        : [],
      assessmentNote:
        String(parsed.assessmentNote || '') ||
        'This match percentage is an AI-generated indicative estimate based on skill and experience alignment, not a guaranteed hiring probability.',
    };
  } catch (error) {
    return handleGeminiError(error);
  }
}
