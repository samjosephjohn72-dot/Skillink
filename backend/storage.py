"""Storage abstraction for SkillLink.

Supports:
- JSON file persistence (default development mode using data/sample_students.json and data/subjects.json)
- Optional SQLite local persistence (when SKILLLINK_STORAGE_BACKEND=sqlite)
- PostgreSQL connection detection via DATABASE_URL (documented schema in backend/db_schema.sql)
"""
import json
import os
import sqlite3
from typing import Dict, List, Any, Tuple

import config
from core.student import Student


class StorageBackend:
    """Manages loading and persisting students and subjects."""

    def __init__(self) -> None:
        self.backend_mode = os.getenv("SKILLLINK_STORAGE_BACKEND", "json").strip().lower()
        if self.backend_mode not in ("json", "sqlite"):
            self.backend_mode = "json"
        self.sqlite_path = os.getenv(
            "SKILLLINK_SQLITE_PATH",
            os.path.join(config.DATA_DIR, "skilllink_dev.db"),
        )
        self.database_url = os.getenv("DATABASE_URL", "").strip()

        if self.backend_mode == "sqlite":
            self._init_sqlite()

    def _init_sqlite(self) -> None:
        with sqlite3.connect(self.sqlite_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS students (
                    id TEXT PRIMARY KEY,
                    payload TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS subjects (
                    id TEXT PRIMARY KEY,
                    payload TEXT NOT NULL
                )
                """
            )
            # Seed from JSON files on first run if empty
            cur = conn.execute("SELECT COUNT(*) FROM students")
            if cur.fetchone()[0] == 0 and os.path.exists(config.STUDENTS_FILE):
                with open(config.STUDENTS_FILE, "r", encoding="utf-8") as f:
                    for item in json.load(f):
                        conn.execute(
                            "INSERT OR REPLACE INTO students (id, payload) VALUES (?, ?)",
                            (item["id"], json.dumps(item)),
                        )
            cur = conn.execute("SELECT COUNT(*) FROM subjects")
            if cur.fetchone()[0] == 0 and os.path.exists(config.SUBJECTS_FILE):
                with open(config.SUBJECTS_FILE, "r", encoding="utf-8") as f:
                    for item in json.load(f):
                        conn.execute(
                            "INSERT OR REPLACE INTO subjects (id, payload) VALUES (?, ?)",
                            (item["id"], json.dumps(item)),
                        )
            conn.commit()

    def load_students(self) -> List[Student]:
        if self.backend_mode == "sqlite":
            with sqlite3.connect(self.sqlite_path) as conn:
                rows = conn.execute("SELECT payload FROM students ORDER BY id").fetchall()
            return [Student.from_dict(json.loads(r[0])) for r in rows]

        with open(config.STUDENTS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        return [Student.from_dict(d) for d in data]

    def save_students(self, students: List[Student]) -> None:
        data = [s.to_dict(anonymize=False) for s in students]
        if self.backend_mode == "sqlite":
            with sqlite3.connect(self.sqlite_path) as conn:
                conn.execute("DELETE FROM students")
                for item in data:
                    conn.execute(
                        "INSERT INTO students (id, payload) VALUES (?, ?)",
                        (item["id"], json.dumps(item)),
                    )
                conn.commit()
            return

        with open(config.STUDENTS_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

    def load_subjects(self) -> List[Dict[str, Any]]:
        if self.backend_mode == "sqlite":
            with sqlite3.connect(self.sqlite_path) as conn:
                rows = conn.execute("SELECT payload FROM subjects").fetchall()
            return [json.loads(r[0]) for r in rows]

        with open(config.SUBJECTS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)

    def reset_to_sample_data(self) -> Tuple[List[Student], List[Dict[str, Any]]]:
        with open(config.STUDENTS_FILE, "r", encoding="utf-8") as f:
            students = [Student.from_dict(d) for d in json.load(f)]
        with open(config.SUBJECTS_FILE, "r", encoding="utf-8") as f:
            subjects = json.load(f)
        if self.backend_mode == "sqlite":
            self.save_students(students)
            with sqlite3.connect(self.sqlite_path) as conn:
                conn.execute("DELETE FROM subjects")
                for item in subjects:
                    conn.execute(
                        "INSERT INTO subjects (id, payload) VALUES (?, ?)",
                        (item["id"], json.dumps(item)),
                    )
                conn.commit()
        return students, subjects
