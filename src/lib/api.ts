import type {
  ApplicationEvent,
  ApplicationStatus,
  ApplyKit,
  DashboardData,
  DiscoveredJob,
  JobApplication,
  JobFeedSource,
  JobFeedStatus,
  JobLinkSource,
  Health,
  InterviewFeedback,
  InterviewSession,
  InterviewSessionSummary,
  JobMatchResponse,
  Profile,
  RecommendedProject,
  ResumeAnalysisResponse,
  ResumeHistoryItem,
  Roadmap,
  SavedProject,
  User,
} from './types'

export class ApiError extends Error {
  status: number
  code: string
  retryAfter?: number

  constructor(message: string, status: number, code: string, retryAfter?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0, 'network_error')
  }

  const contentType = response.headers.get('content-type') ?? ''
  const payload = contentType.includes('application/json') ? await response.json().catch(() => null) : null

  if (!response.ok) {
    const error = (payload as { error?: { message?: string; code?: string; retryAfter?: number } } | null)?.error
    throw new ApiError(
      error?.message || `Request failed (${response.status}). Please try again.`,
      response.status,
      error?.code || 'request_failed',
      error?.retryAfter,
    )
  }
  return payload as T
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const api = {
  health: () => request<Health>('/api/health'),

  me: () => request<{ user: User | null; profile: Profile | null }>('/api/auth/me'),
  signup: (input: { name: string; email: string; password: string }) =>
    post<{ user: User; profile: null; recoveryCode: string }>('/api/auth/signup', input),
  login: (input: { email: string; password: string }) =>
    post<{ user: User; profile: Profile | null }>('/api/auth/login', input),
  logout: () => post<{ ok: true }>('/api/auth/logout'),
  resetPassword: (input: { email: string; recoveryCode: string; password: string }) =>
    post<{ ok: true }>('/api/auth/reset', input),
  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    post<{ ok: true }>('/api/auth/password', input),

  getProfile: () => request<{ profile: Profile | null }>('/api/profile'),
  updateProfile: (input: Partial<Profile>) =>
    request<{ profile: Profile }>('/api/profile', { method: 'PUT', body: JSON.stringify(input) }),

  analyzeResume: (input: { resumeText: string; targetRole: string; jobDescription?: string }) =>
    post<ResumeAnalysisResponse>('/api/ai/resume', input),
  resumeHistory: () => request<{ analyses: ResumeHistoryItem[] }>('/api/resume/history'),
  getResumeAnalysis: (id: string) => request<ResumeAnalysisResponse>(`/api/resume/${id}`),

  matchJob: (input: { jobDescription: string; jobTitle?: string; company?: string; resumeText?: string }) =>
    post<JobMatchResponse>('/api/ai/match', input),

  generateRoadmap: (input: { targetRole?: string; timeline?: string }) => post<{ roadmap: Roadmap }>('/api/ai/roadmap', input),
  getRoadmap: () => request<{ roadmap: Roadmap | null }>('/api/roadmap'),
  toggleTask: (input: { stageIndex: number; taskIndex: number; done: boolean }) =>
    post<{ roadmap: Roadmap }>('/api/roadmap/toggle', input),
  regenerateStage: (input: { stageIndex: number; instruction?: string }) =>
    post<{ roadmap: Roadmap }>('/api/ai/roadmap/stage', input),

  generateProjects: (input: { focus?: string; targetRole?: string }) =>
    post<{ targetRole: string; projects: RecommendedProject[] }>('/api/ai/projects', input),
  saveProject: (project: RecommendedProject) => post<{ ok: true; id?: string }>('/api/projects/save', { project }),
  savedProjects: () => request<{ saved: SavedProject[] }>('/api/projects/saved'),
  deleteSavedProject: (id: string) => request<{ ok: true }>(`/api/projects/saved/${id}`, { method: 'DELETE' }),

  interviewQuestions: (input: { role: string; category: string; difficulty: string }) =>
    post<InterviewSession>('/api/ai/interview/questions', input),
  interviewFeedback: (input: { sessionId: string; question: string; answer: string }) =>
    post<{ id: string; feedback: InterviewFeedback }>('/api/ai/interview/feedback', input),
  interviewSessions: () => request<{ sessions: InterviewSessionSummary[] }>('/api/interview/sessions'),
  interviewSession: (id: string) =>
    request<{
      session: InterviewSession & {
        answers: { id: string; question: string; answer: string; feedback: InterviewFeedback | null; score: number; createdAt: number }[]
      }
    }>(`/api/interview/sessions/${id}`),

  discoverJobs: (input: {
    role: string
    keywords?: string
    location?: string
    remoteOnly?: boolean
    includeInternships?: boolean
  }) =>
    post<{
      role: string
      jobs: DiscoveredJob[]
      links: JobLinkSource[]
      feedStatus: JobFeedStatus[]
      note: string
      fetchedAt: number
    }>('/api/jobs/discover', input),
  jobSources: (role?: string, location?: string) => {
    const params = new URLSearchParams()
    if (role) params.set('role', role)
    if (location) params.set('location', location)
    const query = params.toString()
    return request<{ feeds: JobFeedSource[]; links: JobLinkSource[]; role: string }>(
      `/api/jobs/sources${query ? `?${query}` : ''}`,
    )
  },
  trackJob: (job: Partial<DiscoveredJob> & { title: string; company: string }) =>
    post<{ application: JobApplication }>('/api/jobs/track', job),
  listApplications: () => request<{ applications: JobApplication[] }>('/api/jobs/applications'),
  getApplication: (id: string) =>
    request<{ application: JobApplication; events: ApplicationEvent[] }>(`/api/jobs/applications/${id}`),
  draftApplication: (id: string, resumeText?: string) =>
    post<{ application: JobApplication }>(`/api/jobs/applications/${id}/draft`, { resumeText }),
  approveApplication: (id: string, input: { resumeText: string; coverLetter: string }) =>
    post<{ application: JobApplication }>(`/api/jobs/applications/${id}/approve`, input),
  updateApplication: (id: string, input: { status?: ApplicationStatus; notes?: string; note?: string }) =>
    request<{ application: JobApplication }>(`/api/jobs/applications/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  deleteApplication: (id: string) => request<{ ok: true }>(`/api/jobs/applications/${id}`, { method: 'DELETE' }),
  applicationKit: (id: string) => request<ApplyKit>(`/api/jobs/applications/${id}/apply-kit`),

  dashboard: () => request<DashboardData>('/api/dashboard'),
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}
