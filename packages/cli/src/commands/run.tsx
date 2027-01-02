import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { render } from 'ink';
import { createServer, findConfigPath, loadProbeConfig } from '@probe/core';
import { ProjectRepository } from '@probe/db';
import { runPlaywright } from '@probe/runner';
import { createLogger } from '@probe/shared';
import { RunView } from '../tui/RunView.js';

const log = createLogger('cli:run');

export interface RunOptions {
  spec?: string;
  config?: string;
  headed?: boolean;
  yes?: boolean;
  json?: boolean;
  junit?: boolean;
  html?: boolean;
  workers?: string;
  retries?: string;
  grep?: string;
  frameFps?: string;
  timeout?: string;
}

function isUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export async function runRun(target: string | undefined, options: RunOptions): Promise<number> {
  // Phase 5 full loop is URL-driven. Phase 2 supports direct spec execution.
  const specArg = options.spec ?? (target && !isUrl(target) ? target : undefined);
  if (!specArg) {
    if (target && isUrl(target)) {
      console.error('probe run <url>: full scan→plan→generate→run→report loop is scheduled for Phase 5.');
      console.error('Phase 2 supports direct spec execution: probe run --spec ./tests/sample.spec.ts');
      return 2;
    }
    console.error('Usage: probe run --spec <spec-file-or-dir>');
    console.error('       probe run <spec-file-or-dir>');
    return 2;
  }

  const cwd = process.cwd();
  const configPath = options.config ? resolve(cwd, options.config) : await findConfigPath(cwd);
  if (!configPath) {
    console.error('No probe.config.ts found. Run "probe init" first.');
    return 1;
  }
  const { config } = await loadProbeConfig(cwd, configPath);

  const specPath = resolve(cwd, specArg);
  if (!existsSync(specPath)) {
    console.error(`Spec not found: ${specPath}`);
    return 1;
  }

  const server = await createServer({ rootDir: cwd, config });
  const { url, token } = await server.start();
  log.info('core server started for run', { url });

  const projects = new ProjectRepository(server.connection.db);
  const project = (await projects.findByRootDir(cwd)) ?? (await projects.create({
    name: config.name,
    rootDir: cwd,
    baseUrl: config.baseUrl,
  }));

  const run = await server.orchestrator.createRun(project.id, 'cli', {
    spec: specPath,
    baseUrl: config.baseUrl,
  });

  const artifactsDir = resolve(cwd, config.artifactsDir, run.id);
  const reportDir = resolve(artifactsDir, 'report');
  const outputDir = resolve(artifactsDir, 'playwright');
  const abort = new AbortController();

  let tui: ReturnType<typeof render> | null = null;
  const useTui = Boolean(process.stdin.isTTY && !options.json);

  const stop = () => {
    if (!abort.signal.aborted) abort.abort();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);

  try {
    if (useTui) {
      tui = render(
        <RunView
          runId={run.id}
          spec={specPath}
          serverUrl={url}
          subscribe={(listener) => server.orchestrator.events.subscribe(run.id, listener)}
          replay={(listener) => server.orchestrator.events.replay(run.id, listener)}
          onCancel={stop}
        />,
      );
    } else {
      console.log(`Run ${run.id}`);
      console.log(`Spec: ${specPath}`);
      console.log(`Server: ${url}`);
    }

    const result = await runPlaywright({
      runId: run.id,
      projectName: config.name,
      cwd,
      spec: specPath,
      baseUrl: config.baseUrl,
      headed: options.headed ?? false,
      workers: options.workers ? Number(options.workers) : config.limits.execution.workers,
      retries: options.retries ? Number(options.retries) : config.limits.execution.retries,
      timeoutMs: options.timeout ? Number(options.timeout) : undefined,
      grep: options.grep,
      outputDir,
      reportDir,
      artifactsDir,
      sink: {
        emit: (event) => {
          server.orchestrator.events.publish(event);
        },
      },
      eventToken: token,
      eventEndpoint: `${url}/api/runs/${run.id}/events`,
      frameMode: config.liveView.mode,
      frameFps: options.frameFps ? Number(options.frameFps) : config.liveView.frameFps,
      signal: abort.signal,
    });

    // Persist terminal status in DB.
    const status = result.status === 'passed' ? 'passed'
      : result.status === 'cancelled' ? 'cancelled'
      : result.status === 'flaky' ? 'flaky'
      : result.status === 'error' ? 'error'
      : 'failed';
    await server.orchestrator.finish(run.id, status, {
      ...result.report.summary,
      reportPaths: result.reportPaths,
      artifactsDir,
    });

    if (options.json) {
      console.log(JSON.stringify({ runId: run.id, status: result.status, report: result.report, reportPaths: result.reportPaths }, null, 2));
    } else if (!useTui) {
      console.log(`Status: ${result.status}`);
      console.log(`JSON:   ${result.reportPaths.json}`);
      if (result.reportPaths.junit) console.log(`JUnit:  ${result.reportPaths.junit}`);
      if (result.reportPaths.html) console.log(`HTML:   ${result.reportPaths.html}`);
    }

    return result.status === 'passed' ? 0 : 1;
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    if (tui) {
      // Give the final frame a moment to render.
      await new Promise((r) => setTimeout(r, 150));
      tui.unmount();
    }
    await server.close();
  }
}
