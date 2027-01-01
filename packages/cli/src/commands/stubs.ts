import type { Command } from 'commander';

interface StubSpec {
  name: string;
  signature: string;
  description: string;
  phase: string;
}

const STUBS: StubSpec[] = [
  { name: 'scan', signature: '[url]', description: 'Crawl URL and index repo into AppMap + CodeGraph', phase: 'Phase 3 / 4' },
  { name: 'plan', signature: '[goal...]', description: 'Generate an approvable test plan', phase: 'Phase 5' },
  { name: 'gen', signature: '[goal...]', description: 'Generate Playwright .spec.ts files', phase: 'Phase 5' },
  { name: 'run', signature: '<url>', description: 'Full loop: scan → plan → generate → run → report', phase: 'Phase 5' },
  { name: 'heal', signature: '', description: 'Propose and apply minimal fixes for failing specs', phase: 'Phase 6' },
  { name: 'review', signature: '', description: 'Review generated tests and triage failures', phase: 'Phase 6' },
  { name: 'auth', signature: '[name]', description: 'Capture login storageState for auth reuse', phase: 'Phase 8' },
  { name: 'report', signature: '[id]', description: 'Open or print JUnit/HTML run reports', phase: 'Phase 2' },
  { name: 'ci', signature: '', description: 'Non-interactive CI runner (JUnit/JSON output)', phase: 'Phase 2 / 5' },
  { name: 'mcp', signature: '', description: 'Expose Probe via MCP for external coding agents', phase: 'Phase 9' },
];

export function registerStubs(program: Command): void {
  for (const stub of STUBS) {
    program
      .command(`${stub.name}${stub.signature ? ` ${stub.signature}` : ''}`)
      .description(`${stub.description} (planned: ${stub.phase})`)
      .allowUnknownOption(true)
      .action(() => {
        console.error(`probe ${stub.name}: not implemented yet — scheduled for ${stub.phase}.`);
        console.error('See docs/BUILD_PLAN.md for the current implementation status.');
        process.exitCode = 2;
      });
  }
}
