"""SkillLink FastAPI Application.

Preserves all existing Flask API semantics and core graph algorithms while adding:
- Pydantic request/response validation
- Environment-configured CORS
- Health check endpoint (/api/health)
- Strict anonymization masking (never exposing real_name when anonymize=true)
- Optional static serving of the built React frontend (frontend/dist)
"""
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

import config
from backend.schemas import (
    BipartiteMatchRequest,
    CustomCohortRequest,
    GenerateCohortRequest,
    HealthResponse,
    LouvainRequest,
    PreviewRandomStudentsRequest,
    RandomSingleStudentRequest,
    StudentCreateRequest,
    StudentInferRequest,
    SubjectCreateRequest,
)
from backend.storage import StorageBackend
from core.benchmark import BenchmarkEvaluator
from core.bipartite_matcher import BipartiteMatcher
from core.centrality_analyzer import CentralityAnalyzer
from core.community_detector import CommunityDetector
from core.generator import (
    generate_random_subject_profile,
    generate_single_random_student_data,
    generate_single_random_student_profile,
    generate_student_cohort,
    generate_subject_catalog,
)
from core.graph_builder import GraphBuilder
from core.student import Student

# Load allowed CORS origins from environment; default to local Vite dev server only
_default_origins = "http://localhost:5173,http://127.0.0.1:5173"
_raw_origins = os.getenv("SKILLLINK_CORS_ORIGINS", _default_origins)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app = FastAPI(
    title="SkillLink API",
    description="Graph-based peer skill-matching and study-group network API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

storage = StorageBackend()
CURRENT_STUDENTS: List[Student] = storage.load_students()
SUBJECT_CATALOG: List[Dict[str, Any]] = storage.load_subjects()


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"status": "error", "message": str(exc.detail)},
    )


def _serialize_student(student: Student, anonymize: bool = False) -> Dict[str, Any]:
    data = student.to_dict(anonymize=anonymize)
    if anonymize:
        data.pop("real_name", None)
    return data


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="skilllink-api",
        storage_backend=storage.backend_mode,
        database_configured=bool(storage.database_url),
        database_connected=False,  # PostgreSQL driver is not active in dev fallback
        student_count=len(CURRENT_STUDENTS),
        subject_count=len(SUBJECT_CATALOG),
    )


@app.get("/api/summary")
def get_summary() -> Dict[str, Any]:
    students = CURRENT_STUDENTS
    builder = GraphBuilder(students)
    g_collab = builder.build_general_graph()
    g_dir = builder.build_directed_graph()

    active_sub_ids = [sub["id"] for sub in SUBJECT_CATALOG]
    total_strengths = sum(
        sum(1 for sub_id in active_sub_ids if s.can_help(sub_id, min_strength=config.MIN_SKILL_FOR_HELPER))
        for s in students
    )
    total_needs = sum(
        sum(1 for sub_id in active_sub_ids if s.needs_help(sub_id, max_score=config.MIN_SKILL_FOR_HELPER))
        for s in students
    )

    return {
        "status": "success",
        "data": {
            "student_count": len(students),
            "subjects_count": len(SUBJECT_CATALOG),
            "tutoring_edges_count": g_dir.number_of_edges(),
            "collaboration_edges_count": g_collab.number_of_edges(),
            "total_declared_strengths": total_strengths,
            "total_declared_needs": total_needs,
            "batch_average_skill": round(sum(s.average_skill() for s in students) / max(1, len(students)), 2),
        },
    }


@app.get("/api/students")
def list_students(anonymize: bool = Query(default=False)) -> Dict[str, Any]:
    return {
        "status": "success",
        "anonymized": anonymize,
        "students": [_serialize_student(s, anonymize=anonymize) for s in CURRENT_STUDENTS],
    }


@app.post("/api/students", status_code=201)
def create_student(payload: StudentCreateRequest) -> Dict[str, Any]:
    existing_ids = {s.id.upper() for s in CURRENT_STUDENTS}
    if payload.id:
        candidate_id = payload.id.strip().upper()
        if candidate_id in existing_ids:
            raise HTTPException(status_code=409, detail=f"Student ID '{candidate_id}' already exists.")
    else:
        idx = len(CURRENT_STUDENTS) + 1
        candidate_id = f"S{100 + idx}"
        while candidate_id.upper() in existing_ids:
            idx += 1
            candidate_id = f"S{100 + idx}"

    courses = payload.courses if payload.courses is not None else sorted(
        list(set(list(payload.skills.keys()) + list(payload.needs.keys())))
    )
    student = Student(
        student_id=candidate_id,
        name=payload.name,
        batch=payload.batch,
        skills=payload.skills,
        needs=payload.needs,
        availability=payload.availability or ["Mon_Eve", "Wed_Eve"],
        past_rating=payload.past_rating,
        courses=courses,
        indirect_signals=payload.indirect_signals,
    )
    CURRENT_STUDENTS.append(student)
    storage.save_students(CURRENT_STUDENTS)
    return {"status": "success", "student": _serialize_student(student, anonymize=False)}


@app.post("/api/students/infer")
def infer_student(payload: StudentInferRequest) -> Dict[str, Any]:
    new_id = payload.id or f"S{100 + len(CURRENT_STUDENTS) + 1}"
    student = Student.infer_from_survey(
        student_id=new_id,
        name=payload.name,
        batch=payload.batch,
        course_grades=payload.course_grades,
        quiz_scores=payload.quiz_scores,
        past_projects=payload.past_projects,
        aspirations=payload.aspirations,
        availability=payload.availability,
        past_rating=payload.past_rating,
    )
    return {"status": "success", "inferred_profile": _serialize_student(student, anonymize=False)}


@app.get("/api/graph")
def get_graph(
    type: str = Query(default="directed"),
    subject: Optional[str] = Query(default=None),
    threshold: float = Query(default=config.DEFAULT_MATCH_THRESHOLD, ge=0.0, le=1.0),
    w1: float = Query(default=config.DEFAULT_WEIGHTS["skill_depth"], ge=0.0, le=1.0),
    w2: float = Query(default=config.DEFAULT_WEIGHTS["availability_overlap"], ge=0.0, le=1.0),
    w3: float = Query(default=config.DEFAULT_WEIGHTS["past_rating"], ge=0.0, le=1.0),
) -> Dict[str, Any]:
    graph_type = "directed" if type == "directed" else "general"
    subject_filter = None if (not subject or subject == "ALL") else subject

    custom_weights = {"skill_depth": w1, "availability_overlap": w2, "past_rating": w3}
    builder = GraphBuilder(CURRENT_STUDENTS, weights=custom_weights)
    detector = CommunityDetector(CURRENT_STUDENTS, weights=custom_weights)
    comm_res = detector.detect_communities()
    community_map = comm_res.get("community_map", {})

    analyzer = CentralityAnalyzer(CURRENT_STUDENTS, weights=custom_weights)
    cent_res = analyzer.analyze(community_map=community_map)
    bridge_ids = [c["student_id"] for c in cent_res.get("top_connectors", [])]

    vis_data = builder.to_vis_network_format(
        graph_type=graph_type,
        subject_filter=subject_filter,
        threshold=threshold,
        community_map=community_map,
        highlight_bridges=bridge_ids,
    )
    return {"status": "success", "data": vis_data}


def _execute_matching(params: BipartiteMatchRequest) -> Dict[str, Any]:
    custom_weights = {
        "skill_depth": params.w1,
        "availability_overlap": params.w2,
        "past_rating": params.w3,
    }
    matcher = BipartiteMatcher(CURRENT_STUDENTS, weights=custom_weights)
    if params.subject == "ALL":
        result = matcher.find_all_subject_matches(
            threshold=params.threshold,
            algorithm=params.algorithm,
        )
    else:
        result = matcher.find_matches_for_subject(
            subject=params.subject,
            threshold=params.threshold,
            algorithm=params.algorithm,
            helper_capacity=params.capacity,
        )
    return {"status": "success", "data": result}


@app.get("/api/match/bipartite")
def run_bipartite_matching_get(
    subject: str = Query(default="OS"),
    algorithm: str = Query(default="max_weight"),
    threshold: float = Query(default=config.DEFAULT_MATCH_THRESHOLD, ge=0.0, le=1.0),
    capacity: int = Query(default=1, ge=1, le=10),
    w1: float = Query(default=config.DEFAULT_WEIGHTS["skill_depth"], ge=0.0, le=1.0),
    w2: float = Query(default=config.DEFAULT_WEIGHTS["availability_overlap"], ge=0.0, le=1.0),
    w3: float = Query(default=config.DEFAULT_WEIGHTS["past_rating"], ge=0.0, le=1.0),
) -> Dict[str, Any]:
    if algorithm not in ("hopcroft_karp", "max_weight"):
        raise HTTPException(status_code=400, detail="algorithm must be 'hopcroft_karp' or 'max_weight'.")
    params = BipartiteMatchRequest(
        subject=subject,
        algorithm=algorithm,  # type: ignore[arg-type]
        threshold=threshold,
        capacity=capacity,
        w1=w1,
        w2=w2,
        w3=w3,
    )
    return _execute_matching(params)


@app.post("/api/match/bipartite")
def run_bipartite_matching_post(params: BipartiteMatchRequest) -> Dict[str, Any]:
    return _execute_matching(params)


def _execute_louvain(params: LouvainRequest) -> Dict[str, Any]:
    detector = CommunityDetector(CURRENT_STUDENTS)
    result = detector.detect_communities(
        fairness_tolerance=params.tolerance,
        max_swaps=params.max_swaps,
        num_groups=params.num_groups,
    )
    return {"status": "success", "data": result}


@app.get("/api/communities/louvain")
def run_louvain_get(
    tolerance: float = Query(default=config.DEFAULT_FAIRNESS_TOLERANCE, ge=0.05, le=3.0),
    max_swaps: int = Query(default=config.MAX_FAIRNESS_SWAPS, ge=0, le=100),
    num_groups: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    parsed_groups: Optional[int] = None
    if num_groups and num_groups.strip().lower() not in ("auto", "", "null", "none"):
        try:
            parsed_groups = int(num_groups)
            if parsed_groups < 1:
                raise ValueError
        except ValueError:
            raise HTTPException(status_code=400, detail="num_groups must be a positive integer or 'auto'.")
    return _execute_louvain(
        LouvainRequest(tolerance=tolerance, max_swaps=max_swaps, num_groups=parsed_groups)
    )


@app.post("/api/communities/louvain")
def run_louvain_post(params: LouvainRequest) -> Dict[str, Any]:
    return _execute_louvain(params)


@app.get("/api/centrality")
def run_centrality_analysis() -> Dict[str, Any]:
    detector = CommunityDetector(CURRENT_STUDENTS)
    comm_res = detector.detect_communities()
    community_map = comm_res.get("community_map", {})

    analyzer = CentralityAnalyzer(CURRENT_STUDENTS)
    result = analyzer.analyze(community_map=community_map)
    return {"status": "success", "data": result}


@app.get("/api/benchmark")
def run_benchmark(subject: str = Query(default="OS")) -> Dict[str, Any]:
    evaluator = BenchmarkEvaluator(CURRENT_STUDENTS)
    bipartite_comp = evaluator.run_bipartite_comparison(subject=subject)
    fairness_comp = evaluator.run_study_group_fairness_comparison()
    return {
        "status": "success",
        "data": {
            "bipartite_benchmark": bipartite_comp,
            "fairness_benchmark": fairness_comp,
        },
    }


@app.get("/api/subjects")
def list_subjects() -> Dict[str, Any]:
    return {"status": "success", "subjects": SUBJECT_CATALOG}


@app.post("/api/subjects", status_code=201)
def create_subject(payload: SubjectCreateRequest) -> Dict[str, Any]:
    if any(s["id"] == payload.id for s in SUBJECT_CATALOG):
        raise HTTPException(status_code=409, detail=f"Subject '{payload.id}' already exists.")
    new_sub = {
        "id": payload.id,
        "name": payload.name or payload.id,
        "category": payload.category,
        "icon": payload.icon,
        "description": payload.description,
    }
    SUBJECT_CATALOG.append(new_sub)
    return {"status": "success", "subject": new_sub, "subjects": SUBJECT_CATALOG}


@app.get("/api/random_subject")
def get_random_subject() -> Dict[str, Any]:
    existing_ids = [s["id"] for s in SUBJECT_CATALOG]
    return {"status": "success", "data": generate_random_subject_profile(existing_ids=existing_ids)}


@app.get("/api/random_student")
def get_random_student() -> Dict[str, Any]:
    return {"status": "success", "data": generate_single_random_student_data(SUBJECT_CATALOG)}


@app.get("/api/cohort/preview_random_subjects")
def preview_random_subjects_get(count: int = Query(default=7, ge=2, le=25)) -> Dict[str, Any]:
    return {"status": "success", "subjects": generate_subject_catalog(count)}


@app.post("/api/cohort/preview_random_subjects")
def preview_random_subjects_post(count: int = 7) -> Dict[str, Any]:
    clamped = max(2, min(count, 25))
    return {"status": "success", "subjects": generate_subject_catalog(clamped)}


@app.post("/api/cohort/preview_random_students")
def preview_random_students(payload: PreviewRandomStudentsRequest) -> Dict[str, Any]:
    subjects = payload.subjects or SUBJECT_CATALOG
    students = generate_student_cohort(payload.count, subjects)
    return {"status": "success", "students": [_serialize_student(s) for s in students]}


@app.post("/api/cohort/random_single_student")
def random_single_student(payload: RandomSingleStudentRequest) -> Dict[str, Any]:
    subjects = payload.subjects or SUBJECT_CATALOG
    profile = generate_single_random_student_profile(
        subjects,
        student_id=payload.student_id,
        existing_names=payload.existing_names,
    )
    return {"status": "success", "student": profile}


@app.post("/api/cohort/custom")
def apply_custom_cohort(payload: CustomCohortRequest) -> Dict[str, Any]:
    global CURRENT_STUDENTS, SUBJECT_CATALOG
    cleaned_subjects = []
    seen_sub_ids = set()
    for idx, s in enumerate(payload.subjects):
        sub_id = str(s.get("id", f"SUB_{idx+1}")).strip().upper() or f"SUB_{idx+1}"
        if sub_id in seen_sub_ids:
            raise HTTPException(status_code=400, detail=f"Duplicate subject code '{sub_id}' found.")
        seen_sub_ids.add(sub_id)
        cleaned_subjects.append(
            {
                "id": sub_id,
                "name": str(s.get("name", sub_id)).strip(),
                "category": str(s.get("category", "Computer Science")).strip(),
                "icon": str(s.get("icon", "book")).strip(),
                "description": str(s.get("description", "")).strip(),
            }
        )

    subject_ids = [s["id"] for s in cleaned_subjects]
    cleaned_students: List[Student] = []
    for idx, d in enumerate(payload.students):
        stu_id = str(d.get("id", f"S{101+idx}")).strip().upper() or f"S{101+idx}"
        name = str(d.get("name", f"Student {idx+1}")).strip()
        batch = str(d.get("batch", "S5 CSE(AI)")).strip()
        skills_raw = d.get("skills", {})
        needs_raw = d.get("needs", {})
        skills: Dict[str, float] = {}
        needs: Dict[str, float] = {}
        for sid in subject_ids:
            if sid in skills_raw:
                try:
                    val = float(skills_raw[sid])
                    if val > 0:
                        skills[sid] = round(max(0.0, min(10.0, val)), 1)
                except (ValueError, TypeError):
                    pass
            if sid in needs_raw:
                try:
                    nval = float(needs_raw[sid])
                    if nval > 0:
                        needs[sid] = round(max(0.0, min(10.0, nval)), 1)
                except (ValueError, TypeError):
                    pass
        avail = d.get("availability")
        if not avail or not isinstance(avail, list):
            avail = ["Mon_Eve", "Wed_Eve"]
        try:
            rating = round(max(1.0, min(5.0, float(d.get("past_rating", 4.5)))), 1)
        except (ValueError, TypeError):
            rating = 4.5
        courses_val = d.get("courses")
        if not courses_val or not isinstance(courses_val, list):
            courses_val = list(set(list(skills.keys()) + list(needs.keys()))) or list(subject_ids)
        courses_val = [c for c in courses_val if c in subject_ids] or list(subject_ids)

        cleaned_students.append(
            Student(
                student_id=stu_id,
                name=name,
                batch=batch,
                skills=skills,
                needs=needs,
                availability=avail,
                past_rating=rating,
                courses=courses_val,
                indirect_signals=d.get("indirect_signals", {}),
            )
        )

    SUBJECT_CATALOG = cleaned_subjects
    CURRENT_STUDENTS = cleaned_students
    return {
        "status": "success",
        "message": f"Successfully configured cohort with {len(CURRENT_STUDENTS)} students and {len(SUBJECT_CATALOG)} subjects.",
        "student_count": len(CURRENT_STUDENTS),
        "subject_count": len(SUBJECT_CATALOG),
        "subjects": SUBJECT_CATALOG,
        "students": [_serialize_student(s) for s in CURRENT_STUDENTS],
    }


@app.post("/api/generate_cohort")
def generate_cohort(payload: GenerateCohortRequest) -> Dict[str, Any]:
    global CURRENT_STUDENTS, SUBJECT_CATALOG
    new_subjects = generate_subject_catalog(payload.num_subjects)
    new_students = generate_student_cohort(payload.num_students, new_subjects)
    SUBJECT_CATALOG = new_subjects
    CURRENT_STUDENTS = new_students
    return {
        "status": "success",
        "message": f"Successfully generated cohort of {len(CURRENT_STUDENTS)} students and {len(SUBJECT_CATALOG)} subjects.",
        "student_count": len(CURRENT_STUDENTS),
        "subject_count": len(SUBJECT_CATALOG),
        "subjects": SUBJECT_CATALOG,
        "students": [_serialize_student(s) for s in CURRENT_STUDENTS],
    }


@app.post("/api/reset")
def reset_dataset() -> Dict[str, Any]:
    global CURRENT_STUDENTS, SUBJECT_CATALOG
    CURRENT_STUDENTS, SUBJECT_CATALOG = storage.reset_to_sample_data()
    return {
        "status": "success",
        "message": "Dataset reset to standard benchmark cohort (24 students, 7 subjects).",
        "student_count": len(CURRENT_STUDENTS),
        "subject_count": len(SUBJECT_CATALOG),
        "subjects": SUBJECT_CATALOG,
    }


# Serve built React frontend in production when frontend/dist exists
_FRONTEND_DIST = Path(config.BASE_DIR) / "frontend" / "dist"
if _FRONTEND_DIST.is_dir():
    _assets_dir = _FRONTEND_DIST / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = _FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(_FRONTEND_DIST / "index.html"))
