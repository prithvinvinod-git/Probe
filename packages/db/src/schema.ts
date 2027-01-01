import { boolean, integer, jsonb, pgTable, real, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { AppMap, CodeGraph, ProbeEvent, ReviewFinding, RunStatus, TestPlan } from '@probe/shared';

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  rootDir: text('root_dir').notNull(),
  repoUrl: text('repo_url'),
  baseUrl: text('base_url').notNull(),
  configHash: text('config_hash'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const environments = pgTable('environments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  baseUrl: text('base_url').notNull(),
  authProfileId: uuid('auth_profile_id'),
  secretRefs: jsonb('secret_refs').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const authProfiles = pgTable('auth_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  storageStatePath: text('storage_state_path').notNull(),
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
});

export const appMaps = pgTable('app_maps', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  revision: text('revision').notNull(),
  nodes: jsonb('nodes').$type<AppMap['nodes']>().notNull().default([]),
  edges: jsonb('edges').$type<AppMap['edges']>().notNull().default([]),
  a11ySummary: jsonb('a11y_summary').$type<AppMap['findings']>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const codeGraphs = pgTable('code_graphs', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  revision: text('revision').notNull(),
  framework: text('framework').notNull(),
  routes: jsonb('routes').$type<CodeGraph['routes']>().notNull().default([]),
  components: jsonb('components').$type<CodeGraph['components']>().notNull().default([]),
  symbols: jsonb('symbols').$type<string[]>().notNull().default([]),
  edges: jsonb('edges').$type<CodeGraph['edges']>().notNull().default([]),
  cacheKey: text('cache_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const testPlans = pgTable('test_plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  goal: text('goal').notNull(),
  steps: jsonb('steps').$type<TestPlan['steps']>().notNull().default([]),
  approvalStatus: text('approval_status').notNull().default('pending'),
  approver: text('approver'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const testSpecs = pgTable('test_specs', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  suiteId: text('suite_id'),
  filePath: text('file_path').notNull(),
  contentHash: text('content_hash').notNull(),
  status: text('status').notNull().default('generated'),
  generatedBy: text('generated_by'),
  lastRunId: uuid('last_run_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const runs = pgTable('runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  environmentId: uuid('environment_id'),
  trigger: text('trigger').notNull().default('cli'),
  status: text('status').$type<RunStatus>().notNull().default('queued'),
  stage: text('stage').notNull().default('INIT'),
  configSnapshot: jsonb('config_snapshot').$type<Record<string, unknown>>().notNull().default({}),
  summary: jsonb('summary').$type<Record<string, unknown>>().notNull().default({}),
  startedAt: timestamp('started_at', { withTimezone: true }),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const runSteps = pgTable('run_steps', {
  id: uuid('id').primaryKey().defaultRandom(),
  runId: uuid('run_id').notNull().references(() => runs.id, { onDelete: 'cascade' }),
  specId: uuid('spec_id'),
  title: text('title').notNull(),
  status: text('status').notNull(),
  durationMs: integer('duration_ms').notNull().default(0),
  action: text('action'),
  locator: text('locator'),
  error: text('error'),
  artifactIds: jsonb('artifact_ids').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const runEvents = pgTable('run_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  runId: uuid('run_id').notNull().references(() => runs.id, { onDelete: 'cascade' }),
  seq: integer('seq').notNull(),
  type: text('type').notNull(),
  payload: jsonb('payload').$type<ProbeEvent>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const artifacts = pgTable('artifacts', {
  id: uuid('id').primaryKey().defaultRandom(),
  runId: uuid('run_id').notNull().references(() => runs.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  path: text('path').notNull(),
  mime: text('mime').notNull(),
  sha256: text('sha256').notNull(),
  redacted: boolean('redacted').notNull().default(true),
  sizeBytes: integer('size_bytes').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const reviewFindings = pgTable('review_findings', {
  id: uuid('id').primaryKey().defaultRandom(),
  runId: uuid('run_id').references(() => runs.id, { onDelete: 'cascade' }),
  specId: uuid('spec_id'),
  severity: text('severity').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  evidence: text('evidence').notNull(),
  suggestion: text('suggestion').notNull(),
  confidence: real('confidence'),
  status: text('status').notNull().default('open'),
  finding: jsonb('finding').$type<ReviewFinding>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const healSuggestions = pgTable('heal_suggestions', {
  id: uuid('id').primaryKey().defaultRandom(),
  findingId: uuid('finding_id').notNull().references(() => reviewFindings.id, { onDelete: 'cascade' }),
  specId: uuid('spec_id').notNull().references(() => testSpecs.id, { onDelete: 'cascade' }),
  diff: text('diff').notNull(),
  confidence: real('confidence').notNull(),
  status: text('status').notNull().default('pending'),
  appliedAt: timestamp('applied_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
