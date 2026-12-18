import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import {
  type CoverageResult,
  checkFeatureMap,
  featureMapPaths,
} from './feature-map';

export const APP_DIR = resolve(import.meta.dirname, '../..');
export const REPO_ROOT = resolve(APP_DIR, '../..');
export const DB_DIR = join(REPO_ROOT, 'apps/db');

export type GateName = 'lint' | 'types' | 'arch' | 'unit' | 'features' | 'db';
export type GateStatus = 'pass' | 'fail' | 'skipped';

export interface GateResult {
  name: GateName;
  label: string;
  status: GateStatus;
  durationMs: number;
  output: string;
  coverage?: CoverageResult;
}

export interface GateOptions {
  /** Do not run the database gate (fast local loop, hooks). */
  skipDb?: boolean;
  /** Fail instead of skip when local Supabase is not running (CI). */
  requireDb?: boolean;
}

interface CommandResult {
  ok: boolean;
  output: string;
}

function run(cmd: string[], cwd: string): CommandResult {
  const [bin, ...args] = cmd as [string, ...string[]];
  const res = spawnSync(bin, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    maxBuffer: 64 * 1024 * 1024,
  });
  const output = `${res.stdout ?? ''}${res.stderr ?? ''}${res.error ? String(res.error) : ''}`;
  return { ok: res.status === 0, output };
}

export const GATE_LABELS: Record<GateName, string> = {
  lint: 'Format & lint (Biome)',
  types: 'Types (tsc strict)',
  arch: 'Architecture (dependency-cruiser)',
  unit: 'Unit & property tests (Vitest)',
  features: 'Feature Map coverage',
  db: 'Database invariants & RLS (pgTAP)',
};

export const GATE_ORDER: GateName[] = [
  'lint',
  'types',
  'arch',
  'unit',
  'features',
  'db',
];

function isSupabaseRunning(): boolean {
  return run(['bun', 'supabase', 'status'], DB_DIR).ok;
}

export function runGate(name: GateName, options: GateOptions = {}): GateResult {
  const started = performance.now();
  const finish = (
    status: GateStatus,
    output: string,
    extra: Partial<GateResult> = {}
  ): GateResult => ({
    name,
    label: GATE_LABELS[name],
    status,
    durationMs: Math.round(performance.now() - started),
    output,
    ...extra,
  });

  switch (name) {
    case 'lint': {
      const r = run(['bunx', 'biome', 'check', '.'], APP_DIR);
      return finish(r.ok ? 'pass' : 'fail', r.output);
    }
    case 'types': {
      const r = run(
        ['bunx', 'tsc', '--noEmit', '-p', 'tsconfig.json'],
        APP_DIR
      );
      return finish(r.ok ? 'pass' : 'fail', r.output);
    }
    case 'arch': {
      const r = run(
        [
          'bunx',
          '--bun',
          'depcruise',
          'src',
          '--config',
          '.dependency-cruiser.cjs',
        ],
        APP_DIR
      );
      return finish(r.ok ? 'pass' : 'fail', r.output);
    }
    case 'unit': {
      const r = run(['bunx', 'vitest', 'run'], APP_DIR);
      return finish(r.ok ? 'pass' : 'fail', r.output);
    }
    case 'features': {
      const coverage = checkFeatureMap(featureMapPaths(REPO_ROOT));
      const ok = coverage.errors.length === 0;
      const output = ok
        ? `${coverage.rows.length} requirement(s) checked, no problems.`
        : coverage.errors.join('\n');
      return finish(ok ? 'pass' : 'fail', output, { coverage });
    }
    case 'db': {
      if (options.skipDb) return finish('skipped', 'Skipped (--skip-db).');
      if (!isSupabaseRunning()) {
        const msg =
          'Local Supabase is not running (start it with `bun sb:start`).';
        return finish(options.requireDb ? 'fail' : 'skipped', msg);
      }
      const r = run(['bun', 'supabase', 'test', 'db'], DB_DIR);
      return finish(r.ok ? 'pass' : 'fail', r.output);
    }
  }
}

export function tail(output: string, lines = 40): string {
  return output.trimEnd().split('\n').slice(-lines).join('\n');
}
