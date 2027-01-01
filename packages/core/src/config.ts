import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { createJiti } from 'jiti';
import { z } from 'zod';
import { ProbeConfigSchema, type ProbeConfig, writeFileAtomic } from '@probe/shared';

export const CONFIG_FILENAMES = ['probe.config.ts', 'probe.config.mts', 'probe.config.js', 'probe.config.mjs'] as const;

export function generateDefaultConfig(name: string, baseUrl: string, allowLocal = false): string {
  const safeName = name.replace(/'/g, "\\'");
  const safeUrl = baseUrl.replace(/'/g, "\\'");
  return `/** @type {import('@probe/cli').ProbeConfigInput} */
export default {
  version: 1,
  name: '${safeName}',
  baseUrl: '${safeUrl}',
  specDir: 'tests/probe',
  artifactsDir: '.probe/artifacts',
  cacheDir: '.probe/cache',
  authDir: '.probe/auth',
  databaseUrlEnv: 'DATABASE_URL',
  server: { host: '127.0.0.1', port: 4310 },
  environments: {},
  ai: {
    provider: 'openai',
    model: 'gpt-4o',
    apiKeyEnv: 'OPENAI_API_KEY',
    maxContextTokens: 24000,
  },
  packs: [
    { id: 'a11y', enabled: true, options: {} },
    { id: 'links', enabled: true, options: {} },
    { id: 'console-network', enabled: true, options: {} },
  ],
  approval: { plan: true, diff: true },
  liveView: { mode: 'stream', transport: 'websocket', frameFps: 5 },
  integrations: { junit: true, html: true, githubPr: false },
  limits: {
    crawl: { maxPages: 50, maxDepth: 3, perPageTimeoutMs: 15000, totalTimeoutMs: 120000, allowLocal: ${allowLocal ? 'true' : 'false'} },
    index: { maxFiles: 3000, maxFileBytes: 524288, maxGraphEdges: 20000, totalTimeoutMs: 120000 },
    execution: { workers: 2, retries: 1, frameFps: 5, artifactRetentionDays: 30 },
  },
};
`;
}

export function defineProbeConfig(config: z.input<typeof ProbeConfigSchema>): ProbeConfig {
  return ProbeConfigSchema.parse(config);
}
export type ProbeConfigInput = z.input<typeof ProbeConfigSchema>;

export async function findConfigPath(rootDir: string): Promise<string | null> {
  for (const filename of CONFIG_FILENAMES) {
    const candidate = resolve(rootDir, filename);
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // continue
    }
  }
  return null;
}

export interface LoadedConfig {
  config: ProbeConfig;
  configPath: string;
  hash: string;
}

export async function loadProbeConfig(rootDir: string, explicitPath?: string): Promise<LoadedConfig> {
  const configPath = explicitPath ? resolve(rootDir, explicitPath) : await findConfigPath(rootDir);
  if (!configPath) {
    throw new Error(`No probe.config.ts found in ${rootDir}. Run "probe init" first.`);
  }
  const source = await readFile(configPath, 'utf8');
  const hash = createHash('sha256').update(source).digest('hex');
  const jiti = createJiti(import.meta.url, { interopDefault: true });
  const loaded = await jiti.import<{ default?: unknown } & Record<string, unknown>>(configPath);
  const raw = loaded.default ?? loaded;
  const config = ProbeConfigSchema.parse(raw);
  return { config, configPath, hash };
}

export async function writeDefaultConfig(rootDir: string, name: string, baseUrl: string, allowLocal = false): Promise<string> {
  const target = resolve(rootDir, 'probe.config.ts');
  await writeFileAtomic(target, generateDefaultConfig(name, baseUrl, allowLocal));
  return target;
}

export function resolveDatabaseUrl(config: ProbeConfig): string {
  return process.env[config.databaseUrlEnv] ?? 'postgres://probe:probe@localhost:5432/probe';
}

export function configFileName(configPath: string): string {
  return basename(configPath);
}
