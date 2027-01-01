import { desc, eq } from 'drizzle-orm';
import type { ProbeDatabase } from './client.js';
import {
  appMaps,
  codeGraphs,
  projects,
  reviewFindings,
  runEvents,
  runs,
  testPlans,
} from './schema.js';
import type { AppMap, CodeGraph, PipelineStage, ProbeEvent, RunStatus, TestPlan } from '@probe/shared';

export class ProjectRepository {
  constructor(private readonly db: ProbeDatabase) {}

  async list() {
    return this.db.select().from(projects).orderBy(desc(projects.updatedAt));
  }

  async findById(id: string) {
    const rows = await this.db.select().from(projects).where(eq(projects.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async findByRootDir(rootDir: string) {
    const rows = await this.db.select().from(projects).where(eq(projects.rootDir, rootDir)).limit(1);
    return rows[0] ?? null;
  }

  async create(input: { name: string; rootDir: string; baseUrl: string; repoUrl?: string; configHash?: string }) {
    const rows = await this.db.insert(projects).values({
      name: input.name,
      rootDir: input.rootDir,
      baseUrl: input.baseUrl,
      repoUrl: input.repoUrl ?? null,
      configHash: input.configHash ?? null,
    }).returning();
    return rows[0]!;
  }

  async update(id: string, patch: Partial<{ name: string; baseUrl: string; configHash: string }>) {
    const rows = await this.db.update(projects).set({ ...patch, updatedAt: new Date() }).where(eq(projects.id, id)).returning();
    return rows[0] ?? null;
  }
}

export class RunRepository {
  constructor(private readonly db: ProbeDatabase) {}

  async create(projectId: string, trigger = 'cli', configSnapshot: Record<string, unknown> = {}) {
    const rows = await this.db.insert(runs).values({ projectId, trigger, configSnapshot }).returning();
    return rows[0]!;
  }

  async findById(id: string) {
    const rows = await this.db.select().from(runs).where(eq(runs.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async listByProject(projectId: string, limit = 50) {
    return this.db.select().from(runs).where(eq(runs.projectId, projectId)).orderBy(desc(runs.createdAt)).limit(limit);
  }

  async listRecent(limit = 50) {
    return this.db.select().from(runs).orderBy(desc(runs.createdAt)).limit(limit);
  }

  async setStage(id: string, stage: PipelineStage) {
    await this.db.update(runs).set({ stage }).where(eq(runs.id, id));
  }

  async finish(id: string, status: RunStatus, summary: Record<string, unknown> = {}) {
    const now = new Date();
    await this.db.update(runs).set({ status, stage: 'COMPLETED', summary, finishedAt: now }).where(eq(runs.id, id));
  }

  async appendEvent(runId: string, seq: number, event: ProbeEvent) {
    await this.db.insert(runEvents).values({ runId, seq, type: event.type, payload: event });
  }

  async listEvents(runId: string) {
    return this.db.select().from(runEvents).where(eq(runEvents.runId, runId));
  }
}

export class ContextRepository {
  constructor(private readonly db: ProbeDatabase) {}

  async saveAppMap(projectId: string, map: AppMap) {
    const rows = await this.db.insert(appMaps).values({
      projectId,
      revision: map.revision,
      nodes: map.nodes,
      edges: map.edges,
      a11ySummary: map.findings,
    }).returning();
    return rows[0]!;
  }

  async saveCodeGraph(projectId: string, graph: CodeGraph) {
    const rows = await this.db.insert(codeGraphs).values({
      projectId,
      revision: graph.revision,
      framework: graph.framework,
      routes: graph.routes,
      components: graph.components,
      symbols: graph.testIds,
      edges: graph.edges,
    }).returning();
    return rows[0]!;
  }

  async savePlan(projectId: string, plan: TestPlan) {
    const rows = await this.db.insert(testPlans).values({
      projectId,
      goal: plan.goal,
      steps: plan.steps,
      approvalStatus: plan.approvalStatus,
    }).returning();
    return rows[0]!;
  }

  async listFindings(runId: string) {
    return this.db.select().from(reviewFindings).where(eq(reviewFindings.runId, runId));
  }
}
