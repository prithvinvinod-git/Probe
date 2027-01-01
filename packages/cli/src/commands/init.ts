import { basename, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { ensureDir, writeFileAtomic } from '@probe/shared';
import { findConfigPath, loadProbeConfig, writeDefaultConfig } from '@probe/core';

export interface InitOptions {
  yes?: boolean;
  name?: string;
  url?: string;
  dir?: string;
  force?: boolean;
}

const COMPOSE_TEMPLATE = `services:
  postgres:
    image: postgres:16-alpine
    platform: \${PROBE_DB_PLATFORM:-}
    restart: unless-stopped
    environment:
      POSTGRES_USER: \${POSTGRES_USER:-probe}
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:-probe}
      POSTGRES_DB: \${POSTGRES_DB:-probe}
    ports:
      - "\${POSTGRES_PORT:-5432}:5432"
    volumes:
      - probe_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U \${POSTGRES_USER:-probe} -d \${POSTGRES_DB:-probe}"]
      interval: 5s
      timeout: 3s
      retries: 12

volumes:
  probe_pgdata:
`;

const ENV_EXAMPLE = `DATABASE_URL=postgres://probe:probe@localhost:5432/probe
# Set the key for your chosen AI provider:
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_API_KEY=
OPENROUTER_API_KEY=
OLLAMA_BASE_URL=http://127.0.0.1:11434
`;

const GITIGNORE_ENTRIES = ['.probe/', '.env', '.env.*', '!.env.example', 'test-results/', 'playwright-report/'];

async function fileExists(path: string): Promise<boolean> {
  try {
    await readFile(path);
    return true;
  } catch {
    return false;
  }
}

export async function runInit(options: InitOptions): Promise<void> {
  const rootDir = resolve(process.cwd(), options.dir ?? '.');
  const existing = await findConfigPath(rootDir);
  if (existing && !options.force && !options.yes) {
    throw new Error(`Configuration already exists at ${existing}. Use --force to overwrite.`);
  }

  const name = options.name ?? basename(rootDir);
  const baseUrl = options.url ?? 'http://localhost:3000';
  const allowLocal = /localhost|127\.0\.0\.1|\[::1\]/i.test(baseUrl);

  await ensureDir(rootDir);
  const configPath = await writeDefaultConfig(rootDir, name, baseUrl, allowLocal);
  // Validate generated config immediately.
  await loadProbeConfig(rootDir, configPath);

  for (const dir of ['.probe/artifacts', '.probe/cache', '.probe/auth', 'tests/probe']) {
    await ensureDir(resolve(rootDir, dir));
  }
  await writeFileAtomic(resolve(rootDir, '.probe/.gitignore'), '*\n!.gitignore\n');

  const gitignorePath = resolve(rootDir, '.gitignore');
  let gitignore = (await fileExists(gitignorePath)) ? await readFile(gitignorePath, 'utf8') : '';
  const missing = GITIGNORE_ENTRIES.filter((entry) => !gitignore.split(/\r?\n/).includes(entry));
  if (missing.length > 0) {
    gitignore = `${gitignore.trimEnd()}\n${missing.join('\n')}\n`;
    await writeFileAtomic(gitignorePath, gitignore);
  }

  if (!(await fileExists(resolve(rootDir, '.env.example')))) {
    await writeFileAtomic(resolve(rootDir, '.env.example'), ENV_EXAMPLE);
  }
  if (!(await fileExists(resolve(rootDir, 'docker-compose.yml')))) {
    await writeFileAtomic(resolve(rootDir, 'docker-compose.yml'), COMPOSE_TEMPLATE);
  }

  console.log(`Initialized Probe in ${rootDir}`);
  console.log(`  config:   ${configPath}`);
  console.log(`  specDir:  ${resolve(rootDir, 'tests/probe')}`);
  console.log(`  baseUrl:  ${baseUrl}${allowLocal ? ' (allowLocal enabled)' : ''}`);
  console.log('');
  console.log('Next steps:');
  console.log('  1. docker compose up -d');
  console.log('  2. npx playwright install chromium');
  console.log('  3. probe doctor');
}
