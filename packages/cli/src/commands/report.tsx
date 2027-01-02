import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';

export interface ReportOptions {
  json?: boolean;
  open?: boolean;
  dir?: string;
}

async function findLatestReportDir(artifactsRoot: string): Promise<string | null> {
  if (!existsSync(artifactsRoot)) return null;
  const entries = await readdir(artifactsRoot, { withFileTypes: true });
  const dirs: Array<{ path: string; mtime: number }> = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const reportDir = join(artifactsRoot, entry.name, 'report');
    const jsonPath = join(reportDir, 'report.json');
    if (!existsSync(jsonPath)) continue;
    try {
      const info = await stat(jsonPath);
      dirs.push({ path: reportDir, mtime: info.mtimeMs });
    } catch {
      // ignore
    }
  }
  dirs.sort((a, b) => b.mtime - a.mtime);
  return dirs[0]?.path ?? null;
}

export async function runReport(runId: string | undefined, options: ReportOptions): Promise<number> {
  const cwd = process.cwd();
  const artifactsRoot = resolve(cwd, options.dir ?? '.probe/artifacts');
  let reportDir: string | null;

  if (runId) {
    const candidate = resolve(artifactsRoot, runId, 'report');
    if (existsSync(join(candidate, 'report.json'))) {
      reportDir = candidate;
    } else {
      console.error(`No report found for run: ${runId}`);
      return 1;
    }
  } else {
    reportDir = await findLatestReportDir(artifactsRoot);
    if (!reportDir) {
      console.error(`No reports found in ${artifactsRoot}`);
      console.error('Run a spec first: probe run --spec <spec-file>');
      return 1;
    }
  }

  const jsonPath = join(reportDir, 'report.json');
  const htmlPath = join(reportDir, 'report.html');
  const junitPath = join(reportDir, 'junit.xml');

  if (options.json) {
    console.log(await readFile(jsonPath, 'utf8'));
    return 0;
  }

  const report = JSON.parse(await readFile(jsonPath, 'utf8')) as {
    runId?: string;
    status?: string;
    summary?: { total?: number; passed?: number; failed?: number; flaky?: number; skipped?: number };
  };

  console.log(`Run:    ${report.runId ?? runId ?? 'unknown'}`);
  console.log(`Status: ${report.status ?? 'unknown'}`);
  if (report.summary) {
    console.log(
      `Tests:  total=${report.summary.total ?? 0} passed=${report.summary.passed ?? 0} failed=${report.summary.failed ?? 0} flaky=${report.summary.flaky ?? 0} skipped=${report.summary.skipped ?? 0}`,
    );
  }
  console.log(`JSON:   ${jsonPath}`);
  if (existsSync(junitPath)) console.log(`JUnit:  ${junitPath}`);
  if (existsSync(htmlPath)) console.log(`HTML:   ${htmlPath}`);

  if (options.open && existsSync(htmlPath)) {
    const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', htmlPath] : [htmlPath];
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    child.unref();
    console.log('Opened HTML report.');
  }

  return 0;
}
