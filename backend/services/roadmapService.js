import { GoogleGenAI, Type } from '@google/genai';
import {
  getLatestRoadmapForUser,
  saveNewRoadmapForUser,
  getRoadmapInputContext,
} from '../models/roadmapModel.js';

const GEMINI_TIMEOUT_MS = 35000;

const roadmapSchema = {
  type: Type.OBJECT,
  properties: {
    targetRole: { type: Type.STRING },
    summary: { type: Type.STRING },
    topics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          whyImportant: { type: Type.STRING },
          currentWeakness: { type: Type.STRING },
          priority: { type: Type.STRING }, // High | Medium | Low
          learningOrder: { type: Type.INTEGER },
          practicalExercises: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimatedDuration: { type: Type.STRING },
        },
        required: [
          'title',
          'whyImportant',
          'currentWeakness',
          'priority',
          'learningOrder',
          'practicalExercises',
          'suggestedProjects',
          'estimatedDuration',
        ],
      },
    },
  },
  required: ['targetRole', 'summary', 'topics'],
};

function buildFallbackRoadmap(targetRole, context) {
  const studyTopics = Array.from(
    new Set(context.evaluations.flatMap((e) => e.studyTopics || []))
  ).slice(0, 3);

  const topics = [
    {
      title: studyTopics[0] || `${targetRole} Core Fundamentals`,
      whyImportant: `Essential foundation for ${targetRole} technical interviews.`,
      currentWeakness: 'Identified from recent interview evaluation gaps.',
      priority: 'High',
      learningOrder: 1,
      practicalExercises: [
        'Solve 5 targeted conceptual and coding exercises on core fundamentals.',
        'Write concise 2-minute explanations for key trade-offs.',
      ],
      suggestedProjects: [`Build a focused ${targetRole} mini-module with unit tests.`],
      estimatedDuration: '1 week',
    },
    {
      title: studyTopics[1] || 'Problem Solving & Data Structures',
      whyImportant: 'Directly evaluated in technical and coding interview rounds.',
      currentWeakness: 'Needs faster, structured walkthroughs under time pressure.',
      priority: 'High',
      learningOrder: 2,
      practicalExercises: [
        'Practice explaining time/space complexity before coding.',
        'Complete 6 medium-difficulty problems with edge-case checklists.',
      ],
      suggestedProjects: ['Create an annotated problem-solving journal.'],
      estimatedDuration: '1–2 weeks',
    },
    {
      title: studyTopics[2] || 'System Design & Practical Architecture',
      whyImportant: 'Demonstrates real-world engineering judgment.',
      currentWeakness: 'Strengthen scalability and failure-mode reasoning.',
      priority: 'Medium',
      learningOrder: 3,
      practicalExercises: [
        'Diagram API, database schema, and caching for a sample service.',
      ],
      suggestedProjects: ['Document architecture trade-offs in one portfolio project.'],
      estimatedDuration: '1 week',
    },
    {
      title: 'Structured Communication & Behavioral Storytelling',
      whyImportant: 'Improves clarity and completeness scores across all questions.',
      currentWeakness: 'Make answers concise and structured using STAR.',
      priority: 'Low',
      learningOrder: 4,
      practicalExercises: [
        'Record 3 voice mock answers and review clarity and pacing.',
      ],
      suggestedProjects: ['Prepare 4 STAR stories from your projects.'],
      estimatedDuration: '4 days',
    },
  ];

  return {
    targetRole,
    summary: `Personalized preparation roadmap for ${targetRole} prioritized by recent interview performance and skill gaps.`,
    topics,
  };
}

export async function getOrGenerateRoadmap(userId, { forceRegenerate = false, targetRole: requestedRole } = {}) {
  if (!forceRegenerate) {
    const existing = await getLatestRoadmapForUser(userId);
    if (existing) {
      return existing;
    }
  }

  const context = await getRoadmapInputContext(userId);
  const targetRole =
    (typeof requestedRole === 'string' && requestedRole.trim()) ||
    context.recentInterviews[0]?.job_role ||
    context.profile?.career_interests ||
    'Software Developer';

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  let roadmapPayload = null;

  if (
    apiKey &&
    apiKey !== 'your_gemini_api_key' &&
    model &&
    model !== 'your_available_gemini_model'
  ) {
    const prompt = `You are a senior career mentor creating a personalized interview preparation roadmap.
Target Role: ${targetRole}
Candidate Technical Skills: ${context.profile?.technical_skills || 'Not specified'}
Experience Level: ${context.profile?.experience_level || 'Not specified'}

Recent Interview Evaluations (scores & gaps):
${JSON.stringify(context.evaluations).slice(0, 10000)}

Resume Analysis Weaknesses:
${JSON.stringify(context.resumeWeaknesses || {}).slice(0, 4000)}

Requirements:
1. Generate 6 to 8 specific, actionable roadmap topics tailored to ${targetRole} and the candidate's actual weaknesses/study topics above.
2. Assign priority strictly as "High", "Medium", or "Low".
3. Order learningOrder sequentially starting from 1 (High priority first, then Medium, then Low).
4. Include concrete practicalExercises and suggestedProjects for each topic.`;

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: roadmapSchema,
            temperature: 0.3,
          },
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Roadmap generation timeout')), GEMINI_TIMEOUT_MS)
        ),
      ]);

      const parsed = JSON.parse(response.text);
      const validTopics = (Array.isArray(parsed.topics) ? parsed.topics : [])
        .map((t, idx) => ({
          title: String(t.title || '').trim(),
          whyImportant: String(t.whyImportant || '').trim(),
          currentWeakness: String(t.currentWeakness || '').trim(),
          priority: ['High', 'Medium', 'Low'].includes(t.priority) ? t.priority : 'Medium',
          learningOrder: Number.parseInt(t.learningOrder, 10) || idx + 1,
          practicalExercises: Array.isArray(t.practicalExercises)
            ? t.practicalExercises.map(String)
            : [],
          suggestedProjects: Array.isArray(t.suggestedProjects)
            ? t.suggestedProjects.map(String)
            : [],
          estimatedDuration: String(t.estimatedDuration || '1 week'),
        }))
        .filter((t) => t.title.length > 0);

      if (validTopics.length > 0) {
        roadmapPayload = {
          targetRole: String(parsed.targetRole || targetRole),
          summary: String(parsed.summary || ''),
          topics: validTopics,
        };
      }
    } catch (err) {
      console.warn('Gemini roadmap fallback:', err.message);
    }
  }

  if (!roadmapPayload) {
    roadmapPayload = buildFallbackRoadmap(targetRole, context);
  }

  return saveNewRoadmapForUser(userId, roadmapPayload);
}
