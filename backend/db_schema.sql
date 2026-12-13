-- SkillLink PostgreSQL Relational Schema
-- Intended for production deployments when DATABASE_URL is configured.
-- Local development defaults to JSON (data/sample_students.json) or SQLite.

CREATE TABLE IF NOT EXISTS subjects (
    id VARCHAR(24) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'Computer Science',
    icon VARCHAR(32) NOT NULL DEFAULT 'book',
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    batch VARCHAR(64) NOT NULL DEFAULT 'S5 CSE(AI)',
    past_rating NUMERIC(3, 2) NOT NULL DEFAULT 4.50 CHECK (past_rating >= 1.00 AND past_rating <= 5.00),
    availability JSONB NOT NULL DEFAULT '[]'::jsonb,
    courses JSONB NOT NULL DEFAULT '[]'::jsonb,
    indirect_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_subject_scores (
    student_id VARCHAR(32) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject_id VARCHAR(24) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL CHECK (role IN ('skill', 'need')),
    score NUMERIC(4, 2) NOT NULL CHECK (score >= 0.00 AND score <= 10.00),
    PRIMARY KEY (student_id, subject_id, role)
);

CREATE INDEX IF NOT EXISTS idx_student_subject_role ON student_subject_scores (subject_id, role);
