"""Pydantic request and response schemas for SkillLink FastAPI backend."""
from typing import Dict, List, Optional, Any, Literal
from pydantic import BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    status: str
    service: str
    storage_backend: str
    database_configured: bool
    database_connected: bool
    student_count: int
    subject_count: int


class StudentCreateRequest(BaseModel):
    id: Optional[str] = Field(default=None, max_length=32)
    name: str = Field(..., min_length=1, max_length=120)
    batch: str = Field(default="S5 CSE(AI)", min_length=1, max_length=64)
    skills: Dict[str, float] = Field(default_factory=dict)
    needs: Dict[str, float] = Field(default_factory=dict)
    availability: List[str] = Field(default_factory=lambda: ["Mon_Eve", "Wed_Eve"])
    past_rating: float = Field(default=4.5, ge=1.0, le=5.0)
    courses: Optional[List[str]] = None
    indirect_signals: Dict[str, Any] = Field(default_factory=dict)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Student name cannot be empty.")
        return cleaned

    @field_validator("skills", "needs")
    @classmethod
    def validate_scores(cls, v: Dict[str, float]) -> Dict[str, float]:
        cleaned: Dict[str, float] = {}
        for k, val in v.items():
            code = str(k).strip().upper()
            if not code:
                continue
            num = float(val)
            if num < 0.0 or num > 10.0:
                raise ValueError(f"Score for {code} must be between 0.0 and 10.0.")
            cleaned[code] = round(num, 1)
        return cleaned


class StudentInferRequest(BaseModel):
    id: Optional[str] = Field(default=None, max_length=32)
    name: str = Field(default="Survey Respondent", min_length=1, max_length=120)
    batch: str = Field(default="S5 CSE(AI)", min_length=1, max_length=64)
    course_grades: Dict[str, str] = Field(default_factory=dict)
    quiz_scores: Dict[str, float] = Field(default_factory=dict)
    past_projects: List[Dict[str, str]] = Field(default_factory=list)
    aspirations: List[str] = Field(default_factory=list)
    availability: List[str] = Field(default_factory=lambda: ["Mon_Eve", "Wed_Eve"])
    past_rating: float = Field(default=4.5, ge=1.0, le=5.0)


class SubjectCreateRequest(BaseModel):
    id: str = Field(..., min_length=1, max_length=24)
    name: Optional[str] = Field(default=None, max_length=120)
    category: str = Field(default="Computer Science", max_length=64)
    icon: str = Field(default="book", max_length=32)
    description: str = Field(default="", max_length=300)

    @field_validator("id")
    @classmethod
    def normalize_id(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not cleaned:
            raise ValueError("Subject ID is required.")
        return cleaned


class BipartiteMatchRequest(BaseModel):
    subject: str = Field(default="OS", min_length=1, max_length=32)
    algorithm: Literal["hopcroft_karp", "max_weight"] = "max_weight"
    threshold: float = Field(default=0.40, ge=0.0, le=1.0)
    capacity: int = Field(default=1, ge=1, le=10)
    w1: float = Field(default=0.50, ge=0.0, le=1.0)
    w2: float = Field(default=0.30, ge=0.0, le=1.0)
    w3: float = Field(default=0.20, ge=0.0, le=1.0)


class LouvainRequest(BaseModel):
    tolerance: float = Field(default=0.65, ge=0.05, le=3.0)
    max_swaps: int = Field(default=25, ge=0, le=100)
    num_groups: Optional[int] = Field(default=None, ge=1, le=25)


class GenerateCohortRequest(BaseModel):
    num_students: int = Field(default=24, ge=4, le=100)
    num_subjects: int = Field(default=7, ge=2, le=25)


class CustomCohortRequest(BaseModel):
    subjects: List[Dict[str, Any]] = Field(..., min_length=2)
    students: List[Dict[str, Any]] = Field(..., min_length=4)


class PreviewRandomStudentsRequest(BaseModel):
    count: int = Field(default=24, ge=4, le=100)
    subjects: Optional[List[Dict[str, Any]]] = None


class RandomSingleStudentRequest(BaseModel):
    subjects: Optional[List[Dict[str, Any]]] = None
    student_id: Optional[str] = None
    existing_names: List[str] = Field(default_factory=list)
