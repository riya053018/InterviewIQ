import { GoogleGenAI, Type } from '@google/genai';
import { getInterviewDetails } from './interviewService.js';
import { getSavedReport, upsertInterviewReport } from '../models/reportModel.js';

const GEMINI_TIMEOUT_MS = 35000;

function computeGrade(score) {
  if (score >= 90) return 'A+';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B+';
  if (score >= 60) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

function computeRubricAverages(questions) {
  const evaluated = questions.filter((q) => q.evaluation);
  if (evaluated.length === 0) {
    return {
      evaluatedCount: 0,
      overallScore: 0,
      technicalAccuracy: 0,
      conceptualUnderstanding: 0,
      relevance: 0,
      communicationClarity: 0,
      completeness: 0,
    };
  }

  const avg = (key) =>
    Math.round(
      (evaluated.reduce((sum, q) => sum + Number(q.evaluation[key] || 0), 0) /
        evaluated.length) *
        10
    ) / 10;

  return {
    evaluatedCount: evaluated.length,
    overallScore: avg('overallScore'),
    technicalAccuracy: avg('technicalAccuracy'),
    conceptualUnderstanding: avg('conceptualUnderstanding'),
    relevance: avg('relevance'),
    communicationClarity: avg('communicationClarity'),
    completeness: avg('completeness'),
  };
}

function computeCategoryBreakdown(questions) {
  const groups = new Map();
  for (const q of questions) {
    if (!q.evaluation) continue;
    const cat = q.category || 'General';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(Number(q.evaluation.overallScore || 0));
  }
  return Array.from(groups.entries()).map(([category, scores]) => ({
    category,
    averageScore:
      Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 10) / 10,
    questionCount: scores.length,
  }));
}

function buildDeterministicSummary(interview, rubric, questions) {
  const strengths = [];
  const weaknesses = [];
  const recommendations = [];

  for (const q of questions) {
    if (!q.evaluation) continue;
    for (const s of q.evaluation.strengths || []) {
      if (strengths.length < 5 && !strengths.includes(s)) strengths.push(s);
    }
    for (const w of q.evaluation.weaknesses || []) {
      if (weaknesses.length < 5 && !weaknesses.includes(w)) weaknesses.push(w);
    }
    for (const r of q.evaluation.improvementSuggestions || []) {
      if (recommendations.length < 5 && !recommendations.includes(r)) recommendations.push(r);
    }
  }

  return {
    overallAssessment: `Completed ${rubric.evaluatedCount} evaluated question(s) for ${interview.jobRole} (${interview.difficulty}) with an overall score of ${rubric.overallScore}/100.`,
    strongestAreas: strengths.length > 0 ? strengths : ['Consistent participation across questions.'],
    weakestAreas: weaknesses.length > 0 ? weaknesses : ['Continue deepening technical edge-case coverage.'],
    communicationAssessment: `Communication & clarity averaged ${rubric.communicationClarity}/100 across evaluated answers.`,
    technicalReadiness: `Technical accuracy averaged ${rubric.technicalAccuracy}/100 and conceptual understanding averaged ${rubric.conceptualUnderstanding}/100.`,
    recommendations:
      recommendations.length > 0
        ? recommendations
        : ['Review the suggested model answers and study topics for each question.'],
  };
}

const reportSummarySchema = {
  type: Type.OBJECT,
  properties: {
    overallAssessment: { type: Type.STRING },
    strongestAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
    weakestAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
    communicationAssessment: { type: Type.STRING },
    technicalReadiness: { type: Type.STRING },
    recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'overallAssessment',
    'strongestAreas',
    'weakestAreas',
    'communicationAssessment',
    'technicalReadiness',
    'recommendations',
  ],
};

async function generateSummaryWithGemini(interview, rubric, questions) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (
    !apiKey ||
    apiKey === 'your_gemini_api_key' ||
    !model ||
    model === 'your_available_gemini_model'
  ) {
    return buildDeterministicSummary(interview, rubric, questions);
  }

  const evalSnippets = questions
    .filter((q) => q.evaluation)
    .map((q, idx) => ({
      qNumber: idx + 1,
      category: q.category,
      topic: q.topic,
      score: q.evaluation.overallScore,
      strengths: q.evaluation.strengths,
      weaknesses: q.evaluation.weaknesses,
    }));

  const prompt = `You are a senior technical interview coach writing an executive performance summary.
Use ONLY the stored evaluation metrics below. Do NOT invent scores or facts.

Interview Role: ${interview.jobRole}
Difficulty: ${interview.difficulty}
Interview Type: ${interview.interviewType}
Stored Rubric Averages:
- Overall Score: ${rubric.overallScore}/100
- Technical Accuracy: ${rubric.technicalAccuracy}/100
- Conceptual Understanding: ${rubric.conceptualUnderstanding}/100
- Relevance: ${rubric.relevance}/100
- Communication & Clarity: ${rubric.communicationClarity}/100
- Completeness: ${rubric.completeness}/100

Question Evaluations:
${JSON.stringify(evalSnippets).slice(0, 12000)}

Provide concise, constructive, accurate feedback grounded in these numbers.`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: reportSummarySchema,
          temperature: 0.25,
        },
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Report summary timeout')), GEMINI_TIMEOUT_MS)
      ),
    ]);

    const parsed = JSON.parse(response.text);
    return {
      overallAssessment: String(parsed.overallAssessment || ''),
      strongestAreas: Array.isArray(parsed.strongestAreas) ? parsed.strongestAreas.map(String) : [],
      weakestAreas: Array.isArray(parsed.weakestAreas) ? parsed.weakestAreas.map(String) : [],
      communicationAssessment: String(parsed.communicationAssessment || ''),
      technicalReadiness: String(parsed.technicalReadiness || ''),
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.map(String) : [],
    };
  } catch (err) {
    console.warn('Gemini report summary fallback:', err.message);
    return buildDeterministicSummary(interview, rubric, questions);
  }
}

/**
 * Retrieves or generates a complete Interview Performance Report.
 * Reuses saved report unless forceRegenerate is true.
 */
export async function getOrGenerateInterviewReport(
  interviewId,
  userId,
  { forceRegenerate = false } = {}
) {
  const details = await getInterviewDetails(interviewId, userId);
  const { interview, questions, progress } = details;

  const rubric = computeRubricAverages(questions);
  const categoryBreakdown = computeCategoryBreakdown(questions);
  const questionBreakdown = questions.map((q, idx) => ({
    questionNumber: idx + 1,
    questionId: q.questionId,
    questionText: q.questionText,
    category: q.category,
    topic: q.topic,
    isFollowUp: q.isFollowUp,
    score: q.evaluation ? q.evaluation.overallScore : 0,
    evaluated: Boolean(q.evaluation),
  }));

  let savedReport = forceRegenerate ? null : await getSavedReport(interviewId, userId);

  if (!savedReport) {
    const summary = await generateSummaryWithGemini(interview, rubric, questions);
    savedReport = await upsertInterviewReport(interviewId, userId, {
      overallScore: rubric.overallScore,
      performanceGrade: computeGrade(rubric.overallScore),
      ...summary,
    });
  }

  return {
    interview,
    progress,
    rubric,
    categoryBreakdown,
    questionBreakdown,
    questions,
    report: savedReport,
  };
}
