/**
 * Runs every NEO League quality gate and prints an Evidence Report.
 *
 *   bun run gates                     # all gates (db skipped if Supabase is down)
 *   bun run gates --skip-db           # fast loop
 *   bun run gates --require-db        # CI: missing database is a failure
 *   bun run gates --only lint,arch    # subset
 *   bun run gates --report out.md     # also write the report to a file
 */
import { writeFileSync } from 'node:fs';
import { renderCoverageTable } from './lib/feature-map';
import {
  GATE_ORDER,
  type GateName,
  type GateResult,
  runGate,
  tail,
} from './lib/gates';

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i === -1 ? undefined : process.argv[i + 1];
}

const only = argValue('--only')?.split(',') as GateName[] | undefined;
const reportPath = argValue('--report');
const options = {
  skipDb: process.argv.includes('--skip-db'),
  requireDb: process.argv.includes('--require-db'),
};

const ICON = { pass: '✅', fail: '❌', skipped: '⚠️ skipped' } as const;

const results: GateResult[] = [];
for (const name of GATE_ORDER) {
  if (only && !only.includes(name)) continue;
  process.stdout.write(`▶ ${name} … `);
  const result = runGate(name, options);
  results.push(result);
  console.log(
    `${ICON[result.status]} (${(result.durationMs / 1000).toFixed(1)}s)`
  );
}

const failed = results.filter((r) => r.status === 'fail');
const skipped = results.filter((r) => r.status === 'skipped');

const lines = [
  '## Gates',
  '',
  '| Gate | Result | Time |',
  '|---|---|---|',
  ...results.map(
    (r) =>
      `| ${r.label} | ${ICON[r.status]} | ${(r.durationMs / 1000).toFixed(1)}s |`
  ),
  '',
];

const coverage = results.find((r) => r.coverage)?.coverage;
if (coverage) {
  lines.push(
    '## Requirements covered',
    '',
    renderCoverageTable(coverage.rows),
    ''
  );
}

for (const r of [...failed, ...skipped]) {
  lines.push(
    `<details><summary>${ICON[r.status]} ${r.label}</summary>`,
    '',
    '```',
    tail(r.output),
    '```',
    '',
    '</details>',
    ''
  );
}

const verdict =
  failed.length > 0
    ? `**${failed.length} gate(s) failed.**`
    : skipped.length > 0
      ? `**All gates that ran passed; ${skipped.length} skipped — not a full pass.**`
      : '**All gates passed.**';
lines.push(verdict);

const report = lines.join('\n');
console.log(`\n${report}`);
if (reportPath) writeFileSync(reportPath, `${report}\n`);

process.exit(failed.length > 0 ? 1 : 0);
