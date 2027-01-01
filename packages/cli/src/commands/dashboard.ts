import { createServer } from '@probe/core';

export interface DashboardOptions {
  json?: boolean;
  noOpen?: boolean;
  open?: boolean;
}

export async function runDashboard(options: DashboardOptions = {}): Promise<void> {
  const server = await createServer({ rootDir: process.cwd() });
  const { url, token } = await server.start();

  if (options.json) {
    console.log(JSON.stringify({ url, token }, null, 2));
  } else {
    console.log(`Probe dashboard: ${url}`);
    console.log(`Local token:     ${token}`);
    console.log('Press Ctrl+C to stop.');
  }

  let closing = false;
  let resolveDone = () => {};
  const done = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    await server.close();
    resolveDone();
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
  await done;
}
