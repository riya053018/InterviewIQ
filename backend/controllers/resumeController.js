import fs from 'fs/promises';
import pool from '../config/db.js';
import { extractTextFromPdf } from '../services/pdfService.js';
import {
  analyzeResumeWithGemini,
  matchResumeToJobWithGemini,
} from '../services/geminiService.js';
import { parseJsonColumn } from '../utils/validation.js';

async function safeDeleteFile(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Failed to delete file:', error.code || error.message);
    }
  }
}

function formatAnalysisRow(row) {
  if (!row) return null;
  const skillsData = parseJsonColumn(row.skills_json, {});
  const weaknessesData = parseJsonColumn(row.weaknesses_json, {});
  const recommendationsData = parseJsonColumn(row.recommendations_json, {});

  return {
    analysisId: row.analysis_id,
    resumeId: row.resume_id,
    professionalSummary: row.professional_summary || '',
    technicalSkills: Array.isArray(skillsData)
      ? skillsData
      : skillsData.technicalSkills || [],
    programmingLanguages: skillsData.programmingLanguages || [],
    frameworksAndTools: skillsData.frameworksAndTools || [],
    certifications: skillsData.certifications || [],
    educationDetails: parseJsonColumn(row.education_json, []),
    workExperience: parseJsonColumn(row.experience_json, []),
    projects: parseJsonColumn(row.projects_json, []),
    strengths: parseJsonColumn(row.strengths_json, []),
    missingOrWeakSkills: Array.isArray(weaknessesData)
      ? weaknessesData
      : weaknessesData.missingOrWeakSkills || [],
    areasForImprovement: weaknessesData.areasForImprovement || [],
    suggestedJobRoles: parseJsonColumn(row.suggested_roles_json, []),
    resumeImprovementRecommendations: Array.isArray(recommendationsData)
      ? recommendationsData
      : recommendationsData.resumeImprovementRecommendations || [],
    createdAt: row.created_at,
  };
}

function formatMatchRow(row) {
  if (!row) return null;
  const recs = parseJsonColumn(row.recommendations_json, {});
  return {
    matchId: row.match_id,
    resumeId: row.resume_id,
    jobTitle: row.job_title,
    jobDescription: row.job_description,
    matchPercentage: Number(row.match_percentage),
    matchingSkills: parseJsonColumn(row.matching_skills_json, []),
    missingSkills: parseJsonColumn(row.missing_skills_json, []),
    relevantProjectsAndExperience: recs.relevantProjectsAndExperience || [],
    skillGaps: recs.skillGaps || [],
    recommendationsToImproveMatch: recs.recommendationsToImproveMatch || [],
    suggestedTopicsToStudy: recs.suggestedTopicsToStudy || [],
    resumeImprovementSuggestions: recs.resumeImprovementSuggestions || [],
    assessmentNote:
      recs.assessmentNote ||
      'This match percentage is an AI-generated indicative estimate, not a guaranteed hiring probability.',
    createdAt: row.created_at,
  };
}

/**
 * POST /api/resume/upload
 * Uploads a PDF resume, extracts text, and replaces any existing resume for the user.
 */
export async function uploadResume(req, res) {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Please select a PDF resume file to upload.',
    });
  }

  const uploadedPath = req.file.path;

  try {
    const extractedText = await extractTextFromPdf(uploadedPath);

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Remove existing resume(s) for this user to keep one active resume per candidate
      const [existingResumes] = await connection.query(
        'SELECT resume_id, file_path FROM resumes WHERE user_id = ?',
        [req.user.userId]
      );

      for (const old of existingResumes) {
        await safeDeleteFile(old.file_path);
        await connection.query('DELETE FROM resumes WHERE resume_id = ?', [old.resume_id]);
      }

      const [insertResult] = await connection.query(
        `INSERT INTO resumes (user_id, original_filename, stored_filename, file_path, extracted_text)
         VALUES (?, ?, ?, ?, ?)`,
        [
          req.user.userId,
          req.file.originalname,
          req.file.filename,
          uploadedPath,
          extractedText,
        ]
      );

      await connection.commit();

      return res.status(201).json({
        success: true,
        message: 'Resume uploaded and text extracted successfully.',
        resume: {
          resumeId: insertResult.insertId,
          originalFilename: req.file.originalname,
          textLength: extractedText.length,
          uploadedAt: new Date().toISOString(),
        },
      });
    } catch (dbError) {
      await connection.rollback().catch(() => {});
      await safeDeleteFile(uploadedPath);
      throw dbError;
    } finally {
      connection.release();
    }
  } catch (error) {
    await safeDeleteFile(uploadedPath);
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error('Resume upload error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to process uploaded resume.',
    });
  }
}

/**
 * GET /api/resume
 * Returns the authenticated user's active resume, latest AI analysis, and recent job matches.
 */
export async function getResume(req, res) {
  try {
    const [resumes] = await pool.query(
      `SELECT resume_id, original_filename, CHAR_LENGTH(extracted_text) AS text_length, uploaded_at
       FROM resumes
       WHERE user_id = ?
       ORDER BY uploaded_at DESC
       LIMIT 1`,
      [req.user.userId]
    );

    if (resumes.length === 0) {
      return res.status(200).json({
        success: true,
        resume: null,
        latestAnalysis: null,
        jobMatches: [],
      });
    }

    const resumeRow = resumes[0];

    const [analyses] = await pool.query(
      `SELECT * FROM resume_analyses
       WHERE resume_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [resumeRow.resume_id]
    );

    const [matches] = await pool.query(
      `SELECT * FROM job_matches
       WHERE resume_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
      [resumeRow.resume_id]
    );

    return res.status(200).json({
      success: true,
      resume: {
        resumeId: resumeRow.resume_id,
        originalFilename: resumeRow.original_filename,
        textLength: resumeRow.text_length,
        uploadedAt: resumeRow.uploaded_at,
      },
      latestAnalysis: analyses.length > 0 ? formatAnalysisRow(analyses[0]) : null,
      jobMatches: matches.map(formatMatchRow),
    });
  } catch (error) {
    console.error('Get resume error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to load resume details.',
    });
  }
}

/**
 * DELETE /api/resume/:id
 * Deletes a specific resume owned by the authenticated user and its stored PDF file.
 */
export async function deleteResume(req, res) {
  const resumeId = Number(req.params.id);
  if (!Number.isInteger(resumeId) || resumeId <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Invalid resume ID.',
    });
  }

  try {
    const [rows] = await pool.query(
      'SELECT resume_id, user_id, file_path FROM resumes WHERE resume_id = ?',
      [resumeId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resume not found.',
      });
    }

    if (rows[0].user_id !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this resume.',
      });
    }

    await safeDeleteFile(rows[0].file_path);
    await pool.query('DELETE FROM resumes WHERE resume_id = ? AND user_id = ?', [
      resumeId,
      req.user.userId,
    ]);

    return res.status(200).json({
      success: true,
      message: 'Resume deleted successfully.',
    });
  } catch (error) {
    console.error('Delete resume error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete resume.',
    });
  }
}

/**
 * POST /api/resume/analyze
 * Runs Gemini AI analysis on the authenticated user's uploaded resume.
 */
export async function analyzeResume(req, res) {
  try {
    const [resumes] = await pool.query(
      `SELECT resume_id, extracted_text
       FROM resumes
       WHERE user_id = ?
       ORDER BY uploaded_at DESC
       LIMIT 1`,
      [req.user.userId]
    );

    if (resumes.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Please upload a PDF resume before running AI analysis.',
      });
    }

    const resume = resumes[0];
    const analysis = await analyzeResumeWithGemini(resume.extracted_text);

    const skillsPayload = {
      technicalSkills: analysis.technicalSkills,
      programmingLanguages: analysis.programmingLanguages,
      frameworksAndTools: analysis.frameworksAndTools,
      certifications: analysis.certifications,
    };

    const weaknessesPayload = {
      missingOrWeakSkills: analysis.missingOrWeakSkills,
      areasForImprovement: analysis.areasForImprovement,
    };

    const recommendationsPayload = {
      resumeImprovementRecommendations: analysis.resumeImprovementRecommendations,
    };

    const [insertResult] = await pool.query(
      `INSERT INTO resume_analyses (
         resume_id, professional_summary, skills_json, education_json,
         experience_json, projects_json, strengths_json, weaknesses_json,
         recommendations_json, suggested_roles_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        resume.resume_id,
        analysis.professionalSummary,
        JSON.stringify(skillsPayload),
        JSON.stringify(analysis.educationDetails),
        JSON.stringify(analysis.workExperience),
        JSON.stringify(analysis.projects),
        JSON.stringify(analysis.strengths),
        JSON.stringify(weaknessesPayload),
        JSON.stringify(recommendationsPayload),
        JSON.stringify(analysis.suggestedJobRoles),
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Resume analysis completed.',
      analysis: {
        analysisId: insertResult.insertId,
        resumeId: resume.resume_id,
        ...analysis,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error('Analyze resume error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to analyze resume.',
    });
  }
}

/**
 * POST /api/resume/match
 * Compares the authenticated user's resume against a target job description using Gemini.
 */
export async function matchJobDescription(req, res) {
  const jobTitle = typeof req.body.jobTitle === 'string' ? req.body.jobTitle.trim() : '';
  const jobDescription =
    typeof req.body.jobDescription === 'string' ? req.body.jobDescription.trim() : '';

  if (!jobTitle || jobTitle.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a target job title.',
    });
  }

  if (!jobDescription || jobDescription.length < 30) {
    return res.status(400).json({
      success: false,
      message: 'Please paste a job description (at least 30 characters).',
    });
  }

  try {
    const [resumes] = await pool.query(
      `SELECT resume_id, extracted_text
       FROM resumes
       WHERE user_id = ?
       ORDER BY uploaded_at DESC
       LIMIT 1`,
      [req.user.userId]
    );

    if (resumes.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Please upload a PDF resume before matching against a job description.',
      });
    }

    const resume = resumes[0];
    const matchResult = await matchResumeToJobWithGemini(
      resume.extracted_text,
      jobTitle,
      jobDescription
    );

    const recommendationsPayload = {
      relevantProjectsAndExperience: matchResult.relevantProjectsAndExperience,
      skillGaps: matchResult.skillGaps,
      recommendationsToImproveMatch: matchResult.recommendationsToImproveMatch,
      suggestedTopicsToStudy: matchResult.suggestedTopicsToStudy,
      resumeImprovementSuggestions: matchResult.resumeImprovementSuggestions,
      assessmentNote: matchResult.assessmentNote,
    };

    const [insertResult] = await pool.query(
      `INSERT INTO job_matches (
         resume_id, job_title, job_description, match_percentage,
         matching_skills_json, missing_skills_json, recommendations_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        resume.resume_id,
        jobTitle,
        jobDescription,
        matchResult.matchPercentage,
        JSON.stringify(matchResult.matchingSkills),
        JSON.stringify(matchResult.missingSkills),
        JSON.stringify(recommendationsPayload),
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Job match analysis completed.',
      match: {
        matchId: insertResult.insertId,
        resumeId: resume.resume_id,
        jobTitle,
        jobDescription,
        ...matchResult,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error('Job match error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate job match report.',
    });
  }
}
