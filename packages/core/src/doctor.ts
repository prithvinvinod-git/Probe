import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { DoctorCheck, DoctorReport, ProbeConfig } from '@probe/shared';
import { checkDatabase, createDb, runMigrations } from '@probe/db';
import { resolveDatabaseUrl } from './config.js';

const execFileAsync = promisify(execFile);

async function runCommand(cmd: string, args: string[], timeoutMs = 4000): Promise<{ ok: boolean; output: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: timeoutMs, windowsHide: true });
    return { ok: true, output: (stdout || stderr).trim() };
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string };
    return { ok: false, output: (err.stderr || err.stdout || err.message || 'command failed').trim() };
  }
}

export function playwrightBrowsersPath(): string {
  if (process.platform === 'win32') {
    return join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'ms-playwright');
  }
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Caches', 'ms-playwright');
  }
  return join(process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'ms-playwright');
}

export interface DoctorOptions {
  config?: ProbeConfig;
  rootDir?: string;
  /** When true, only report local capabilities; skip DB connection and migrations. */
  skipDatabase?: boolean;
}

export async function runDoctorChecks(options: DoctorOptions = {}): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];
  const platform = process.platform;
  const arch = process.arch;
  const nodeMajor = Number(process.versions.node.split('.')[0] ?? 0);

  checks.push({
    id: 'node',
    label: 'Node.js >= 22',
    status: nodeMajor >= 22 ? 'ok' : 'error',
    detail: process.version,
    ...(nodeMajor < 22 ? { fix: 'Install Node.js 22 LTS from https://nodejs.org' } : {}),
  });

  checks.push({
    id: 'platform',
    label: 'Supported platform / architecture',
    status: ['win32', 'darwin', 'linux'].includes(platform) && ['x64', 'arm64'].includes(arch) ? 'ok' : 'warn',
    detail: `${platform}/${arch}`,
    ...(!['win32', 'darwin', 'linux'].includes(platform) || !['x64', 'arm64'].includes(arch)
      ? { fix: 'Probe supports Windows, macOS, Linux on x64 and arm64.' }
      : {}),
  });

  const dockerVersion = await runCommand('docker', ['--version']);
  checks.push({
    id: 'docker-cli',
    label: 'Docker CLI',
    status: dockerVersion.ok ? 'ok' : 'error',
    detail: dockerVersion.ok ? dockerVersion.output : 'docker executable not found on PATH',
    ...(dockerVersion.ok ? {} : { fix: 'Install Docker Desktop (Windows/macOS) or Docker Engine (Linux).' }),
  });

  if (dockerVersion.ok) {
    const daemon = await runCommand('docker', ['info', '--format', '{{.ServerVersion}}']);
    checks.push({
      id: 'docker-daemon',
      label: 'Docker daemon',
      status: daemon.ok ? 'ok' : 'error',
      detail: daemon.ok ? daemon.output : 'Cannot connect to Docker daemon',
      ...(daemon.ok ? {} : {
        fix: platform === 'win32'
          ? 'Start Docker Desktop with the WSL2 backend enabled, then re-run probe doctor.'
          : 'Start the Docker service, then re-run probe doctor.',
      }),
    });
    const compose = await runCommand('docker', ['compose', 'version']);
    checks.push({
      id: 'docker-compose',
      label: 'Docker Compose',
      status: compose.ok ? 'ok' : 'warn',
      detail: compose.ok ? compose.output.split('\n')[0] ?? 'available' : 'docker compose plugin not available',
      ...(compose.ok ? {} : { fix: 'Install Docker Compose v2.' }),
    });
  }

  if (!options.skipDatabase && options.config) {
    const conn = createDb(resolveDatabaseUrl(options.config));
    try {
      const connected = await checkDatabase(conn);
      if (connected) {
        const applied = await runMigrations(conn);
        checks.push({
          id: 'postgres',
          label: 'Postgres connection & migrations',
          status: 'ok',
          detail: applied.length > 0 ? `connected; applied ${applied.join(', ')}` : 'connected; schema up to date',
        });
      } else {
        checks.push({
          id: 'postgres',
          label: 'Postgres connection & migrations',
          status: 'error',
          detail: 'Cannot connect to Postgres',
          fix: 'Run "docker compose up -d" and verify DATABASE_URL.',
        });
      }
    } catch (error) {
      checks.push({
        id: 'postgres',
        label: 'Postgres connection & migrations',
        status: 'error',
        detail: (error as Error).message,
        fix: 'Run "docker compose up -d" and verify DATABASE_URL.',
      });
    } finally {
      await conn.close();
    }
  }

  const browsersDir = playwrightBrowsersPath();
  const hasBrowser = existsSync(browsersDir);
  checks.push({
    id: 'playwright-browsers',
    label: 'Playwright browsers',
    status: hasBrowser ? 'ok' : 'warn',
    detail: hasBrowser ? browsersDir : `No browser cache found at ${browsersDir}`,
    ...(hasBrowser ? {} : { fix: 'Run "npx playwright install chromium" (add --with-deps on Linux).' }),
  });

  if (options.config) {
    const ai = options.config.ai;
    const keyPresent = ai.provider === 'ollama' ? Boolean(process.env.OLLAMA_BASE_URL) : Boolean(process.env[ai.apiKeyEnv]);
    checks.push({
      id: 'ai-provider',
      label: `AI provider credentials (${ai.provider})`,
      status: keyPresent ? 'ok' : 'warn',
      detail: keyPresent ? `${ai.model} ready` : `Set ${ai.provider === 'ollama' ? 'OLLAMA_BASE_URL' : ai.apiKeyEnv}`,
      ...(keyPresent ? {} : { fix: `Export ${ai.provider === 'ollama' ? 'OLLAMA_BASE_URL' : ai.apiKeyEnv} or configure a local Ollama instance.` }),
    });
  }

  return {
    ok: !checks.some((c) => c.status === 'error'),
    platform,
    arch,
    nodeVersion: process.version,
    checks,
  };
}
