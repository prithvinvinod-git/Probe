import { afterAll, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { schema } from '@probe/db';
import { createServer } from './server.js';

interface FakeResult {
  rows: Array<Record<string, unknown>>;
  rowCount: number;
}

const projectRow = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'smoke',
  root_dir: 'C:/tmp/smoke',
  repo_url: null,
  base_url: 'http://localhost:3000',
  config_hash: null,
  created_at: new Date(),
  updated_at: new Date(),
};

const runRow = {
  id: '22222222-2222-4222-8222-222222222222',
  project_id: projectRow.id,
  environment_id: null,
  trigger: 'test',
  status: 'queued',
  stage: 'INIT',
  config_snapshot: {},
  summary: {},
  started_at: null,
  finished_at: null,
  created_at: new Date(),
};

type QueryArg = string | { text: string; values?: unknown[]; rowMode?: string };

const PROJECT_COLUMNS = ['id', 'name', 'root_dir', 'repo_url', 'base_url', 'config_hash', 'created_at', 'updated_at'];
const RUN_COLUMNS = [
  'id', 'project_id', 'environment_id', 'trigger', 'status', 'stage',
  'config_snapshot', 'summary', 'started_at', 'finished_at', 'created_at',
];

/** Minimal pg.Pool-shaped stub; verifies HTTP + Drizzle query wiring without a live Docker daemon. */
function createFakePool() {
  const queries: string[] = [];
  let projectInserted = false;
  let runInserted = false;
  const asRows = (arg: QueryArg, rows: Array<Record<string, unknown>>, columns: string[]): FakeResult => ({
    rows: typeof arg === 'object' && arg.rowMode === 'array'
      ? rows.map((r) => columns.map((c) => r[c]))
      : rows,
    rowCount: rows.length,
  });

  const pool = {
    async query(arg: QueryArg): Promise<FakeResult> {
      const sql = typeof arg === 'string' ? arg : arg.text;
      queries.push(sql);
      const s = sql.toLowerCase().trim();
      if (s === 'select 1') return asRows(arg, [{ '?column?': 1 }], ['?column?']);
      if (s.includes('schema_migrations') && s.startsWith('select')) return asRows(arg, [], []);
      if (s.includes('insert into "projects"')) {
        projectInserted = true;
        return asRows(arg, [projectRow], PROJECT_COLUMNS);
      }
      if (s.includes('insert into "runs"')) {
        runInserted = true;
        return asRows(arg, [runRow], RUN_COLUMNS);
      }
      if (s.includes('from "projects"') && s.startsWith('select')) {
        return asRows(arg, projectInserted ? [projectRow] : [], PROJECT_COLUMNS);
      }
      if (s.includes('from "runs"') && s.startsWith('select')) {
        return asRows(arg, runInserted ? [runRow] : [], RUN_COLUMNS);
      }
      return asRows(arg, [], []);
    },
    async connect() {
      return {
        async query(arg: QueryArg) { return pool.query(arg); },
        release() {},
      };
    },
    async end() {},
  };
  return { pool, queries };
}

const config = {
  version: 1 as const,
  name: 'smoke',
  baseUrl: 'http://localhost:3000',
  specDir: 'tests/probe',
  artifactsDir: '.probe/artifacts',
  cacheDir: '.probe/cache',
  authDir: '.probe/auth',
  databaseUrlEnv: 'DATABASE_URL',
  server: { host: '127.0.0.1', port: 4399 },
  environments: {},
  ai: { provider: 'openai' as const, model: 'gpt-4o', apiKeyEnv: 'OPENAI_API_KEY', maxContextTokens: 24000 },
  packs: [],
  approval: { plan: true, diff: true },
  liveView: { mode: 'stream' as const, transport: 'websocket' as const, frameFps: 5 },
  integrations: { junit: true, html: true, githubPr: false },
  limits: {
    crawl: { maxPages: 50, maxDepth: 3, perPageTimeoutMs: 15000, totalTimeoutMs: 120000, allowLocal: true },
    index: { maxFiles: 3000, maxFileBytes: 524288, maxGraphEdges: 20000, totalTimeoutMs: 120000 },
    execution: { workers: 2, retries: 1, frameFps: 5, artifactRetentionDays: 30 },
  },
};

describe('local core server', () => {
  let close: (() => Promise<void>) | undefined;

  afterAll(async () => {
    await close?.();
  });

  it('applies migrations and serves health, projects, runs, and event stream', async () => {
    const fake = createFakePool();
    const connection = {
      pool: fake.pool as unknown as import('pg').Pool,
      db: drizzle(fake.pool as unknown as import('pg').Pool, { schema }),
      close: async () => fake.pool.end(),
    };

    const server = await createServer({
      rootDir: process.cwd(),
      config,
      connection,
      token: 'test-token',
    });
    const { url } = await server.start();
    close = () => server.close();

    expect(fake.queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS projects'))).toBe(true);
    expect(fake.queries.some((q) => q.includes('INSERT INTO schema_migrations'))).toBe(true);

    const health = await fetch(`${url}/api/health`);
    expect(health.status).toBe(200);
    expect((await health.json()).database).toBe('connected');

    const unauthorized = await server.app.inject({ method: 'GET', url: '/api/projects' });
    expect(unauthorized.statusCode).toBe(401);

    const headers = { 'x-probe-token': 'test-token' };
    const created = await server.app.inject({
      method: 'POST',
      url: '/api/projects',
      headers,
      payload: { name: 'smoke', rootDir: 'C:/tmp/smoke', baseUrl: 'http://localhost:3000' },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().project.name).toBe('smoke');

    const run = await server.app.inject({
      method: 'POST',
      url: '/api/runs',
      headers,
      payload: { projectId: projectRow.id, yes: true },
    });
    expect(run.statusCode).toBe(201);
    expect(run.json().run.status).toBe('queued');

    const controller = new AbortController();
    const events = await fetch(`${url}/api/runs/${runRow.id}/events`, { headers, signal: controller.signal });
    expect(events.status).toBe(200);
    expect(events.headers.get('content-type')).toContain('text/event-stream');
    controller.abort();
    await events.body?.cancel().catch(() => {});
  }, 20000);
});
