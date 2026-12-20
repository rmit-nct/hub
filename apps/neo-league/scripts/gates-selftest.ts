/**
 * Proves the gates actually catch what they claim to catch.
 *
 * 1. Runs each gate on the clean tree: it must pass (control).
 * 2. For each case, writes a deliberate violation, runs the one gate that
 *    should catch it, and checks it fails *for the expected reason*.
 * 3. Removes every fixture file, even on error or Ctrl-C.
 *
 *   bun run gates:selftest
 *   bun run gates:selftest --require-db   # CI: database cases must run
 */
import {
  mkdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import {
  APP_DIR,
  DB_DIR,
  type GateName,
  REPO_ROOT,
  runGate,
  tail,
} from './lib/gates';

interface Case {
  violation: string;
  gate: GateName;
  /** Text that must appear in the gate output, proving the right rule fired. */
  expect: string;
  /** Paths relative to the repo root → file contents. */
  files: Record<string, string>;
}

const APP = relative(REPO_ROOT, APP_DIR);
const MOD = `${APP}/src/modules/__selftest`;
const MOD_B = `${APP}/src/modules/__selftest_b`;
const DB_TESTS = `${relative(REPO_ROOT, DB_DIR)}/supabase/tests/database`;

const harnessSql = readFileSync(
  join(REPO_ROOT, DB_TESTS, 'nl_harness.test.sql'),
  'utf8'
);
/** The real harness assertions, preceded by setup SQL that breaks one rule. */
const harnessWith = (setup: string) =>
  harnessSql.replace(/select plan\(\d+\);/, (plan) => `${setup}\n\n${plan}`);

const CASES: Case[] = [
  {
    violation: 'useEffect inside a module',
    gate: 'lint',
    expect: 'useEffect/useLayoutEffect are banned',
    files: {
      [`${MOD}/ui/widget.tsx`]:
        "import { useEffect } from 'react';\n\nexport function Widget() {\n  useEffect(() => {}, []);\n  return null;\n}\n",
    },
  },
  {
    violation: 'useEffect inside a new route group (participant)',
    gate: 'lint',
    expect: 'useEffect/useLayoutEffect are banned',
    files: {
      [`${APP}/src/app/(participant)/__selftest/page.tsx`]:
        "import { useEffect } from 'react';\n\nexport default function Page() {\n  useEffect(() => {}, []);\n  return null;\n}\n",
    },
  },
  {
    violation: 'Date.now() outside shared/clock',
    gate: 'lint',
    expect: 'lint/style/noRestrictedGlobals',
    files: {
      [`${MOD}/domain/deadline.ts`]:
        'export const now = (): number => Date.now();\n',
    },
  },
  {
    violation: 'explicit any',
    gate: 'lint',
    expect: 'lint/suspicious/noExplicitAny',
    files: {
      [`${MOD}/domain/parse.ts`]:
        'export function parse(x: any): string {\n  return String(x);\n}\n',
    },
  },
  {
    violation: 'module deep-imports another module (bypasses index.ts)',
    gate: 'arch',
    expect: 'module-public-api-only',
    files: {
      [`${MOD_B}/infrastructure/repo.ts`]: 'export const repo = 1;\n',
      [`${MOD}/application/use-case.ts`]:
        "import { repo } from '../../__selftest_b/infrastructure/repo';\n\nexport const useCase = repo;\n",
    },
  },
  {
    violation: 'route deep-imports a module via @/ alias',
    gate: 'arch',
    expect: 'app-uses-public-api-only',
    files: {
      [`${MOD}/application/query.ts`]: 'export const query = 1;\n',
      [`${APP}/src/app/admin/__selftest/page.tsx`]:
        "import { query } from '@/modules/__selftest/application/query';\n\nexport default function Page() {\n  return query;\n}\n",
    },
  },
  {
    violation: 'domain imports infrastructure',
    gate: 'arch',
    expect: 'domain-is-pure',
    files: {
      [`${MOD}/infrastructure/repo.ts`]: 'export const repo = 1;\n',
      [`${MOD}/domain/rule.ts`]:
        "import { repo } from '../infrastructure/repo';\n\nexport const rule = repo;\n",
    },
  },
  {
    violation: 'domain uses Node I/O',
    gate: 'arch',
    expect: 'domain-no-packages',
    files: {
      [`${MOD}/domain/io.ts`]:
        "import { readFileSync } from 'node:fs';\n\nexport const io = readFileSync;\n",
    },
  },
  {
    violation: 'ui talks to infrastructure directly',
    gate: 'arch',
    expect: 'ui-does-not-touch-infrastructure',
    files: {
      [`${MOD}/infrastructure/repo.ts`]: 'export const repo = 1;\n',
      [`${MOD}/ui/list.tsx`]:
        "import { repo } from '../infrastructure/repo';\n\nexport const List = () => repo;\n",
    },
  },
  {
    violation: 'Supabase used outside infrastructure',
    gate: 'arch',
    expect: 'supabase-only-in-infrastructure',
    files: {
      [`${MOD}/application/query.ts`]:
        "import { createClient } from '@supabase/supabase-js';\n\nexport const client = createClient;\n",
    },
  },
  {
    violation: 'circular dependency between modules',
    gate: 'arch',
    expect: 'no-circular',
    files: {
      [`${MOD}/index.ts`]:
        "import { b } from '../__selftest_b';\n\nexport const a = (): number => b() + 1;\n",
      [`${MOD_B}/index.ts`]:
        "import { a } from '../__selftest';\n\nexport const b = (): number => a() - 1;\n",
    },
  },
  {
    violation: 'approved requirement with no test',
    gate: 'features',
    expect: 'Approved requirement R99.selftest.untested',
    files: {
      'apps/docs/neo-league/features/__selftest.mdx':
        '## R99.selftest.untested — selftest\nstatus: approved\n',
    },
  },
  {
    violation: 'test tagged with an unknown requirement ID',
    gate: 'features',
    expect: 'unknown requirement ID [R99.selftest.ghost]',
    files: {
      [`${MOD}/ghost.test.ts`]:
        "import { it } from 'vitest';\n\nit('[R99.selftest.ghost] does nothing', () => {});\n",
    },
  },
  {
    violation: 'failing unit test',
    gate: 'unit',
    expect: '__selftest/broken.test.ts',
    files: {
      [`${MOD}/broken.test.ts`]:
        "import { expect, it } from 'vitest';\n\nit('fails on purpose', () => {\n  expect(1 + 1).toBe(3);\n});\n",
    },
  },
  {
    violation: 'type error',
    gate: 'types',
    expect: 'error TS2322',
    files: {
      [`${MOD}/domain/typed.ts`]: "export const n: number = 'not a number';\n",
    },
  },
  {
    violation: 'nl_* table without RLS',
    gate: 'db',
    expect: 'every public.nl_* table has RLS enabled',
    files: {
      [`${DB_TESTS}/__selftest_norls.test.sql`]: harnessWith(
        'create table public.nl_selftest_norls (id int);'
      ),
    },
  },
  {
    violation: 'nl_* view that bypasses RLS',
    gate: 'db',
    expect: 'every public.nl_* view uses security_invoker',
    files: {
      [`${DB_TESTS}/__selftest_view.test.sql`]: harnessWith(
        'create table public.nl_selftest_t (id int);\nalter table public.nl_selftest_t enable row level security;\ncreate view public.nl_selftest_v as select * from public.nl_selftest_t;'
      ),
    },
  },
  {
    violation: 'nl_* function callable by everyone',
    gate: 'db',
    expect: 'no public.nl_* function is executable by PUBLIC',
    files: {
      [`${DB_TESTS}/__selftest_public_fn.test.sql`]: harnessWith(
        "create function public.nl_selftest_open() returns int language sql as 'select 1';\ngrant execute on function public.nl_selftest_open() to public;"
      ),
    },
  },
  {
    violation: 'SECURITY DEFINER function without search_path',
    gate: 'db',
    expect: 'every SECURITY DEFINER public.nl_* function sets search_path',
    files: {
      [`${DB_TESTS}/__selftest_definer.test.sql`]: harnessWith(
        "create function public.nl_selftest_f() returns int language sql security definer as 'select 1';"
      ),
    },
  },
];

const requireDb = process.argv.includes('--require-db');
const written = new Set<string>();

/** Directories that only ever hold selftest fixtures. */
const FIXTURE_DIRS = [
  MOD,
  MOD_B,
  `${APP}/src/app/(participant)/__selftest`,
  `${APP}/src/app/admin/__selftest`,
];
/** Parents that may have been created for fixtures; removed only if empty. */
const PARENT_DIRS = [
  `${APP}/src/app/(participant)`,
  `${APP}/src/app/admin`,
  `${APP}/src/modules`,
];

function cleanup() {
  for (const file of written) rmSync(join(REPO_ROOT, file), { force: true });
  for (const dir of FIXTURE_DIRS) {
    rmSync(join(REPO_ROOT, dir), { recursive: true, force: true });
  }
  for (const dir of PARENT_DIRS) {
    try {
      rmdirSync(join(REPO_ROOT, dir)); // fails (safely) unless empty
    } catch {}
  }
  written.clear();
}

process.on('SIGINT', () => {
  cleanup();
  process.exit(130);
});

function writeFixtures(files: Record<string, string>) {
  for (const [file, content] of Object.entries(files)) {
    const abs = join(REPO_ROOT, file);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
    written.add(file);
  }
}

const rows: string[] = [];
let failures = 0;

try {
  // Control: every gate used below must pass on the clean tree.
  const gatesUsed = [...new Set(CASES.map((c) => c.gate))];
  for (const gate of gatesUsed) {
    const res = runGate(gate, { requireDb });
    if (res.status === 'fail') {
      console.error(
        `Control run failed for gate "${gate}":\n${tail(res.output)}`
      );
      process.exit(1);
    }
  }

  for (const c of CASES) {
    writeFixtures(c.files);
    const res = runGate(c.gate, { requireDb });
    cleanup();

    let result: string;
    if (res.status === 'skipped') {
      result = '⚠️ skipped (local Supabase not running)';
    } else if (res.status === 'fail' && res.output.includes(c.expect)) {
      result = '✅ caught';
    } else {
      failures++;
      result =
        res.status === 'pass'
          ? '❌ NOT caught (gate passed)'
          : '❌ gate failed for another reason';
      console.error(`\n--- ${c.violation} ---\n${tail(res.output, 25)}`);
    }
    rows.push(`| ${c.violation} | ${c.gate} | \`${c.expect}\` | ${result} |`);
    console.log(`${result.padEnd(14)} ${c.violation}`);
  }
} finally {
  cleanup();
}

console.log(
  [
    '',
    '## Gate self-test',
    '',
    '| Violation | Gate | Expected evidence | Result |',
    '|---|---|---|---|',
    ...rows,
    '',
    failures === 0
      ? `**All ${CASES.length} violations were caught for the expected reason.**`
      : `**${failures} violation(s) were not caught correctly.**`,
  ].join('\n')
);

process.exit(failures === 0 ? 0 : 1);
