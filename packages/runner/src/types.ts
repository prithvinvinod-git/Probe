import type { RunReport, RunReportTest } from '@probe/integrations';
import type { ProbeEvent } from '@probe/shared';

export interface RunnerEventSink {
  emit(event: ProbeEvent): void | Promise<void>;
}

export interface RunPlaywrightOptions {
  runId: string;
  projectName: string;
  cwd: string;
  /** Spec file/dir/glob passed to Playwright. Defaults to config testDir / tests dir. */
  spec?: string;
  /** Optional existing playwright config to use. */
  configPath?: string;
  baseUrl?: string;
  headed?: boolean;
  workers?: number;
  retries?: number;
  timeoutMs?: number;
  grep?: string;
  /** Directory where Playwright outputs (traces, screenshots, videos). */
  outputDir: string;
  /** Directory where Probe reports are written. */
  reportDir: string;
  /** Where redacted artifact copies are stored. */
  artifactsDir: string;
  /** Event sink (EventBus.publish or HTTP poster). */
  sink?: RunnerEventSink;
  /** Local token for event ingestion endpoint (used by reporter subprocess). */
  eventToken?: string;
  /** Event ingestion endpoint URL (used by reporter subprocess). */
  eventEndpoint?: string;
  /** Extra env vars for Playwright process. Never include secrets values in logs. */
  env?: Record<string, string>;
  /** Frame capture mode. */
  frameMode?: 'stream' | 'snapshots' | 'headed' | 'vnc';
  frameFps?: number;
  /** Cancellation signal. */
  signal?: AbortSignal;
}

export interface RunPlaywrightResult {
  status: RunReport['status'];
  exitCode: number | null;
  report: RunReport;
  reportPaths: { json: string; junit?: string; html?: string };
  tests: RunReportTest[];
}
