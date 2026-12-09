import axios from "axios";

// Use an explicit override if provided (VITE_API_URL), otherwise derive the
// backend host from wherever the app was loaded. This lets other machines on
// the same network reach the backend automatically (no hardcoded IP needed).
const baseURL =
  import.meta.env.VITE_API_URL ??
  `${window.location.protocol}//${window.location.hostname}:5000/api`;

const API = axios.create({
  baseURL, // your backend
});

export const fetchDashboard = (team: string, signal?: AbortSignal) =>
  API.get(`/dashboard?team=${encodeURIComponent(team)}`, { signal });

// ---- AI Usage & Time Saved ----

export type AIUsageEngineer = {
  name: string;
  usagePct: number;
  aiTickets: number;
  totalTickets: number;
  aiSavedSP: number;
  originalSP: number;
  savedSPRatio: number;
  hoursSaved: number;
  trend: number[];
};

export type AIUsageTopResource = {
  rank: number;
  name: string;
  hoursSaved: number;
  aiSavedSP: number;
  usagePct: number;
  savedSPRatio: number;
  aiTickets: number;
};

export type AIUsageData = {
  team: string;
  generatedAt: string;
  source?: string;
  summary: {
    totalHoursSaved: number;
    totalSavedSP: number;
    totalOriginalSP: number;
    avgUsagePct: number;
    savedSPRatio: number;
    aiTickets: number;
    totalTickets: number;
    engineerCount: number;
  };
  weeklyTrend: number[];
  engineers: AIUsageEngineer[];
  topResources?: AIUsageTopResource[];
  methodology?: Record<string, string>;
};

export const fetchAIUsage = (team: string, signal?: AbortSignal) =>
  API.get<AIUsageData>(`/ai-usage?team=${encodeURIComponent(team)}`, {
    signal,
  });

// ---- AI Usage — sprint-wise history ----

export type AIUsageSprint = {
  sprintId: number | string;
  sprintName: string;
  state: string;
  startDate: string | null;
  endDate: string | null;
  completeDate: string | null;
  totalHoursSaved: number;
  totalSavedSP: number;
  totalOriginalSP: number;
  avgUsagePct: number;
  savedSPRatio: number;
  aiTickets: number;
  totalTickets: number;
  engineerCount: number;
  topResources?: AIUsageTopResource[];
};

export type AIUsageHistory = {
  team: string;
  generatedAt: string;
  source?: string;
  sprintCount: number;
  sprints: AIUsageSprint[];
  weeklyTrend?: number[];
  weekLabels?: string[];
  delta: {
    hoursSavedPct: number;
    savedSPPct: number;
    usagePctPoints: number;
    efficiencyPctPoints: number;
  } | null;
};

export const fetchAIUsageHistory = (
  team: string,
  sprints = 3,
  signal?: AbortSignal
) =>
  API.get<AIUsageHistory>(
    `/ai-usage/history?team=${encodeURIComponent(team)}&sprints=${sprints}`,
    { signal }
  );

export type SelfAssessment = {
  objectivesEvaluation: string;
  aiGrowthFocus: string;
  additionalGrowthFocus: string;
};

export type ProfessionalismNotesPayload = {
  employeeName?: string;
  roleTeam?: string;
  experienceLevel?: string;
  techStack?: string;
  total: number;
  maxScore: number;
  level: string;
  items: { category?: string; title: string; score: number | null }[];
  selfAssessment?: SelfAssessment;
  managerAiGrowthEval?: string;
  focusArea?: "ai" | "additional";
};

export type ProfessionalismNotes = {
  strengths: string;
  improvements: string;
  actions: string;
  support: string;
};

export const generateProfessionalismNotes = (
  payload: ProfessionalismNotesPayload,
  signal?: AbortSignal
) =>
  API.post<ProfessionalismNotes>("/professionalism/notes", payload, { signal });

export const generateManagerEvaluation = (
  payload: ProfessionalismNotesPayload,
  signal?: AbortSignal
) =>
  API.post<{ evaluation: string }>(
    "/professionalism/manager-evaluation",
    payload,
    { signal }
  );

// ---- Persistence (versioned local JSON store) ----

export type AssessmentItem = { category?: string; title: string; score: number | null };

export type AssessmentRecord = {
  id: string;
  version: number;
  employeeName: string;
  roleTeam: string;
  experienceLevel: string;
  techStack: string;
  managerName: string;
  meetingDate: string;
  followupDate: string;
  total: number;
  maxScore: number;
  level: string;
  scores: (number | null)[];
  items: AssessmentItem[];
  notes: ProfessionalismNotes;
  selfAssessment?: SelfAssessment;
  managerAiGrowthEval?: string;
  managerAdditionalGrowthEval?: string;
  createdAt: string;
};

export type EmployeeSummary = {
  employeeName: string;
  roleTeam: string;
  versionCount: number;
  latestLevel: string;
  latestScore: number;
  lastUpdated: string;
};

export const saveAssessment = (
  payload: Omit<AssessmentRecord, "id" | "version" | "createdAt">,
  signal?: AbortSignal
) =>
  API.post<AssessmentRecord>("/professionalism/assessments", payload, { signal });

export const fetchEmployees = (signal?: AbortSignal) =>
  API.get<EmployeeSummary[]>("/professionalism/employees", { signal });

export const fetchVersions = (employee: string, signal?: AbortSignal) =>
  API.get<AssessmentRecord[]>(
    `/professionalism/assessments?employee=${encodeURIComponent(employee)}`,
    { signal }
  );

export const fetchAssessment = (id: string, signal?: AbortSignal) =>
  API.get<AssessmentRecord>(`/professionalism/assessments/${id}`, { signal });