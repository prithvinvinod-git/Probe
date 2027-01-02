import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redactText, redactValue, type ProbeEvent } from '@probe/shared';
import { writeReports, type RunReport, type RunReportTest } from '@probe/integrations';
import { collectFiles, mimeForPath, readImageAsDataUrl, storeArtifacts } from './artifacts.js';
import type { RunPlaywrightOptions, RunPlaywrightResult } from './types.js';

const require = createRequire(import.meta.url);

function now(): string {
  return new Date().toISOString();
}

function resolvePlaywrightCli(): string {
  // Resolve the Playwright test CLI from the installed @playwright/test package.
  return require.resolve('@playwright/test/cli');
}

async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

function normalizeSpec(cwd: string, spec?: string): string[] {
  if (!spec) return [];
  const abs = isAbsolute(spec) ? spec : resolve(cwd, spec);
  // Playwright treats positional args as file filters/globs relative to testDir.
  // Prefer a relative path when the spec is inside cwd for cross-platform reliability.
  const rel = relative(cwd, abs);
  const isInsideCwd = rel && !rel.startsWith('..') && !isAbsolute(rel);
  return [isInsideCwd ? rel.replace(/\\/g, '/') : abs.replace(/\\/g, '/')];
}

async function writeGeneratedConfig(options: {
  configPath: string;
  reporterPath: string;
  outputDir: string;
  testDir: string;
  baseUrl?: string;
  runId: string;
  eventEndpoint?: string;
  eventToken?: string;
  ndjsonPath: string;
  workers?: number;
  retries?: number;
  timeoutMs?: number;
  headed?: boolean;
  frameMode?: string;
}): Promise<void> {
  const cfg = {
    reporterPath: options.reporterPath.replace(/\\/g, '/'),
    outputDir: options.outputDir.replace(/\\/g, '/'),
    testDir: options.testDir.replace(/\\/g, '/'),
    baseUrl: options.baseUrl,
    runId: options.runId,
    eventEndpoint: options.eventEndpoint,
    eventToken: options.eventToken,
    ndjsonPath: options.ndjsonPath.replace(/\\/g, '/'),
    workers: options.workers ?? 1,
    retries: options.retries ?? 0,
    timeoutMs: options.timeoutMs ?? 30000,
    headed: options.headed ?? false,
    frameMode: options.frameMode ?? 'stream',
  };

  // Generated config is plain ESM JS so Playwright can load it without ts-node.
  // Avoid importing @playwright/test from the user's cwd; Playwright accepts a plain object.
  const content = `const opts = ${JSON.stringify(cfg, null, 2)};

export default {
  testDir: opts.testDir,
  timeout: opts.timeoutMs,
  retries: opts.retries,
  workers: opts.workers,
  outputDir: opts.outputDir,
  reporter: [
    ['list'],
    [opts.reporterPath, {
      runId: opts.runId,
      endpoint: opts.eventEndpoint,
      token: opts.eventToken,
      ndjsonPath: opts.ndjsonPath,
    }],
  ],
  use: {
    baseURL: opts.baseUrl,
    headless: !opts.headed,
    trace: 'retain-on-failure',
    screenshot: 'on',
    video: 'retain-on-failure',
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      args: ['--disable-dev-shm-usage'],
    },
  },
};
`;
  await ensureDir(dirname(options.configPath));
  await writeFile(options.configPath, content, 'utf8');
}



async function readNdjsonEvents(ndjsonPath: string): Promise<ProbeEvent[]> {
  try {
    const raw = await readFile(ndjsonPath, 'utf8');
    return raw
      .split(/\r?\n/)
      .filter(Boolean)
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as ProbeEvent];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

function summarizeEvents(events: ProbeEvent[], runId: string, projectName: string, startedAt: string, finishedAt: string, artifactsDir: string, baseUrl?: string): RunReport {
  const tests = new Map<string, RunReportTest>();

  for (const event of events) {
    if (event.type === 'step.finished') {
      // We emit step.finished for both individual steps and the test title.
      // Use spec+title as key; test titles are emitted by onTestEnd.
      const key = `${event.spec}::${event.title}`;
      const existing = tests.get(key);
      const next: RunReportTest = {
        id: key,
        spec: event.spec,
        title: event.title,
        status: event.status === 'passed' ? 'passed' : event.status === 'skipped' ? 'skipped' : 'failed',
        durationMs: event.durationMs,
        error: event.error,
        attachments: existing?.attachments ?? [],
      };
      // Prefer the terminal test-level record (has duration from onTestEnd) by overwriting.
      tests.set(key, next);
    } else if (event.type === 'artifact') {
      // Attach to the most recent test for the same run if possible.
      const last = [...tests.values()].at(-1);
      if (last) {
        last.attachments.push({ name: event.kind, path: event.path, contentType: mimeForPath(event.path) });
      }
    }
  }

  // Heuristic: keep only entries that look like test case titles (not hook/pw:api steps).
  const hookTitles = new Set(['Before Hooks', 'After Hooks', 'Worker Cleanup', 'Fixture']);
  const all = [...tests.values()];
  const onlyTests = all.filter((t) => !t.title.includes('›') && !hookTitles.has(t.title));
  const finalTests = onlyTests.length > 0 ? onlyTests : all;

  const summary = {
    total: finalTests.length,
    passed: finalTests.filter((t) => t.status === 'passed').length,
    failed: finalTests.filter((t) => t.status === 'failed' || t.status === 'error').length,
    flaky: finalTests.filter((t) => t.status === 'flaky').length,
    skipped: finalTests.filter((t) => t.status === 'skipped').length,
  };

  const status: RunReport['status'] =
    summary.failed > 0 ? 'failed' : summary.flaky > 0 ? 'flaky' : summary.total === 0 ? 'error' : 'passed';

  return {
    runId,
    projectName,
    baseUrl,
    startedAt,
    finishedAt,
    durationMs: Math.max(0, new Date(finishedAt).getTime() - new Date(startedAt).getTime()),
    status,
    summary,
    tests: finalTests,
    artifactsDir,
  };
}

export async function runPlaywright(options: RunPlaywrightOptions): Promise<RunPlaywrightResult> {
  const startedAt = now();
  const cwd = resolve(options.cwd);
  const outputDir = resolve(options.outputDir);
  const reportDir = resolve(options.reportDir);
  const artifactsDir = resolve(options.artifactsDir);
  const runtimeDir = resolve(cwd, '.probe', 'runtime', options.runId);
  const ndjsonPath = join(runtimeDir, 'events.ndjson');
  const configPath = join(runtimeDir, 'playwright.probe.config.mjs');
  // Reporter lives next to the compiled runner in dist/.
  const reporterPath = resolve(dirname(fileURLToPath(import.meta.url)), 'probe-reporter.js');

  await Promise.all([ensureDir(outputDir), ensureDir(reportDir), ensureDir(artifactsDir), ensureDir(runtimeDir)]);

  const emit = async (event: ProbeEvent): Promise<void> => {
    const safe = redactValue(event).value;
    await options.sink?.emit(safe);
  };

  const specArgs = normalizeSpec(cwd, options.spec);
  const pwCli = resolvePlaywrightCli();

  await emit({
    type: 'run.started',
    runId: options.runId,
    stage: 'RUNNING',
    timestamp: startedAt,
  });

  await writeGeneratedConfig({
    configPath,
    reporterPath,
    outputDir,
    testDir: cwd,
    baseUrl: options.baseUrl,
    runId: options.runId,
    eventEndpoint: options.eventEndpoint,
    eventToken: options.eventToken,
    ndjsonPath,
    workers: options.workers,
    retries: options.retries,
    timeoutMs: options.timeoutMs,
    headed: options.headed,
    frameMode: options.frameMode,
  });

  const args = [pwCli, 'test', ...specArgs, '-c', configPath];
  if (options.grep) args.push('--grep', options.grep);

  const child = spawn(process.execPath, args, {
    cwd,
    env: {
      ...process.env,
      ...options.env,
      PROBE_RUN_ID: options.runId,
      PROBE_EVENT_ENDPOINT: options.eventEndpoint ?? '',
      PROBE_EVENT_TOKEN: options.eventToken ?? '',
      PROBE_EVENT_NDJSON: ndjsonPath,
      // Force color off for clean logs; Playwright still emits useful text.
      FORCE_COLOR: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  let cancelled = false;
  const onAbort = () => {
    cancelled = true;
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
    setTimeout(() => {
      if (!child.killed) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
    }, 3000).unref();
  };
  options.signal?.addEventListener('abort', onAbort, { once: true });

  const forwardLine = async (source: 'stdout' | 'stderr', line: string): Promise<void> => {
    const text = line.trimEnd();
    if (!text) return;
    const redacted = redactText(text).text;
    await emit({
      type: 'console',
      runId: options.runId,
      level: source,
      text: redacted.slice(0, 4000),
      timestamp: now(),
    });
  };

  const attachStream = (stream: NodeJS.ReadableStream, source: 'stdout' | 'stderr') => {
    let buffer = '';
    stream.on('data', (chunk: Buffer | string) => {
      buffer += String(chunk);
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        void forwardLine(source, line);
      }
    });
    stream.on('end', () => {
      if (buffer) void forwardLine(source, buffer);
    });
  };
  if (child.stdout) attachStream(child.stdout, 'stdout');
  if (child.stderr) attachStream(child.stderr, 'stderr');

  // Frame stream baseline: poll output dir for new screenshots and emit as frames.
  const seenFrames = new Set<string>();
  let frameSeq = 0;
  const pollFrames = async () => {
    if (options.frameMode === 'headed' || options.frameMode === 'vnc') return;
    const files = await collectFiles(outputDir);
    const images = files.filter((f) => /\.(png|jpg|jpeg)$/i.test(f)).slice(-10);
    for (const file of images) {
      let mtime: string;
      try {
        mtime = String((await stat(file)).mtimeMs);
      } catch {
        continue;
      }
      const key = `${file}:${mtime}`;
      if (seenFrames.has(key)) continue;
      seenFrames.add(key);
      const data = await readImageAsDataUrl(file);
      if (!data) continue;
      frameSeq += 1;
      await emit({
        type: 'frame',
        runId: options.runId,
        seq: frameSeq,
        imageBase64: data.base64,
        mime: data.mime,
        timestamp: now(),
      });
    }
  };

  const fps = Math.max(1, Math.min(options.frameFps ?? 5, 10));
  const frameTimer = setInterval(() => {
    void pollFrames().catch(() => {});
  }, Math.max(500, Math.round(1000 / fps)));

  const exitCode: number | null = await new Promise((resolvePromise) => {
    child.on('error', async (error) => {
      await emit({
        type: 'error',
        runId: options.runId,
        message: redactText(error.message).text,
        stack: error.stack,
        timestamp: now(),
      });
      resolvePromise(1);
    });
    child.on('close', (code) => resolvePromise(code));
  });

  clearInterval(frameTimer);
  options.signal?.removeEventListener('abort', onAbort);
  await pollFrames().catch(() => {});

  // Tail reporter ndjson and forward any events not already seen by sink consumers.
  // (Sink may be the EventBus, which is also used by SSE/WS; posting via HTTP would duplicate,
  // so the reporter defaults to ndjson only when endpoint isn't set. We still forward here.)
  const events = await readNdjsonEvents(ndjsonPath);
  if (!options.eventEndpoint) {
    // Forward recorded events to the in-process sink for live consumers.
    for (const event of events) {
      await emit({ ...event, runId: options.runId } as ProbeEvent);
    }
  }

  const finishedAt = now();
  const storedArtifacts = await storeArtifacts({ sourceDir: outputDir, destDir: artifactsDir, redact: true });
  for (const artifact of storedArtifacts) {
    await emit({
      type: 'artifact',
      runId: options.runId,
      kind: artifact.kind,
      path: artifact.storedPath,
      redacted: artifact.redacted,
      timestamp: now(),
    });
  }

  let report = summarizeEvents(events, options.runId, options.projectName, startedAt, finishedAt, artifactsDir, options.baseUrl);

  // If the reporter didn't capture test-level details (e.g. config load failure), fall back to exit code.
  if (report.summary.total === 0) {
    report = {
      ...report,
      status: cancelled ? 'cancelled' : exitCode === 0 ? 'passed' : 'error',
      summary: { ...report.summary },
    };
  } else if (cancelled) {
    report = { ...report, status: 'cancelled' };
  }

  const written = await writeReports(report, reportDir, { junit: true, html: true, json: true });
  const reportPaths = {
    json: written.jsonPath,
    ...(written.junitPath ? { junit: written.junitPath } : {}),
    ...(written.htmlPath ? { html: written.htmlPath } : {}),
  };
  const result: RunPlaywrightResult = {
    status: report.status,
    exitCode,
    report,
    reportPaths,
    tests: report.tests,
  };

  await emit({
    type: 'run.finished',
    runId: options.runId,
    status: report.status === 'error' ? 'error' : report.status === 'cancelled' ? 'cancelled' : report.status === 'failed' ? 'failed' : report.status === 'flaky' ? 'flaky' : 'passed',
    summary: {
      ...report.summary,
      exitCode,
      reportPaths,
      artifactsDir,
      cancelled,
    },
    timestamp: finishedAt,
  });

  return result;
}

export function getPlaywrightVersion(): string {
  try {
    const pkgPath = require.resolve('@playwright/test/package.json');
    const pkg = require(pkgPath) as { version?: string };
    return pkg.version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}
