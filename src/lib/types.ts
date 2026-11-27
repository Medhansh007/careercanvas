export type User = { id: string; email: string; name: string; createdAt: number }

export type Profile = {
  education: string
  experience: string
  targetRole: string
  skills: string[]
  hoursPerWeek: number
  timeline: string
  goals: string
  onboarded: boolean
  updatedAt: number
}

export type ResumeAnalysis = {
  score: number
  summary: string
  strengths: string[]
  weaknesses: string[]
  missingSkills: string[]
  suggestions: { title: string; detail: string }[]
  improvedBullets: { before: string; after: string }[]
  dimensions: { clarity: number; impact: number; relevance: number; keywords: number }
  atsNotes: string
}

export type ResumeAnalysisResponse = {
  id: string
  createdAt: number
  targetRole: string
  analysis: ResumeAnalysis
}

export type ResumeHistoryItem = { id: string; targetRole: string; score: number; createdAt: number }

export type MissingSkill = { skill: string; priority: 'High' | 'Medium' | 'Low'; why: string }

export type JobMatch = {
  matchScore: number
  summary: string
  matchingSkills: string[]
  missingSkills: MissingSkill[]
  relevantProjects: string[]
  skillsToLearn: string[]
  interviewChecklist: string[]
  plan: { week: string; focus: string; actions: string[] }[]
}

export type JobMatchResponse = {
  id: string
  createdAt: number
  jobTitle: string
  company: string
  analysis: JobMatch
}

export type RoadmapTask = { title: string; done: boolean }

export type RoadmapStage = {
  name: string
  duration: string
  objectives: string[]
  skills: string[]
  projects: string[]
  tasks: RoadmapTask[]
  resources: { title: string; url: string; type: string }[]
  progress: { done: number; total: number; percent: number }
}

export type Roadmap = {
  id: string
  targetRole: string
  title: string
  summary: string
  createdAt: number
  updatedAt: number
  stages: RoadmapStage[]
  progress: { done: number; total: number; percent: number }
}

export type RecommendedProject = {
  title: string
  problem: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  tech: string[]
  features: string[]
  outcomes: string[]
  time: string
  portfolioTips: string[]
}

export type SavedProject = { id: string; createdAt: number; project: Partial<RecommendedProject> }

export type InterviewQuestion = { question: string; focus: string }

export type InterviewSession = {
  sessionId: string
  createdAt: number
  role: string
  category: string
  difficulty: string
  questions: InterviewQuestion[]
}

export type InterviewFeedback = {
  score: number
  feedback: string
  strengths: string[]
  weaknesses: string[]
  improvedAnswer: string
  followUps: string[]
}

export type InterviewSessionSummary = {
  id: string
  role: string
  category: string
  difficulty: string
  createdAt: number
  answered: number
  avgScore: number | null
}

export type DashboardData = {
  user: { name: string; email: string }
  profile: Profile | null
  readiness: {
    score: number
    breakdown: { label: string; value: number; weight: number }[]
  }
  counts: { resumes: number; interviews: number; savedProjects: number }
  resumes: ResumeHistoryItem[]
  matches: { id: string; jobTitle: string; company: string; matchScore: number; createdAt: number }[]
  roadmap: null | {
    id: string
    targetRole: string
    title: string
    summary: string
    createdAt: number
    progress: { done: number; total: number; percent: number }
    stages: { name: string; duration: string; percent: number; skills: string[]; nextTask: string | null }[]
    nextTask: { stageIndex: number; stage: string; title: string } | null
  }
  skills: { skill: string; level: number }[]
  interview: {
    answered: number
    average: number
    sessions: { id: string; role: string; category: string; difficulty: string; createdAt: number }[]
  }
  savedProjects: SavedProject[]
  focus: { resumeGaps: string[]; jobGaps: string[] }
  insights: string[]
}

export type Health = { ok: boolean; aiConfigured: boolean; model: string }

export type JobSourceId =
  | 'linkedin'
  | 'ycombinator'
  | 'remotive'
  | 'arbeitnow'
  | 'jobicy'
  | 'himalayas'
  | 'manual'

export type DiscoveredJob = {
  source: JobSourceId
  sourceLabel: string
  externalId: string
  title: string
  company: string
  location: string
  remote: boolean
  employmentType: string
  salary: string
  postedAt: number | null
  url: string
  applyUrl: string
  description: string
  tags: string[]
  keywordMatch: number
}

export type JobLinkSource = { id: string; label: string; description: string; url: string }

export type JobFeedStatus = { source: string; label: string; ok: boolean; count: number; cached: boolean }

export type JobFeedSource = { id: string; label: string; site: string; note: string }

export type ApplicationStatus =
  | 'tracked'
  | 'drafted'
  | 'approved'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn'
  | 'archived'

export type ApplicationDraft = {
  approved: boolean
  approvedAt: number | null
  matchScore: number
  matchSummary: string
  strengths: string[]
  gaps: string[]
  keywords: string[]
  resumeText: string
  coverLetter: string
  updatedAt: number
}

export type JobApplication = {
  id: string
  source: string
  sourceLabel: string
  externalId: string | null
  title: string
  company: string
  location: string
  remote: boolean
  employmentType: string
  salary: string
  url: string
  applyUrl: string
  description: string
  tags: string[]
  matchScore: number
  status: ApplicationStatus
  notes: string
  appliedAt: number | null
  createdAt: number
  updatedAt: number
  draft: ApplicationDraft | null
}

export type ApplicationEvent = { id: string; status: string; note: string; createdAt: number }

export type ApplyKit = {
  applicationId: string
  applyUrl: string
  jobTitle: string
  company: string
  source: string
  sourceLabel: string
  fields: { key: string; label: string; value: string }[]
  resumeText: string
  coverLetter: string
  checklist: string[]
}
