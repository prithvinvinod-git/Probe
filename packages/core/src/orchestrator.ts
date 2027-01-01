import type { PipelineStage, ProbeEvent, RunStatus } from '@probe/shared';
import type { RunRepository } from '@probe/db';
import { EventBus } from './event-bus.js';
import { JobQueue } from './job-queue.js';

const ALLOWED_TRANSITIONS: Record<PipelineStage, PipelineStage[]> = {
  INIT: ['SCANNING', 'FAILED', 'CANCELLED'],
  SCANNING: ['PLANNING', 'FAILED', 'CANCELLED'],
  PLANNING: ['AWAITING_PLAN_APPROVAL', 'FAILED', 'CANCELLED'],
  AWAITING_PLAN_APPROVAL: ['GENERATING', 'FAILED', 'CANCELLED'],
  GENERATING: ['AWAITING_DIFF_APPROVAL', 'FAILED', 'CANCELLED'],
  AWAITING_DIFF_APPROVAL: ['REVIEWING', 'GENERATING', 'FAILED', 'CANCELLED'],
  REVIEWING: ['RUNNING', 'FAILED', 'CANCELLED'],
  RUNNING: ['REPORTING', 'HEALING', 'FAILED', 'CANCELLED'],
  REPORTING: ['COMPLETED', 'FAILED'],
  HEALING: ['AWAITING_DIFF_APPROVAL', 'FAILED', 'CANCELLED'],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
};

export type StageHandler = (ctx: { runId: string; projectId: string; emit: (event: ProbeEvent) => void }) => Promise<PipelineStage>;

export class Orchestrator {
  readonly events: EventBus;
  readonly queue: JobQueue;
  private readonly handlers = new Map<PipelineStage, StageHandler>();

  constructor(private readonly runs: RunRepository, concurrency = 2) {
    this.events = new EventBus(runs);
    this.queue = new JobQueue(concurrency);
  }

  registerStageHandler(stage: PipelineStage, handler: StageHandler): void {
    this.handlers.set(stage, handler);
  }

  async createRun(projectId: string, trigger = 'cli', configSnapshot: Record<string, unknown> = {}) {
    const run = await this.runs.create(projectId, trigger, configSnapshot);
    this.emit({
      type: 'run.started',
      runId: run.id,
      stage: 'INIT',
      timestamp: new Date().toISOString(),
    });
    return run;
  }

  emit(event: ProbeEvent): void {
    this.events.publish(event);
  }

  stageEvent(runId: string, stage: PipelineStage, message: string): void {
    this.emit({
      type: 'run.stage',
      runId,
      stage,
      message,
      timestamp: new Date().toISOString(),
    });
  }

  async transition(runId: string, to: PipelineStage, message = ''): Promise<void> {
    const current = await this.runs.findById(runId);
    if (!current) throw new Error(`Run not found: ${runId}`);
    const from = current.stage as PipelineStage;
    if (from !== to && !ALLOWED_TRANSITIONS[from]?.includes(to)) {
      throw new Error(`Invalid stage transition: ${from} -> ${to}`);
    }
    await this.runs.setStage(runId, to);
    this.stageEvent(runId, to, message || `${from} -> ${to}`);
  }

  async finish(runId: string, status: RunStatus, summary: Record<string, unknown> = {}): Promise<void> {
    await this.runs.finish(runId, status, summary);
    this.emit({
      type: 'run.finished',
      runId,
      status,
      summary,
      timestamp: new Date().toISOString(),
    });
  }

  /** Execute registered stage handlers sequentially until an approval gate or terminal state. */
  async advance(runId: string, projectId: string): Promise<PipelineStage> {
    return this.queue.run(async () => {
      let stage = (await this.runs.findById(runId))?.stage as PipelineStage | undefined ?? 'INIT';
      while (stage.startsWith('AWAITING_') === false && !['COMPLETED', 'FAILED', 'CANCELLED'].includes(stage)) {
        const handler = this.handlers.get(stage);
        if (!handler) return stage;
        stage = await handler({ runId, projectId, emit: (e) => this.emit(e) });
        await this.transition(runId, stage);
      }
      return stage;
    });
  }

  shutdown(): void {
    this.queue.close();
  }
}
