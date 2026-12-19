import pool from '../config/db.js';

const PROFILE_FIELDS = [
  'fullName',
  'email',
  'phone',
  'education',
  'college',
  'degree',
  'specialization',
  'graduationYear',
  'experienceLevel',
  'technicalSkills',
  'careerInterests',
];

function calculateCompletion(profile) {
  const filledCount = PROFILE_FIELDS.filter((field) => {
    const value = profile[field];
    return value !== null && value !== undefined && String(value).trim() !== '';
  }).length;
  return Math.round((filledCount / PROFILE_FIELDS.length) * 100);
}

/**
 * GET /api/profile
 * Fetches the authenticated candidate's profile and completion percentage.
 */
export async function getProfile(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT
         u.user_id,
         u.full_name,
         u.email,
         p.phone,
         p.education,
         p.college,
         p.degree,
         p.specialization,
         p.graduation_year,
         p.experience_level,
         p.technical_skills,
         p.career_interests,
         p.updated_at
       FROM users u
       LEFT JOIN candidate_profiles p ON u.user_id = p.user_id
       WHERE u.user_id = ?`,
      [req.user.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Candidate account not found.',
      });
    }

    const row = rows[0];
    const profile = {
      userId: row.user_id,
      fullName: row.full_name || '',
      email: row.email || '',
      phone: row.phone || '',
      education: row.education || '',
      college: row.college || '',
      degree: row.degree || '',
      specialization: row.specialization || '',
      graduationYear: row.graduation_year || '',
      experienceLevel: row.experience_level || '',
      technicalSkills: row.technical_skills || '',
      careerInterests: row.career_interests || '',
      updatedAt: row.updated_at,
    };

    return res.status(200).json({
      success: true,
      profile,
      completionPercentage: calculateCompletion(profile),
    });
  } catch (error) {
    console.error('Get profile error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to load candidate profile.',
    });
  }
}

/**
 * PUT /api/profile
 * Updates the authenticated candidate's profile information.
 */
export async function updateProfile(req, res) {
  const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
  const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
  const education = typeof req.body.education === 'string' ? req.body.education.trim() : '';
  const college = typeof req.body.college === 'string' ? req.body.college.trim() : '';
  const degree = typeof req.body.degree === 'string' ? req.body.degree.trim() : '';
  const specialization =
    typeof req.body.specialization === 'string' ? req.body.specialization.trim() : '';
  const graduationYearRaw = req.body.graduationYear;
  const experienceLevel =
    typeof req.body.experienceLevel === 'string' ? req.body.experienceLevel.trim() : '';
  const technicalSkills =
    typeof req.body.technicalSkills === 'string' ? req.body.technicalSkills.trim() : '';
  const careerInterests =
    typeof req.body.careerInterests === 'string' ? req.body.careerInterests.trim() : '';

  if (!fullName || fullName.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Full name must be at least 2 characters long.',
    });
  }

  if (phone && !/^[+\d\s()-]{7,25}$/.test(phone)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid phone number.',
    });
  }

  let graduationYear = null;
  if (graduationYearRaw !== undefined && graduationYearRaw !== null && String(graduationYearRaw).trim() !== '') {
    const parsedYear = Number(graduationYearRaw);
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2040) {
      return res.status(400).json({
        success: false,
        message: 'Graduation year must be a valid year between 1950 and 2040.',
      });
    }
    graduationYear = parsedYear;
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    await connection.query(
      'UPDATE users SET full_name = ? WHERE user_id = ?',
      [fullName, req.user.userId]
    );

    await connection.query(
      `INSERT INTO candidate_profiles (
         user_id, phone, education, college, degree, specialization,
         graduation_year, experience_level, technical_skills, career_interests
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         phone = VALUES(phone),
         education = VALUES(education),
         college = VALUES(college),
         degree = VALUES(degree),
         specialization = VALUES(specialization),
         graduation_year = VALUES(graduation_year),
         experience_level = VALUES(experience_level),
         technical_skills = VALUES(technical_skills),
         career_interests = VALUES(career_interests)`,
      [
        req.user.userId,
        phone || null,
        education || null,
        college || null,
        degree || null,
        specialization || null,
        graduationYear,
        experienceLevel || null,
        technicalSkills || null,
        careerInterests || null,
      ]
    );

    await connection.commit();
    return getProfile(req, res);
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    console.error('Update profile error:', error.code || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to update candidate profile.',
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
