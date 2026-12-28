import { describe, expect, it } from 'vitest';
import {
  computeCoverage,
  extractTestReferences,
  parseFeatures,
  renderCoverageTable,
} from './feature-map';

const FEATURES_MD = `# Teams

## R1.team.cap-40 — Registration closes at 40 eligible teams
status: approved

Given 40 eligible teams exist
When a 41st team becomes eligible
Then the team is rejected

## R1.team.max-4
status: draft

### Notes
status: approved
`;

describe('parseFeatures', () => {
  it('reads IDs, titles and status per section', () => {
    expect(parseFeatures(FEATURES_MD, 'teams.md')).toEqual([
      {
        id: 'R1.team.cap-40',
        title: 'Registration closes at 40 eligible teams',
        status: 'approved',
        file: 'teams.md',
      },
      { id: 'R1.team.max-4', title: '', status: 'draft', file: 'teams.md' },
    ]);
  });

  it('defaults to draft when no status line is present', () => {
    expect(parseFeatures('## R2.match.fill-open', 'm.md')[0]?.status).toBe(
      'draft'
    );
  });
});

describe('extractTestReferences', () => {
  it('finds each tagged ID once per file', () => {
    const source = `
      it('[R1.team.cap-40] rejects the 41st team', () => {});
      it('[R1.team.cap-40] [R1.team.max-4] still rejects', () => {});
      select ok(true, '[R6.speed.top-5] awards 5..1');
      // not a tag: R1.team.cap-40
    `;
    expect(extractTestReferences(source, 't.test.ts')).toEqual([
      { id: 'R1.team.cap-40', file: 't.test.ts' },
      { id: 'R1.team.max-4', file: 't.test.ts' },
      { id: 'R6.speed.top-5', file: 't.test.ts' },
    ]);
  });
});

describe('computeCoverage', () => {
  const features = parseFeatures(FEATURES_MD, 'teams.md');

  it('fails an approved requirement without tests', () => {
    const { errors } = computeCoverage(features, []);
    expect(errors).toEqual([
      'Approved requirement R1.team.cap-40 (teams.md) has no test tagged [R1.team.cap-40]',
    ]);
  });

  it('does not fail a draft requirement without tests', () => {
    const { errors } = computeCoverage(features, [
      { id: 'R1.team.cap-40', file: 'a.test.ts' },
    ]);
    expect(errors).toEqual([]);
  });

  it('fails a test that references an unknown ID', () => {
    const { errors } = computeCoverage(features, [
      { id: 'R1.team.cap-40', file: 'a.test.ts' },
      { id: 'R1.team.cap-41', file: 'b.test.ts' },
    ]);
    expect(errors).toEqual([
      'b.test.ts references unknown requirement ID [R1.team.cap-41]',
    ]);
  });

  it('fails duplicate IDs across files', () => {
    const dup = parseFeatures('## R1.team.max-4\nstatus: draft', 'other.md');
    const { errors } = computeCoverage(
      [...features, ...dup],
      [{ id: 'R1.team.cap-40', file: 'a.test.ts' }]
    );
    expect(errors).toEqual([
      'Duplicate requirement ID R1.team.max-4 in teams.md and other.md',
    ]);
  });

  it('lists test files per requirement', () => {
    const { rows } = computeCoverage(features, [
      { id: 'R1.team.cap-40', file: 'b.test.ts' },
      { id: 'R1.team.cap-40', file: 'a.test.sql' },
    ]);
    expect(rows[0]?.testFiles).toEqual(['a.test.sql', 'b.test.ts']);
  });
});

describe('renderCoverageTable', () => {
  it('marks covered, missing and draft rows', () => {
    const features = parseFeatures(FEATURES_MD, 'teams.md');
    const table = renderCoverageTable(computeCoverage(features, []).rows);
    expect(table).toContain('| `R1.team.cap-40` |');
    expect(table).toContain('❌ missing test');
    expect(table).toContain('⏳ draft');
  });
});
