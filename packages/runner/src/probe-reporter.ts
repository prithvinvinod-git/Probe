import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
  TestResult,
  TestStep,
} from '@playwright/test/reporter';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, relative } from 'node:path';

type ProbeEventPayload = Record<string, unknown>;

interface ReporterOptions {
  runId?: string;
  endpoint?: string;
  token?: string;
  ndjsonPath?: string;
}

function now(): string {
  return new Date().toISOString();
}

function safeString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return value.stack || value.message;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function errorText(errors: TestError[]): string | undefined {
  if (!errors.length) return undefined;
  return errors
    .map((e) => e.stack || e.message || safeString(e))
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 8000);
}

class ProbeReporter implements Reporter {
  private readonly runId: string;
  private readonly endpoint?: string;
  private readonly token?: string;
  private readonly ndjsonPath?: string;
  private rootDir = process.cwd();

  constructor(options: ReporterOptions = {}) {
    this.runId = options.runId ?? process.env.PROBE_RUN_ID ?? 'unknown-run';
    this.endpoint = options.endpoint ?? process.env.PROBE_EVENT_ENDPOINT;
    this.token = options.token ?? process.env.PROBE_EVENT_TOKEN;
    this.ndjsonPath = options.ndjsonPath ?? process.env.PROBE_EVENT_NDJSON;
    if (this.ndjsonPath) {
      mkdirSync(dirname(this.ndjsonPath), { recursive: true });
    }
  }

  private emit(event: ProbeEventPayload): void {
    const payload = { ...event, runId: this.runId, timestamp: event.timestamp ?? now() };
    if (this.ndjsonPath) {
      try {
        appendFileSync(this.ndjsonPath, JSON.stringify(payload) + '\n', 'utf8');
      } catch {
        // Never fail the Playwright run because event persistence failed.
      }
    }
    if (this.endpoint) {
      void fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(this.token ? { 'x-probe-token': this.token } : {}),
        },
        body: JSON.stringify(payload),
      }).catch(() => {
        // Best-effort; the runner also tails the ndjson stream.
      });
    }
  }

  onBegin(_config: FullConfig, _suite: Suite): void {
    // Runner emits run.started; avoid duplicate.
  }

  onTestBegin(test: TestCase): void {
    const spec = this.specName(test);
    this.emit({ type: 'spec.started', spec });
    this.emit({ type: 'step.started', spec, title: test.title });
  }

  onStepBegin(test: TestCase, _result: TestResult, step: TestStep): void {
    if (step.category === 'test.step' || step.category === 'hook' || step.category === 'pw:api') {
      this.emit({
        type: 'step.started',
        spec: this.specName(test),
        title: step.titlePath().join(' › '),
      });
    }
  }

  onStepEnd(test: TestCase, _result: TestResult, step: TestStep): void {
    if (step.category === 'test.step' || step.category === 'hook' || step.category === 'pw:api') {
      const status = step.error ? 'failed' : 'passed';
      this.emit({
        type: 'step.finished',
        spec: this.specName(test),
        title: step.titlePath().join(' › '),
        status,
        durationMs: step.duration,
        ...(step.error ? { error: safeString(step.error.message || step.error) } : {}),
      });
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const spec = this.specName(test);
    const status = result.status === 'passed' ? 'passed' : result.status === 'skipped' ? 'skipped' : 'failed';
    const error = errorText(result.errors);
    this.emit({
      type: 'step.finished',
      spec,
      title: test.title,
      status,
      durationMs: result.duration,
      ...(error ? { error } : {}),
    });

    for (const attachment of result.attachments) {
      if (!attachment.path) continue;
      this.emit({
        type: 'artifact',
        kind: attachment.name || attachment.contentType || 'attachment',
        path: attachment.path,
        redacted: false,
      });
    }

    for (const entry of result.stdout) {
      const text = typeof entry === 'string' ? entry : '[stdout buffer]';
      if (text.trim()) this.emit({ type: 'console', level: 'stdout', text: text.slice(0, 4000) });
    }
    for (const entry of result.stderr) {
      const text = typeof entry === 'string' ? entry : '[stderr buffer]';
      if (text.trim()) this.emit({ type: 'console', level: 'stderr', text: text.slice(0, 4000) });
    }
  }

  onError(error: TestError): void {
    this.emit({ type: 'error', message: safeString(error.message || error), stack: error.stack });
  }

  async onEnd(_result: FullResult): Promise<void> {
    // Runner emits run.finished with full summary.
  }

  private specName(test: TestCase): string {
    try {
      return relative(this.rootDir, test.location.file).replace(/\\/g, '/');
    } catch {
      return test.location.file;
    }
  }
}

export default ProbeReporter;
