import { z } from 'zod';

export const ProviderIdSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'openrouter',
  'ollama',
  'openai-compatible',
]);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const ProviderConfigSchema = z.object({
  provider: ProviderIdSchema,
  model: z.string().min(1),
  baseUrl: z.string().url().optional(),
  apiKeyEnv: z.string().min(1).default('OPENAI_API_KEY'),
  maxContextTokens: z.number().int().positive().default(24000),
});
export type ProviderConfig = z.infer<typeof ProviderConfigSchema>;

export const CrawlLimitsSchema = z.object({
  maxPages: z.number().int().positive().default(50),
  maxDepth: z.number().int().nonnegative().default(3),
  perPageTimeoutMs: z.number().int().positive().default(15000),
  totalTimeoutMs: z.number().int().positive().default(120000),
  allowLocal: z.boolean().default(false),
});
export type CrawlLimits = z.infer<typeof CrawlLimitsSchema>;

export const IndexLimitsSchema = z.object({
  maxFiles: z.number().int().positive().default(3000),
  maxFileBytes: z.number().int().positive().default(524288),
  maxGraphEdges: z.number().int().positive().default(20000),
  totalTimeoutMs: z.number().int().positive().default(120000),
});
export type IndexLimits = z.infer<typeof IndexLimitsSchema>;

export const ExecutionLimitsSchema = z.object({
  workers: z.number().int().positive().default(2),
  retries: z.number().int().nonnegative().default(1),
  frameFps: z.number().int().positive().max(30).default(5),
  artifactRetentionDays: z.number().int().positive().default(30),
});
export type ExecutionLimits = z.infer<typeof ExecutionLimitsSchema>;

export const PackConfigSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean().default(true),
  options: z.record(z.unknown()).default({}),
});
export type PackConfig = z.infer<typeof PackConfigSchema>;

export const ApprovalPolicySchema = z.object({
  plan: z.boolean().default(true),
  diff: z.boolean().default(true),
});
export type ApprovalPolicy = z.infer<typeof ApprovalPolicySchema>;

export const LiveViewModeSchema = z.enum(['stream', 'snapshots', 'headed', 'vnc']);
export type LiveViewMode = z.infer<typeof LiveViewModeSchema>;

export const LiveViewConfigSchema = z.object({
  mode: LiveViewModeSchema.default('stream'),
  transport: z.enum(['websocket', 'webrtc']).default('websocket'),
  frameFps: z.number().int().positive().max(30).default(5),
});
export type LiveViewConfig = z.infer<typeof LiveViewConfigSchema>;

export const EnvironmentConfigSchema = z.object({
  baseUrl: z.string().url(),
  authProfile: z.string().optional(),
  env: z.record(z.string()).default({}),
});
export type EnvironmentConfig = z.infer<typeof EnvironmentConfigSchema>;

export const IntegrationsConfigSchema = z.object({
  junit: z.boolean().default(true),
  html: z.boolean().default(true),
  slackWebhookEnv: z.string().optional(),
  discordWebhookEnv: z.string().optional(),
  githubPr: z.boolean().default(false),
});
export type IntegrationsConfig = z.infer<typeof IntegrationsConfigSchema>;

/** Root schema for probe.config.ts */
export const ProbeConfigSchema = z.object({
  version: z.literal(1).default(1),
  name: z.string().min(1),
  baseUrl: z.string().url(),
  specDir: z.string().min(1).default('tests/probe'),
  artifactsDir: z.string().min(1).default('.probe/artifacts'),
  cacheDir: z.string().min(1).default('.probe/cache'),
  authDir: z.string().min(1).default('.probe/auth'),
  databaseUrlEnv: z.string().min(1).default('DATABASE_URL'),
  server: z.object({
    host: z.string().min(1).default('127.0.0.1'),
    port: z.number().int().positive().default(4310),
  }).default({ host: '127.0.0.1', port: 4310 }),
  environments: z.record(EnvironmentConfigSchema).default({}),
  ai: ProviderConfigSchema.default({
    provider: 'openai',
    model: 'gpt-4o',
    apiKeyEnv: 'OPENAI_API_KEY',
    maxContextTokens: 24000,
  }),
  packs: z.array(PackConfigSchema).default([
    { id: 'a11y', enabled: true, options: {} },
    { id: 'links', enabled: true, options: {} },
    { id: 'console-network', enabled: true, options: {} },
  ]),
  approval: ApprovalPolicySchema.default({ plan: true, diff: true }),
  liveView: LiveViewConfigSchema.default({ mode: 'stream', transport: 'websocket', frameFps: 5 }),
  integrations: IntegrationsConfigSchema.default({ junit: true, html: true, githubPr: false }),
  limits: z.object({
    crawl: CrawlLimitsSchema.default({}),
    index: IndexLimitsSchema.default({}),
    execution: ExecutionLimitsSchema.default({}),
  }).default({}),
});
export type ProbeConfig = z.infer<typeof ProbeConfigSchema>;

export const PipelineStageSchema = z.enum([
  'INIT',
  'SCANNING',
  'PLANNING',
  'AWAITING_PLAN_APPROVAL',
  'GENERATING',
  'AWAITING_DIFF_APPROVAL',
  'REVIEWING',
  'RUNNING',
  'REPORTING',
  'HEALING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]);
export type PipelineStage = z.infer<typeof PipelineStageSchema>;

export const AppMapNodeSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string().optional(),
  kind: z.enum(['page', 'form', 'modal', 'api', 'auth']),
  elements: z.array(z.object({
    role: z.string(),
    name: z.string(),
    testId: z.string().optional(),
    tag: z.string().optional(),
  })).default([]),
  screenshotRef: z.string().optional(),
});
export type AppMapNode = z.infer<typeof AppMapNodeSchema>;

export const AppMapSchema = z.object({
  revision: z.string(),
  nodes: z.array(AppMapNodeSchema).default([]),
  edges: z.array(z.object({ from: z.string(), to: z.string(), action: z.string() })).default([]),
  findings: z.array(z.object({ pack: z.string(), severity: z.string(), message: z.string() })).default([]),
  createdAt: z.string(),
});
export type AppMap = z.infer<typeof AppMapSchema>;

export const CodeGraphSchema = z.object({
  revision: z.string(),
  framework: z.string(),
  routes: z.array(z.object({ path: z.string(), file: z.string() })).default([]),
  components: z.array(z.object({ name: z.string(), file: z.string() })).default([]),
  testIds: z.array(z.string()).default([]),
  endpoints: z.array(z.string()).default([]),
  edges: z.array(z.object({ from: z.string(), to: z.string() })).default([]),
  stats: z.object({ filesScanned: z.number(), cacheHit: z.boolean(), durationMs: z.number() }).optional(),
});
export type CodeGraph = z.infer<typeof CodeGraphSchema>;

export const TestPlanStepSchema = z.object({
  id: z.string(),
  priority: z.enum(['P0', 'P1', 'P2']),
  title: z.string(),
  description: z.string(),
  prerequisites: z.array(z.string()).default([]),
  rationale: z.string().optional(),
});
export type TestPlanStep = z.infer<typeof TestPlanStepSchema>;

export const TestPlanSchema = z.object({
  goal: z.string(),
  steps: z.array(TestPlanStepSchema),
  approvalStatus: z.enum(['pending', 'approved', 'rejected', 'edited']).default('pending'),
});
export type TestPlan = z.infer<typeof TestPlanSchema>;

export const ReviewFindingSchema = z.object({
  severity: z.enum(['blocker', 'major', 'minor', 'info']),
  category: z.enum([
    'locator_brittleness',
    'timing_risk',
    'weak_assertion',
    'isolation',
    'secret_leak',
    'flaky_pattern',
    'app_bug_suspect',
  ]),
  title: z.string(),
  evidence: z.string(),
  suggestion: z.string(),
  filePath: z.string().optional(),
  status: z.enum(['open', 'accepted', 'dismissed']).default('open'),
});
export type ReviewFinding = z.infer<typeof ReviewFindingSchema>;

export const RunStatusSchema = z.enum([
  'queued',
  'running',
  'passed',
  'failed',
  'flaky',
  'cancelled',
  'error',
]);
export type RunStatus = z.infer<typeof RunStatusSchema>;

export const ProbeEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('run.started'), runId: z.string(), stage: PipelineStageSchema, timestamp: z.string() }),
  z.object({ type: z.literal('run.stage'), runId: z.string(), stage: PipelineStageSchema, message: z.string(), timestamp: z.string() }),
  z.object({ type: z.literal('spec.started'), runId: z.string(), spec: z.string(), timestamp: z.string() }),
  z.object({ type: z.literal('step.started'), runId: z.string(), spec: z.string(), title: z.string(), timestamp: z.string() }),
  z.object({ type: z.literal('step.finished'), runId: z.string(), spec: z.string(), title: z.string(), status: z.enum(['passed', 'failed', 'skipped']), durationMs: z.number(), error: z.string().optional(), timestamp: z.string() }),
  z.object({ type: z.literal('frame'), runId: z.string(), seq: z.number(), imageBase64: z.string(), mime: z.string(), timestamp: z.string() }),
  z.object({ type: z.literal('console'), runId: z.string(), level: z.string(), text: z.string(), timestamp: z.string() }),
  z.object({ type: z.literal('network'), runId: z.string(), url: z.string(), status: z.number(), method: z.string(), timestamp: z.string() }),
  z.object({ type: z.literal('artifact'), runId: z.string(), kind: z.string(), path: z.string(), redacted: z.boolean(), timestamp: z.string() }),
  z.object({ type: z.literal('error'), runId: z.string(), message: z.string(), stack: z.string().optional(), timestamp: z.string() }),
  z.object({ type: z.literal('run.finished'), runId: z.string(), status: RunStatusSchema, summary: z.record(z.unknown()), timestamp: z.string() }),
]);
export type ProbeEvent = z.infer<typeof ProbeEventSchema>;

export const DoctorCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(['ok', 'warn', 'error']),
  detail: z.string(),
  fix: z.string().optional(),
});
export type DoctorCheck = z.infer<typeof DoctorCheckSchema>;

export const DoctorReportSchema = z.object({
  ok: z.boolean(),
  platform: z.string(),
  arch: z.string(),
  nodeVersion: z.string(),
  checks: z.array(DoctorCheckSchema),
});
export type DoctorReport = z.infer<typeof DoctorReportSchema>;
