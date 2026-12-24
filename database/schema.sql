SET NAMES utf8mb4;

CREATE TABLE classes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  academic_year VARCHAR(12) NOT NULL,
  homeroom_teacher_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role ENUM('siswa', 'guru', 'admin') NOT NULL DEFAULT 'siswa',
  username VARCHAR(50) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  class_id INT UNSIGNED NULL,
  font_scale ENUM('sm', 'md', 'lg') NOT NULL DEFAULT 'md',
  theme_mode ENUM('light', 'dark', 'high_contrast') NOT NULL DEFAULT 'light',
  is_peer_mentor_opt_in TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE classes
  ADD CONSTRAINT fk_classes_teacher FOREIGN KEY (homeroom_teacher_id)
  REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE topics (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(150) NOT NULL,
  description TEXT NULL,
  order_index SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  pdf_summary_path VARCHAR(255) NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT UNSIGNED NOT NULL,
  CONSTRAINT fk_topics_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE materials (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  topic_id INT UNSIGNED NOT NULL,
  format_type ENUM('text', 'illustration', 'video') NOT NULL,
  tier_level ENUM('dasar', 'menengah', 'lanjutan') NOT NULL DEFAULT 'dasar',
  title VARCHAR(150) NOT NULL,
  content_body MEDIUMTEXT NULL,
  media_url VARCHAR(255) NULL,
  transcript_text MEDIUMTEXT NULL,
  source_reference TEXT NOT NULL,
  is_required TINYINT(1) NOT NULL DEFAULT 1,
  order_index SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  curated_by INT UNSIGNED NOT NULL,
  INDEX idx_materials_topic_tier (topic_id, tier_level, order_index),
  CONSTRAINT fk_materials_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
  CONSTRAINT fk_materials_curator FOREIGN KEY (curated_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE student_topic_state (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  topic_id INT UNSIGNED NOT NULL,
  diagnostic_completed TINYINT(1) NOT NULL DEFAULT 0,
  preferred_format ENUM('text', 'illustration', 'video') NOT NULL DEFAULT 'text',
  current_pathway ENUM('dasar', 'menengah', 'lanjutan') NOT NULL DEFAULT 'dasar',
  last_two_avg_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  last_hint_independence DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  material_completion_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  latest_composite_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  retry_cycle_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_topic (user_id, topic_id),
  CONSTRAINT fk_sts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sts_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE material_progress (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  material_id INT UNSIGNED NOT NULL,
  is_completed TINYINT(1) NOT NULL DEFAULT 0,
  active_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  completed_at DATETIME NULL,
  UNIQUE KEY uq_user_material (user_id, material_id),
  CONSTRAINT fk_mp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_mp_material FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  topic_id INT UNSIGNED NOT NULL,
  category ENUM('diagnostic', 'practice', 'evaluation') NOT NULL,
  difficulty ENUM('dasar', 'menengah', 'lanjutan') NOT NULL DEFAULT 'dasar',
  question_type ENUM('mcq', 'topology_dnd', 'essay') NOT NULL,
  prompt_text TEXT NOT NULL,
  options_json JSON NULL,
  correct_answer_json JSON NULL,
  keyword_checklist_json JSON NULL,
  hint_1_text TEXT NOT NULL,
  hint_2_text TEXT NOT NULL,
  hint_2_image_url VARCHAR(255) NULL,
  explanation_text TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  INDEX idx_questions_lookup (topic_id, category, difficulty),
  CONSTRAINT fk_questions_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  topic_id INT UNSIGNED NOT NULL,
  attempt_type ENUM('diagnostic', 'practice', 'evaluation') NOT NULL,
  score_raw DECIMAL(5,2) NULL,
  score_final DECIMAL(5,2) NULL,
  total_hints_used SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  total_auto_hints SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  hint_independence_score DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  grading_status ENUM('auto_graded', 'pending_teacher', 'verified') NOT NULL DEFAULT 'auto_graded',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at DATETIME NULL,
  INDEX idx_attempts_user_topic (user_id, topic_id, submitted_at),
  INDEX idx_attempts_grading (grading_status),
  CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_attempts_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attempt_answers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id BIGINT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  user_response_json JSON NOT NULL,
  source_citation_text TEXT NULL,
  consecutive_wrong_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_correct TINYINT(1) NULL,
  auto_feedback_json JSON NULL,
  teacher_score DECIMAL(5,2) NULL,
  teacher_note TEXT NULL,
  verified_by INT UNSIGNED NULL,
  verified_at DATETIME NULL,
  UNIQUE KEY uq_attempt_question (attempt_id, question_id),
  CONSTRAINT fk_aa_attempt FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_aa_question FOREIGN KEY (question_id) REFERENCES questions(id),
  CONSTRAINT fk_aa_teacher FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE hint_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_answer_id BIGINT UNSIGNED NOT NULL,
  hint_level TINYINT UNSIGNED NOT NULL,
  is_auto_triggered TINYINT(1) NOT NULL DEFAULT 0,
  opened_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hint_once (attempt_answer_id, hint_level),
  CONSTRAINT fk_he_answer FOREIGN KEY (attempt_answer_id) REFERENCES attempt_answers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE teacher_escalations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  topic_id INT UNSIGNED NOT NULL,
  trigger_attempt_id BIGINT UNSIGNED NULL,
  retry_cycle_at_trigger TINYINT UNSIGNED NOT NULL,
  reason VARCHAR(200) NOT NULL,
  status ENUM('open', 'scheduled', 'resolved') NOT NULL DEFAULT 'open',
  assigned_teacher_id INT UNSIGNED NULL,
  teacher_resolution_note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  INDEX idx_escalations_queue (status, created_at),
  CONSTRAINT fk_esc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_esc_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
  CONSTRAINT fk_esc_attempt FOREIGN KEY (trigger_attempt_id) REFERENCES attempts(id) ON DELETE SET NULL,
  CONSTRAINT fk_esc_teacher FOREIGN KEY (assigned_teacher_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forum_threads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  topic_id INT UNSIGNED NOT NULL,
  author_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  is_anonymous TINYINT(1) NOT NULL DEFAULT 0,
  ethics_confirmed TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('active', 'hidden', 'locked') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_threads_topic (topic_id, status, created_at),
  CONSTRAINT fk_ft_topic FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
  CONSTRAINT fk_ft_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forum_replies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  thread_id BIGINT UNSIGNED NOT NULL,
  author_id INT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  is_anonymous TINYINT(1) NOT NULL DEFAULT 0,
  ethics_confirmed TINYINT(1) NOT NULL DEFAULT 1,
  is_peer_helper_badge TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('active', 'hidden') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fr_thread FOREIGN KEY (thread_id) REFERENCES forum_threads(id) ON DELETE CASCADE,
  CONSTRAINT fk_fr_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forum_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  target_type ENUM('thread', 'reply') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  reporter_id INT UNSIGNED NOT NULL,
  reason VARCHAR(200) NOT NULL,
  status ENUM('pending', 'reviewed', 'dismissed') NOT NULL DEFAULT 'pending',
  reviewed_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reports_status (status, created_at),
  CONSTRAINT fk_rep_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rep_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE anonymous_audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  teacher_id INT UNSIGNED NOT NULL,
  target_type ENUM('thread', 'reply') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(255) NOT NULL,
  viewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_aal_teacher FOREIGN KEY (teacher_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE empathy_messages (
  id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  context ENUM('two_wrong', 'break_reminder', 'retry_social', 'escalation') NOT NULL,
  message_text VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE screen_break_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  action_taken ENUM('taken_break', 'snoozed', 'dismissed') NOT NULL,
  triggered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sbl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
