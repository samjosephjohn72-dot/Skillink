import { API_BASE_URL } from '@/config/env';
import type {
  AllSubjectsMatchResult,
  BenchmarkResult,
  CentralityResult,
  CreateStudentPayload,
  GraphResponseData,
  HealthResponse,
  LouvainCommunitiesResult,
  NetworkSummary,
  StudentProfile,
  SubjectItem,
  SubjectMatchResult,
} from '@/types/api';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new ApiError(
      'Unable to reach the SkillLink API server. Ensure the backend is running.',
      0
    );
  }

  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    if (!response.ok) {
      throw new ApiError(`Request failed with HTTP ${response.status}`, response.status);
    }
  }

  if (!response.ok || payload?.status === 'error') {
    const detail =
      (typeof payload?.message === 'string' && payload.message) ||
      (typeof payload?.detail === 'string' && payload.detail) ||
      `Request failed with HTTP ${response.status}`;
    throw new ApiError(detail, response.status);
  }

  return payload as unknown as T;
}

export const api = {
  getHealth: () => requestJson<HealthResponse>('/api/health'),

  getSummary: async (): Promise<NetworkSummary> => {
    const res = await requestJson<{ data: NetworkSummary }>('/api/summary');
    return res.data;
  },

  getSubjects: async (): Promise<SubjectItem[]> => {
    const res = await requestJson<{ subjects: SubjectItem[] }>('/api/subjects');
    return res.subjects;
  },

  getStudents: async (anonymize = false): Promise<StudentProfile[]> => {
    const res = await requestJson<{ students: StudentProfile[] }>(
      `/api/students?anonymize=${anonymize ? 'true' : 'false'}`
    );
    return res.students;
  },

  createStudent: async (payload: CreateStudentPayload): Promise<StudentProfile> => {
    const res = await requestJson<{ student: StudentProfile }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.student;
  },

  runMatching: async (params: {
    subject: string;
    algorithm: 'hopcroft_karp' | 'max_weight';
    threshold: number;
    capacity: number;
  }): Promise<SubjectMatchResult | AllSubjectsMatchResult> => {
    const res = await requestJson<{ data: SubjectMatchResult | AllSubjectsMatchResult }>(
      '/api/match/bipartite',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    return res.data;
  },

  runCommunities: async (params: {
    num_groups: number | null;
    tolerance: number;
    max_swaps: number;
  }): Promise<LouvainCommunitiesResult> => {
    const res = await requestJson<{ data: LouvainCommunitiesResult }>(
      '/api/communities/louvain',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    return res.data;
  },

  getGraph: async (params: {
    type: 'directed' | 'general';
    subject: string;
    threshold: number;
  }): Promise<GraphResponseData> => {
    const qs = new URLSearchParams({
      type: params.type,
      subject: params.subject,
      threshold: String(params.threshold),
    });
    const res = await requestJson<{ data: GraphResponseData }>(`/api/graph?${qs.toString()}`);
    return res.data;
  },

  getCentrality: async (): Promise<CentralityResult> => {
    const res = await requestJson<{ data: CentralityResult }>('/api/centrality');
    return res.data;
  },

  getBenchmark: async (subject: string): Promise<BenchmarkResult> => {
    const qs = new URLSearchParams({ subject });
    const res = await requestJson<{ data: BenchmarkResult }>(`/api/benchmark?${qs.toString()}`);
    return res.data;
  },

  generateCohort: async (num_students: number, num_subjects: number) => {
    return requestJson<{ student_count: number; subject_count: number; message: string }>(
      '/api/generate_cohort',
      {
        method: 'POST',
        body: JSON.stringify({ num_students, num_subjects }),
      }
    );
  },

  resetDataset: async () => {
    return requestJson<{ student_count: number; subject_count: number; message: string }>(
      '/api/reset',
      {
        method: 'POST',
      }
    );
  },
};
