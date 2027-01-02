import { randomBytes } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import { createLogger, type ProbeConfig } from '@probe/shared';
import {
  checkDatabase,
  createDb,
  ProjectRepository,
  RunRepository,
  runMigrations,
  type DbConnection,
} from '@probe/db';
import {
  CreateProjectRequestSchema,
  RunRequestSchema,
  type HealthResponse,
} from '@probe/contract';
import { ProbeEventSchema } from '@probe/shared';
import { loadProbeConfig } from './config.js';
import { runDoctorChecks } from './doctor.js';
import { Orchestrator } from './orchestrator.js';

const log = createLogger('core');

export interface ServerContext {
  rootDir: string;
  config?: ProbeConfig;
  connection?: DbConnection;
  token?: string;
}

export interface ProbeServer {
  app: FastifyInstance;
  orchestrator: Orchestrator;
  connection: DbConnection;
  token: string;
  start(): Promise<{ url: string; token: string }>;
  close(): Promise<void>;
}

export async function createServer(ctx: ServerContext): Promise<ProbeServer> {
  let config = ctx.config;
  if (!config) {
    const loaded = await loadProbeConfig(ctx.rootDir);
    config = loaded.config;
  }
  const connection = ctx.connection ?? createDb(process.env.DATABASE_URL);
  try {
    await runMigrations(connection);
  } catch (error) {
    await connection.close();
    const detail = error instanceof Error ? error.message || String(error) : String(error);
    throw new Error(`Postgres unavailable or migrations failed. Run "docker compose up -d". Details: ${detail}`, {
      cause: error,
    });
  }

  const projects = new ProjectRepository(connection.db);
  const runs = new RunRepository(connection.db);
  const orchestrator = new Orchestrator(runs, config.limits.execution.workers);
  const token = ctx.token ?? process.env.PROBE_LOCAL_TOKEN ?? randomBytes(24).toString('hex');

  const app = Fastify({ logger: false, bodyLimit: 1024 * 1024 });
  await app.register(websocket);

  // Local dashboard may run on a different loopback port.
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('Access-Control-Allow-Origin', request.headers.origin ?? '*');
    reply.header('Access-Control-Allow-Headers', 'content-type, x-probe-token, authorization');
    reply.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    return payload;
  });

  app.addHook('preHandler', async (request, reply) => {
    if (request.url === '/api/health' || request.method === 'OPTIONS') return;
    const headerToken = request.headers['x-probe-token'];
    const auth = request.headers.authorization;
    const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : undefined;
    if (headerToken !== token && bearer !== token) {
      await reply.code(401).send({ error: 'Unauthorized: missing or invalid probe local token' });
    }
  });

  app.get('/api/health', async (): Promise<HealthResponse> => ({
    ok: true,
    version: '0.0.1',
    pid: process.pid,
    platform: process.platform,
    arch: process.arch,
    database: (await checkDatabase(connection)) ? 'connected' : 'unavailable',
  }));

  app.get('/api/doctor', async () => runDoctorChecks({ config, rootDir: ctx.rootDir }));

  app.get('/api/projects', async () => ({ projects: await projects.list() }));

  app.post('/api/projects', async (request, reply) => {
    const parsed = CreateProjectRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const existing = await projects.findByRootDir(parsed.data.rootDir);
    if (existing) return { project: existing };
    const created = await projects.create(parsed.data);
    return reply.code(201).send({ project: created });
  });

  app.get<{ Params: { id: string } }>('/api/projects/:id', async (request, reply) => {
    const project = await projects.findById(request.params.id);
    if (!project) return reply.code(404).send({ error: 'Project not found' });
    return { project };
  });

  app.get('/api/runs', async () => ({ runs: await runs.listRecent() }));

  app.post('/api/runs', async (request, reply) => {
    const parsed = RunRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const project = await projects.findById(parsed.data.projectId);
    if (!project) return reply.code(404).send({ error: 'Project not found' });
    const run = await orchestrator.createRun(project.id, 'api', {
      goal: parsed.data.goal,
      url: parsed.data.url,
      spec: parsed.data.spec,
      yes: parsed.data.yes,
      dryRun: parsed.data.dryRun,
      headed: parsed.data.headed,
      format: parsed.data.format,
    });
    return reply.code(201).send({ run });
  });

  app.get<{ Params: { id: string } }>('/api/runs/:id', async (request, reply) => {
    const run = await runs.findById(request.params.id);
    if (!run) return reply.code(404).send({ error: 'Run not found' });
    return { run, events: await runs.listEvents(run.id) };
  });

  app.get<{ Params: { id: string } }>('/api/runs/:id/events', async (request, reply) => {
    const run = await runs.findById(request.params.id);
    if (!run) return reply.code(404).send({ error: 'Run not found' });

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    const send = (data: unknown) => reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    const unsubscribe = orchestrator.events.subscribe(run.id, (event, seq) => send({ seq, event }));
    orchestrator.events.replay(run.id, (event, seq) => send({ seq, event }));
    const heartbeat = setInterval(() => reply.raw.write(': ping\n\n'), 15000);
    request.raw.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
    await new Promise<void>((resolve) => request.raw.on('close', resolve));
  });

  app.get<{ Params: { id: string } }>('/api/runs/:id/stream', { websocket: true }, (socket, request) => {
    const runId = request.params.id;
    const send = (event: unknown) => {
      if (socket.readyState === 1) socket.send(JSON.stringify({ runId, event }));
    };
    // Same event stream as SSE so TUI and PWA stay in sync.
    const unsubscribe = orchestrator.events.subscribe(runId, (event) => send(event));
    orchestrator.events.replay(runId, (event) => send(event));
    socket.on('close', () => unsubscribe());
  });

  // Event ingestion (used by Playwright reporter subprocess).
  app.post<{ Params: { id: string } }>('/api/runs/:id/events', async (request, reply) => {
    const parsed = ProbeEventSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    if (parsed.data.runId !== request.params.id) {
      return reply.code(400).send({ error: 'runId mismatch' });
    }
    orchestrator.emit(parsed.data);
    return { ok: true };
  });

  // Cancellation (Phase 2): mark cancelled; runner process handles SIGTERM via CLI.
  app.post<{ Params: { id: string } }>('/api/runs/:id/cancel', async (request, reply) => {
    const run = await runs.findById(request.params.id);
    if (!run) return reply.code(404).send({ error: 'Run not found' });
    await orchestrator.finish(run.id, 'cancelled', { cancelledAt: new Date().toISOString() });
    return { ok: true };
  });

  return {
    app,
    orchestrator,
    connection,
    token,
    async start() {
      await app.listen({ host: config.server.host, port: config.server.port });
      const url = `http://${config.server.host}:${config.server.port}`;
      log.info('local server started', { url });
      return { url, token };
    },
    async close() {
      orchestrator.shutdown();
      await app.close();
      await connection.close();
    },
  };
}
