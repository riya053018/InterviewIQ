import pool from './db.js';

const TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(191) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS candidate_profiles (
    profile_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    phone VARCHAR(30) DEFAULT NULL,
    education VARCHAR(150) DEFAULT NULL,
    college VARCHAR(191) DEFAULT NULL,
    degree VARCHAR(150) DEFAULT NULL,
    specialization VARCHAR(150) DEFAULT NULL,
    graduation_year INT UNSIGNED DEFAULT NULL,
    experience_level VARCHAR(60) DEFAULT NULL,
    technical_skills TEXT DEFAULT NULL,
    career_interests TEXT DEFAULT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (profile_id),
    UNIQUE KEY uq_candidate_profiles_user (user_id),
    CONSTRAINT fk_candidate_profiles_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS resumes (
    resume_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    extracted_text LONGTEXT NOT NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (resume_id),
    KEY idx_resumes_user (user_id),
    CONSTRAINT fk_resumes_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS resume_analyses (
    analysis_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    resume_id INT UNSIGNED NOT NULL,
    professional_summary TEXT DEFAULT NULL,
    skills_json JSON DEFAULT NULL,
    education_json JSON DEFAULT NULL,
    experience_json JSON DEFAULT NULL,
    projects_json JSON DEFAULT NULL,
    strengths_json JSON DEFAULT NULL,
    weaknesses_json JSON DEFAULT NULL,
    recommendations_json JSON DEFAULT NULL,
    suggested_roles_json JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (analysis_id),
    KEY idx_resume_analyses_resume (resume_id),
    CONSTRAINT fk_resume_analyses_resume
      FOREIGN KEY (resume_id) REFERENCES resumes (resume_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS job_matches (
    match_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    resume_id INT UNSIGNED NOT NULL,
    job_title VARCHAR(191) NOT NULL,
    job_description MEDIUMTEXT NOT NULL,
    match_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    matching_skills_json JSON DEFAULT NULL,
    missing_skills_json JSON DEFAULT NULL,
    recommendations_json JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (match_id),
    KEY idx_job_matches_resume (resume_id),
    CONSTRAINT fk_job_matches_resume
      FOREIGN KEY (resume_id) REFERENCES resumes (resume_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS interviews (
    interview_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    job_role VARCHAR(150) NOT NULL,
    experience_level VARCHAR(60) NOT NULL,
    difficulty VARCHAR(30) NOT NULL,
    interview_type VARCHAR(60) NOT NULL,
    total_questions INT UNSIGNED NOT NULL,
    duration_minutes INT UNSIGNED NOT NULL,
    focus_topics VARCHAR(500) DEFAULT NULL,
    use_resume TINYINT(1) NOT NULL DEFAULT 1,
    use_job_description TINYINT(1) NOT NULL DEFAULT 0,
    job_description MEDIUMTEXT DEFAULT NULL,
    status ENUM('in_progress', 'completed', 'abandoned') NOT NULL DEFAULT 'in_progress',
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (interview_id),
    KEY idx_interviews_user_status (user_id, status),
    KEY idx_interviews_created (created_at),
    CONSTRAINT fk_interviews_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS questions (
    question_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    interview_id INT UNSIGNED NOT NULL,
    parent_question_id INT UNSIGNED DEFAULT NULL,
    question_text TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    topic VARCHAR(150) DEFAULT NULL,
    difficulty VARCHAR(30) NOT NULL,
    expected_concepts_json JSON DEFAULT NULL,
    evaluation_criteria_json JSON DEFAULT NULL,
    suggested_time_seconds INT UNSIGNED NOT NULL DEFAULT 180,
    is_follow_up TINYINT(1) NOT NULL DEFAULT 0,
    question_order INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (question_id),
    KEY idx_questions_interview_order (interview_id, question_order),
    KEY idx_questions_parent (parent_question_id),
    CONSTRAINT fk_questions_interview
      FOREIGN KEY (interview_id) REFERENCES interviews (interview_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT fk_questions_parent
      FOREIGN KEY (parent_question_id) REFERENCES questions (question_id)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS answers (
    answer_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    question_id INT UNSIGNED NOT NULL,
    interview_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    answer_text LONGTEXT NOT NULL,
    response_time_seconds INT UNSIGNED NOT NULL DEFAULT 0,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (answer_id),
    UNIQUE KEY uq_answers_question (question_id),
    KEY idx_answers_interview (interview_id),
    KEY idx_answers_user (user_id),
    CONSTRAINT fk_answers_question
      FOREIGN KEY (question_id) REFERENCES questions (question_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT fk_answers_interview
      FOREIGN KEY (interview_id) REFERENCES interviews (interview_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT fk_answers_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS evaluations (
    evaluation_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    answer_id INT UNSIGNED NOT NULL,
    technical_accuracy DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    conceptual_understanding DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    relevance DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    communication_clarity DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    completeness DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    overall_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    strengths_json JSON DEFAULT NULL,
    weaknesses_json JSON DEFAULT NULL,
    incorrect_concepts_json JSON DEFAULT NULL,
    improvement_suggestions_json JSON DEFAULT NULL,
    sample_answer LONGTEXT DEFAULT NULL,
    study_topics_json JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (evaluation_id),
    UNIQUE KEY uq_evaluations_answer (answer_id),
    CONSTRAINT fk_evaluations_answer
      FOREIGN KEY (answer_id) REFERENCES answers (answer_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS interview_reports (
    report_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    interview_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    overall_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    performance_grade VARCHAR(10) NOT NULL DEFAULT 'N/A',
    overall_assessment TEXT DEFAULT NULL,
    strongest_areas_json JSON DEFAULT NULL,
    weakest_areas_json JSON DEFAULT NULL,
    communication_assessment TEXT DEFAULT NULL,
    technical_readiness TEXT DEFAULT NULL,
    recommendations_json JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (report_id),
    UNIQUE KEY uq_interview_reports_interview (interview_id),
    KEY idx_interview_reports_user (user_id),
    CONSTRAINT fk_interview_reports_interview
      FOREIGN KEY (interview_id) REFERENCES interviews (interview_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    CONSTRAINT fk_interview_reports_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS learning_roadmaps (
    roadmap_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    target_role VARCHAR(150) NOT NULL,
    summary TEXT DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (roadmap_id),
    KEY idx_learning_roadmaps_user (user_id),
    CONSTRAINT fk_learning_roadmaps_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS roadmap_topics (
    topic_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    roadmap_id INT UNSIGNED NOT NULL,
    title VARCHAR(200) NOT NULL,
    why_important TEXT DEFAULT NULL,
    current_weakness TEXT DEFAULT NULL,
    priority ENUM('High', 'Medium', 'Low') NOT NULL DEFAULT 'Medium',
    learning_order INT UNSIGNED NOT NULL DEFAULT 1,
    practical_exercises_json JSON DEFAULT NULL,
    suggested_projects_json JSON DEFAULT NULL,
    estimated_duration VARCHAR(60) DEFAULT NULL,
    status ENUM('not_started', 'in_progress', 'completed') NOT NULL DEFAULT 'not_started',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (topic_id),
    KEY idx_roadmap_topics_roadmap (roadmap_id, learning_order),
    CONSTRAINT fk_roadmap_topics_roadmap
      FOREIGN KEY (roadmap_id) REFERENCES learning_roadmaps (roadmap_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS user_settings (
    setting_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    preferred_difficulty ENUM('Easy', 'Medium', 'Hard') NOT NULL DEFAULT 'Medium',
    preferred_interview_type VARCHAR(60) NOT NULL DEFAULT 'Technical Interview',
    preferred_question_count INT UNSIGNED NOT NULL DEFAULT 5,
    preferred_duration INT UNSIGNED NOT NULL DEFAULT 15,
    preferred_job_role VARCHAR(150) NOT NULL DEFAULT 'Full Stack Developer',
    enable_resume_questions TINYINT(1) NOT NULL DEFAULT 1,
    enable_jd_questions TINYINT(1) NOT NULL DEFAULT 0,
    enable_follow_up_questions TINYINT(1) NOT NULL DEFAULT 1,
    voice_enabled TINYINT(1) NOT NULL DEFAULT 1,
    auto_read_questions TINYINT(1) NOT NULL DEFAULT 0,
    read_aloud_enabled TINYINT(1) NOT NULL DEFAULT 1,
    speech_language VARCHAR(20) NOT NULL DEFAULT 'en-US',
    preferred_voice VARCHAR(150) NOT NULL DEFAULT '',
    speech_rate DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    manual_text_fallback TINYINT(1) NOT NULL DEFAULT 1,
    theme ENUM('light', 'dark', 'system') NOT NULL DEFAULT 'light',
    notification_preferences JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (setting_id),
    UNIQUE KEY uq_user_settings_user (user_id),
    CONSTRAINT fk_user_settings_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

/**
 * Safely ensures all Phase 2 and Phase 3 tables exist in the configured MySQL database
 * without deleting or overwriting any existing records.
 */
export async function ensureDatabaseTables() {
  for (const sql of TABLE_STATEMENTS) {
    await pool.query(sql);
  }
}
