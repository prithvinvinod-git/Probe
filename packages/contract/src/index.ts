import { z } from 'zod';
import {
  AppMapSchema,
  CodeGraphSchema,
  DoctorReportSchema,
  PipelineStageSchema,
  ProbeConfigSchema,
  ProbeEventSchema,
  RunStatusSchema,
  TestPlanSchema,
} from '@probe/shared';

/** Health / status */
export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  version: z.string(),
  pid: z.number(),
  platform: z.string(),
  arch: z.string(),
  database: z.enum(['connected', 'unavailable']),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

/** Projects */
export const CreateProjectRequestSchema = z.object({
  name: z.string().min(1),
  rootDir: z.string().min(1),
  baseUrl: z.string().url(),
  repoUrl: z.string().optional(),
});
export type CreateProjectRequest = z.infer<typeof CreateProjectRequestSchema>;

export const ProjectResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  rootDir: z.string(),
  baseUrl: z.string(),
  repoUrl: z.string().nullable(),
  config: ProbeConfigSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProjectResponse = z.infer<typeof ProjectResponseSchema>;

/** Pipeline requests / responses */
export const ScanRequestSchema = z.object({
  projectId: z.string(),
  url: z.string().url(),
  allowLocal: z.boolean().default(false),
});
export type ScanRequest = z.infer<typeof ScanRequestSchema>;

export const ScanResponseSchema = z.object({
  runId: z.string(),
  appMap: AppMapSchema,
  codeGraph: CodeGraphSchema,
});
export type ScanResponse = z.infer<typeof ScanResponseSchema>;

export const PlanRequestSchema = z.object({
  runId: z.string(),
  goal: z.string().min(1),
});
export type PlanRequest = z.infer<typeof PlanRequestSchema>;

export const PlanResponseSchema = z.object({
  runId: z.string(),
  plan: TestPlanSchema,
});
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

export const ApprovalRequestSchema = z.object({
  approved: z.boolean(),
  edits: z.string().optional(),
  note: z.string().optional(),
});
export type ApprovalRequest = z.infer<typeof ApprovalRequestSchema>;

export const RunRequestSchema = z.object({
  projectId: z.string(),
  /** Target URL (Phase 5 full loop). */
  url: z.string().url().optional(),
  /** Spec file or directory to execute directly (Phase 2 runner). */
  spec: z.string().optional(),
  goal: z.string().optional(),
  yes: z.boolean().default(false),
  dryRun: z.boolean().default(false),
  headed: z.boolean().default(false),
  format: z.enum(['json', 'junit', 'html']).default('json'),
});
export type RunRequest = z.infer<typeof RunRequestSchema>;

export const RunResponseSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  status: RunStatusSchema,
  stage: PipelineStageSchema,
  createdAt: z.string(),
});
export type RunResponse = z.infer<typeof RunResponseSchema>;

/** WebSocket frame message envelope */
export const FrameMessageSchema = z.object({
  runId: z.string(),
  event: ProbeEventSchema,
});
export type FrameMessage = z.infer<typeof FrameMessageSchema>;

/** CLI <-> Core doctor capability report */
export type DoctorReport = z.infer<typeof DoctorReportSchema>;

export const API_ROUTES = {
  health: '/api/health',
  doctor: '/api/doctor',
  projects: '/api/projects',
  scan: '/api/scan',
  plan: '/api/plan',
  generate: '/api/generate',
  runs: '/api/runs',
  runEvents: '/api/runs/:id/events',
  runStream: '/api/runs/:id/stream',
  approval: '/api/runs/:id/approve',
  heal: '/api/heal',
  reports: '/api/reports/:id',
} as const;
