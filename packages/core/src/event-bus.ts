import { EventEmitter } from 'node:events';
import { redactValue } from '@probe/shared';
import type { ProbeEvent } from '@probe/shared';
import type { RunRepository } from '@probe/db';

export type EventListener = (event: ProbeEvent, seq: number) => void;

/**
 * Persists every event to run_events (redacted) and fans out to
 * TUI, SSE, and WebSocket subscribers using one shared stream.
 */
export class EventBus {
  private readonly emitter = new EventEmitter();
  private readonly sequences = new Map<string, number>();

  constructor(private readonly runs?: RunRepository) {
    this.emitter.setMaxListeners(0);
  }

  publish(event: ProbeEvent): number {
    const safe = redactValue(event).value;
    const seq = (this.sequences.get(event.runId) ?? 0) + 1;
    this.sequences.set(event.runId, seq);
    void this.runs?.appendEvent(event.runId, seq, safe);
    this.emitter.emit(event.runId, safe, seq);
    return seq;
  }

  subscribe(runId: string, listener: EventListener): () => void {
    this.emitter.on(runId, listener);
    return () => this.emitter.off(runId, listener);
  }

  replay(runId: string, listener: EventListener, sinceSeq = 0): void {
    if (!this.runs) return;
    void this.runs.listEvents(runId).then((rows) => {
      for (const row of rows) {
        if (row.seq > sinceSeq) listener(row.payload, row.seq);
      }
    }).catch(() => {
      // replay is best-effort; live events continue
    });
  }
}
