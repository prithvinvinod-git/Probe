import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from './index.js';

describe('migrations', () => {
  it('defines all 13 domain tables plus migration ledger', () => {
    const sql = MIGRATIONS.map((m) => m.sql).join('\n');
    const tables = [
      'projects', 'environments', 'auth_profiles', 'app_maps', 'code_graphs',
      'test_plans', 'test_specs', 'runs', 'run_steps', 'run_events',
      'artifacts', 'review_findings', 'heal_suggestions',
    ];
    for (const table of tables) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS schema_migrations');
  });
});
