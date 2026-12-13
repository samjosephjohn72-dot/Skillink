export interface HealthResponse {
  status: string;
  service: string;
  storage_backend: string;
  database_configured: boolean;
  database_connected: boolean;
  student_count: number;
  subject_count: number;
}

export interface NetworkSummary {
  student_count: number;
  subjects_count: number;
  tutoring_edges_count: number;
  collaboration_edges_count: number;
  total_declared_strengths: number;
  total_declared_needs: number;
  batch_average_skill: number;
}

export interface SubjectItem {
  id: string;
  name: string;
  category: string;
  icon: string;
  description: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  real_name?: string;
  batch: string;
  skills: Record<string, number>;
  needs: Record<string, number>;
  availability: string[];
  past_rating: number;
  courses: string[];
  average_skill: number;
  indirect_signals?: Record<string, unknown>;
}

export interface CreateStudentPayload {
  id?: string;
  name: string;
  batch: string;
  skills: Record<string, number>;
  needs: Record<string, number>;
  availability: string[];
  past_rating: number;
  courses?: string[];
}

export interface MatchBreakdown {
  skill_depth_score: number;
  availability_overlap_score: number;
  helper_rating_score: number;
  learner_score?: number;
  helper_score?: number;
  score_differential?: number;
  eligible?: boolean;
}

export interface MatchPair {
  learner: StudentProfile;
  helper: StudentProfile;
  learner_score: number;
  helper_score: number;
  score_differential: number;
  subject: string;
  weight: number;
  breakdown: MatchBreakdown;
  common_availability: string[];
  algorithm_used: string;
}

export interface UnmatchedStudent extends StudentProfile {
  subject_score: number;
}

export interface SubjectMatchResult {
  subject: string;
  algorithm: string;
  matches: MatchPair[];
  unmatched_learners: UnmatchedStudent[];
  unmatched_helpers: UnmatchedStudent[];
  stats: {
    total_learners: number;
    total_helpers: number;
    matched_count: number;
    coverage_rate: number;
    total_weight: number;
    avg_weight: number;
  };
}

export interface AllSubjectsMatchResult {
  by_subject: Record<string, SubjectMatchResult>;
  overall_stats: {
    subjects_evaluated: number;
    total_matches_generated: number;
    aggregate_satisfaction_weight: number;
  };
}

export interface ClusterStats {
  mean_skill: number;
  min_skill: number;
  max_skill: number;
  std_skill: number;
}

export interface StudyCluster {
  cluster_id: number;
  members: StudentProfile[];
  size: number;
  stats: ClusterStats;
  deviation_from_global: number;
}

export interface SwapLogEntry {
  swap_number: number;
  high_cluster_id: number;
  low_cluster_id: number;
  transferred_to_low: { id: string; name: string; skill: number };
  transferred_to_high: { id: string; name: string; skill: number };
  gap_reduction: number;
  new_high_mean: number;
  new_low_mean: number;
}

export interface LouvainCommunitiesResult {
  global_mean_skill: number;
  num_groups_requested: number | null;
  num_groups_created: number;
  raw_louvain: {
    clusters: StudyCluster[];
    modularity: number;
    skill_disparity_std: number;
  };
  fairness_balanced: {
    clusters: StudyCluster[];
    modularity: number;
    skill_disparity_std: number;
    swaps_executed: number;
    swap_log: SwapLogEntry[];
  };
  tradeoff_analysis: {
    disparity_reduction_percent: number;
    modularity_cost_percent: number;
    explanation: string;
  };
  community_map: Record<string, number>;
}

export interface VisGraphNode {
  id: string;
  label: string;
  title?: string;
  shape?: string;
  size?: number;
  color?: {
    background: string;
    border: string;
    highlight?: { background: string; border: string };
  };
  borderWidth?: number;
  is_bridge?: boolean;
  student_profile?: {
    id: string;
    name: string;
    batch: string;
    avg_skill: number;
    skills: Record<string, number>;
    needs: Record<string, number>;
    availability: string[];
    past_rating: number;
    is_bridge: boolean;
    subject_scores: Record<string, number>;
    active_subject: string | null;
    active_subject_score: number | null;
    active_subject_is_helper: boolean | null;
  };
}

export interface VisGraphEdge {
  from: string;
  to: string;
  value?: number;
  title?: string;
  arrows?: string;
  label?: string;
  color?: { color: string; highlight: string };
}

export interface GraphResponseData {
  nodes: VisGraphNode[];
  edges: VisGraphEdge[];
  stats: {
    node_count: number;
    edge_count: number;
    density: number;
  };
}

export interface CentralityStudent {
  student_id: string;
  name: string;
  batch: string;
  betweenness_centrality: number;
  degree_centrality: number;
  incoming_requests_as_helper: number;
  outgoing_needs_as_learner: number;
  average_skill: number;
  is_connector: boolean;
  top_strengths: string[];
  top_needs: string[];
}

export interface ResilienceImpact {
  removed_connector: {
    id: string;
    name: string;
    betweenness: number;
  };
  components_after_removal: number;
  fragmentation_increase: number;
  avg_path_length_before: number;
  avg_path_length_after: number;
  path_length_increase_pct: number;
}

export interface CentralityResult {
  ranked_students: CentralityStudent[];
  top_connectors: CentralityStudent[];
  resilience_impact: ResilienceImpact[];
  network_summary: {
    total_nodes: number;
    total_edges: number;
    connected_components: number;
    baseline_avg_path_length: number;
  };
}

export interface BenchmarkMethodStats {
  name: string;
  matches_count: number;
  total_weight: number;
  coverage_rate: number;
  avg_match_quality: number;
}

export interface BenchmarkResult {
  bipartite_benchmark: {
    subject: string;
    total_learners?: number;
    total_helpers?: number;
    error?: string;
    methods?: {
      skilllink_graph: BenchmarkMethodStats;
      greedy_fcfs: BenchmarkMethodStats;
      adhoc_manual: BenchmarkMethodStats;
    };
    evaluation_metrics?: {
      weight_improvement_over_adhoc_pct: number;
      weight_improvement_over_greedy_pct: number;
      key_findings: string[];
    };
  };
  fairness_benchmark: {
    global_mean_skill: number;
    raw_louvain_unbalanced: {
      clusters_count: number;
      modularity: number;
      skill_disparity_std: number;
      cluster_averages: number[];
    };
    skilllink_fairness_balanced: {
      clusters_count: number;
      modularity: number;
      skill_disparity_std: number;
      swaps_executed: number;
      cluster_averages: number[];
    };
    disparity_reduction_pct: number;
    modularity_cost_pct: number;
    verdict: string;
  };
}
