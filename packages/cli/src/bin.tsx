#!/usr/bin/env node
import { Command } from 'commander';
import { render } from 'ink';
import { runInit } from './commands/init.js';
import { runDoctor } from './commands/doctor.js';
import { runDashboard } from './commands/dashboard.js';
import { registerStubs } from './commands/stubs.js';
import { ShellView } from './tui/ShellView.js';

const program = new Command();

program
  .name('probe')
  .description('Local-first, script-owning AI Playwright workbench')
  .version('0.0.1')
  .option('-q, --quiet', 'reduce output');

program
  .command('init')
  .description('Create probe.config.ts, .probe workspace, and Postgres compose file')
  .option('-y, --yes', 'accept defaults without prompts')
  .option('-f, --force', 'overwrite existing configuration')
  .option('-n, --name <name>', 'project name')
  .option('-u, --url <url>', 'target webapp base URL')
  .option('-d, --dir <dir>', 'project directory (default: current directory)')
  .action(async (opts) => {
    await runInit(opts);
  });

program
  .command('doctor')
  .description('Check platform, Docker, Postgres, Playwright browsers, and AI credentials')
  .option('--json', 'output JSON report (for CI)')
  .option('--skip-db', 'skip database connection and migrations')
  .option('--no-tui', 'plain text output')
  .action(async (opts) => {
    process.exitCode = await runDoctor({ json: opts.json, skipDatabase: opts.skipDb, tui: opts.tui });
  });

program
  .command('dashboard')
  .description('Start the local core server for the PWA dashboard')
  .option('--json', 'print server URL and token as JSON')
  .option('--no-open', 'do not open a browser')
  .option('--open', 'open the dashboard in the default browser')
  .action(async (opts) => {
    await runDashboard(opts);
  });

registerStubs(program);

program.action(async () => {
  if (!process.stdin.isTTY) {
    program.outputHelp();
    return;
  }
  await new Promise<void>((resolve) => {
    const instance = render(
      <ShellView
        onQuit={() => {
          instance.unmount();
          resolve();
        }}
      />,
    );
  });
});

program.parseAsync(process.argv).catch((error: unknown) => {
  const msg = error instanceof Error ? error.message || error.stack || String(error) : String(error);
  console.error(`probe: ${msg}`);
  process.exitCode = 1;
});
