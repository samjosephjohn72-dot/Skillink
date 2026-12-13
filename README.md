# SkillLink: A Graph-Based Peer Skill-Matching Network for College Students

**Group No:** 14  
**Semester & Dept:** S5 CSE(AI)  
**Submitted By:** Rafida C M, Srikanth S, Adarsh C R, Sam Joseph John  
**Domain:** Graph Theory / Data Structures & Algorithms Application  

---

## 📌 Executive Summary & Motivation

Within college campuses, students possess complementary academic strengths and learning gaps. Currently, peer study groups and tutoring connections happen informally, inefficiently, and inequitably—relying on word-of-mouth or scattered group chats. 

Furthermore, students face a **social hesitation barrier**: they fear judgment when publicly disclosing weaknesses, or worry about being overwhelmed with requests if they declare strengths. Crucially, academic competence is **non-binary**: a student can excel at Machine Learning (helper role) while struggling with Operating Systems (learner role).

**SkillLink** models the student body as a **weighted, directed graph**, applying established graph algorithms to:
1. **Discover optimal 1-to-1 peer tutoring matches** using **Hopcroft-Karp & Maximum-Weight Bipartite Matching**.
2. **Detect natural study groups and project teams** using **Louvain Modularity**, augmented with an innovative **Post-Processing Fairness Check & Swap** that eliminates skill-homogeneous clustering.
3. **Identify structural connector students** bridging otherwise isolated skill communities using **Degree and Betweenness Centrality**.
4. **Alleviate social hesitation** through **indirect skill signal inference** (course grades, quiz scores, project topics, and positively framed learning aspirations) while keeping individual profiles private until matched.

---

## 🏗️ Architecture & Component Design

```
c:\Maths\
├── app.py                     # Flask web server & REST API endpoints
├── config.py                  # System hyperparameters & edge weight coefficients
├── run.py                     # One-click dashboard launcher
├── Project Synopsis.md        # Original project specification
├── core/
│   ├── student.py             # Multi-subject student model & indirect signal inference
│   ├── graph_builder.py       # Directed tutoring graph & undirected collaboration graph
│   ├── bipartite_matcher.py   # Hopcroft-Karp & Maximum Weight bipartite matching
│   ├── community_detector.py  # Louvain modularity + post-processing fairness swap
│   ├── centrality_analyzer.py # Degree & Betweenness centrality + bridge detection
│   └── benchmark.py           # Evaluation against ad-hoc / random / greedy baselines
├── data/
│   ├── sample_students.json   # 24 realistic student profiles (S5 CSE AI)
│   └── subjects.json          # Curriculum catalog (DSA, ML, OS, CN, DBMS, LA, WEB)
├── static/
│   ├── css/style.css          # Glassmorphic dark theme design system
│   └── js/
│       ├── app.js             # Main frontend controller & reactive state
│       ├── graph_visualizer.js # Vis.js dynamic network visualization wrapper
│       └── vis-network.min.js # Offline-capable network visualization engine
├── templates/
│   └── index.html             # Multi-tab visual dashboard
└── tests/
    └── test_algorithms.py     # Comprehensive automated test suite
```

---

## 📐 Mathematical Formulations & Graph Algorithms

### 1. Multi-Subject Directed Weight Formula (Section 4.1 & 4.2)
For a learner $A$ needing subject $S$ and a helper $B$ qualified in $S$:
$$W(A \to B, S) = w_1 \cdot \left(\frac{\text{Skill}_B(S)}{10}\right) + w_2 \cdot \text{AvailabilityOverlap}(A, B) + w_3 \cdot \left(\frac{\text{Rating}_B}{5}\right)$$
- Defaults: $w_1 = 0.50$ (helper skill depth), $w_2 = 0.30$ (schedule fit), $w_3 = 0.20$ (peer rating).
- An edge is created only if $W(A \to B, S) \ge \text{threshold}$ (default $0.40$).

### 2. Bipartite Matching (Hopcroft-Karp & Maximum Weight Matching) (Section 5.1)
- Bipartite graph $G = (U, V, E)$, where $U$ represents students with a verified need in subject $S$, and $V$ represents qualified helpers.
- **Hopcroft-Karp**: Finds maximum cardinality matching in $O(E \sqrt{V})$ using alternating BFS level graphs and augmenting DFS paths.
- **Maximum-Weight Bipartite Optimization**: Solves the assignment problem to maximize the sum of composite weights $\sum W(u, v)$ without overloading helpers.

### 3. Louvain Modularity with Fairness Balancing (Section 5.2)
- **Phase 1: Raw Louvain**: Maximizes modularity $Q$:
  $$Q = \frac{1}{2m} \sum_{i,j} \left[ A_{ij} - \frac{k_i k_j}{2m} \right] \delta(c_i, c_j)$$
  *Notice:* Optimizing purely for link density segregates students into high-skill vs low-skill clusters.
- **Phase 2: Fairness Check & Swaps**: Computes global mean $\mu_{all}$ and cluster means $\mu(C_k)$.
  If $|\mu(C_k) - \mu_{all}| > \Delta$, strategic swaps are executed between the highest-skill and lowest-skill clusters, dramatically reducing skill disparity ($\approx 50-100\%$) with negligible modularity cost.

### 4. Centrality & Bridge Connectors (Section 5.3 & 6)
- **Degree Centrality**: $C_D(v) = \frac{\text{deg}(v)}{n - 1}$ (identifies active helpers).
- **Betweenness Centrality**:
  $$C_B(v) = \sum_{s \ne v \ne t} \frac{\sigma_{st}(v)}{\sigma_{st}}$$
  Identifies key connector students who sit on critical shortest paths, bridging distinct peer cohorts.
- **Network Resilience**: Measures component fragmentation and path length inflation when top connector nodes are removed.

---

## 🚀 Running the Upgraded Application (FastAPI + React)

### Stack Overview
- **Frontend (`frontend/`)**: React 19, TypeScript, Vite, Tailwind CSS, Lucide icons, Recharts, and Vis.js (`vis-network` / `vis-data`).
- **Backend (`backend/`)**: FastAPI + Pydantic v2 wrapping the existing `core/` graph algorithms (`NetworkX`, `NumPy`). The legacy Flask entrypoint (`app.py` / `run.py`) is also preserved for backward compatibility.
- **Persistence**: Local development uses JSON (`data/sample_students.json`, `data/subjects.json`) by default, or SQLite (`SKILLLINK_STORAGE_BACKEND=sqlite`). A PostgreSQL schema is provided in `backend/db_schema.sql` for production deployments.

### Environment Variables
See `.env.example` for all supported variables:
- `SKILLLINK_CORS_ORIGINS`: Comma-separated allowed frontend origins (defaults to `http://localhost:5173,http://127.0.0.1:5173` in development).
- `SKILLLINK_STORAGE_BACKEND`: `json` (default) or `sqlite`.
- `SKILLLINK_SQLITE_PATH`: Optional path to the SQLite database file (defaults to `data/skilllink_dev.db`).
- `DATABASE_URL`: Optional PostgreSQL connection string for production deployments.
- `VITE_API_BASE_URL`: Optional API base URL for the frontend (defaults to empty string, using Vite's `/api` proxy in dev or same-origin in production).

### 1. Start the FastAPI Backend
```powershell
pip install -r requirements.txt
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
Health check: `GET http://127.0.0.1:8000/api/health`

### 2. Start the React Frontend (Development)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (Vite proxies `/api/*` requests to `http://127.0.0.1:8000`).

### 3. Production Build & Single-Server Deployment
```powershell
cd frontend
npm run build
cd ..
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```
When `frontend/dist/` exists, `backend/main.py` automatically serves the compiled React SPA alongside `/api/*`.

### 4. Database & Staged PostgreSQL Migration Plan
PostgreSQL is **not** active in the default local development environment (`/api/health` reports `database_connected: false`). To migrate to PostgreSQL in production:
1. Provision a PostgreSQL instance and apply `backend/db_schema.sql` (`subjects`, `students`, `student_subject_scores`).
2. Add `psycopg[binary]` or `asyncpg` + SQLAlchemy to `requirements.txt` and implement a `PostgresStorageBackend` in `backend/storage.py` matching `load_students`, `save_students`, `load_subjects`, and `reset_to_sample_data`.
3. Seed initial rows from `data/sample_students.json` and `data/subjects.json`, then set `DATABASE_URL` in your deployment environment.

### 5. Running Automated Tests
```powershell
python -m unittest discover -s tests
```

### Legacy Flask Dashboard (Preserved)
```powershell
python run.py
```
Open `http://127.0.0.1:5000`.

---

## 📊 Evaluation & Empirical Comparison (Section 8)

| Metric | SkillLink (Graph Matching) | Greedy (First-Come First-Served) | Ad-Hoc (Word-of-Mouth / Random) |
|---|---|---|---|
| **Matching Paradigm** | Global Bipartite Optimization | Local greedy assignment | Informal / Random acquaintance |
| **Total Match Satisfaction** | **5.69** *(Highest)* | 4.88 | 5.24 |
| **Coverage Rate** | **100%** | Starves later students | Suboptimal pairings |
| **Helper Overload Collision** | **Guaranteed 0 collisions** | Severe tutor hoarding | Uncoordinated |
| **Cluster Skill Disparity (Std)** | **Equilibrated (Fairness Swap)** | Imbalanced | Random disparity |

---

## 👥 Authors (Group 14)
- **Rafida C M**
- **Srikanth S**
- **Adarsh C R**
- **Sam Joseph John**
Department of Computer Science & Engineering (Artificial Intelligence), Semester 5.
