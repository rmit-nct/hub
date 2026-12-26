import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Feature Map: requirement IDs + acceptance criteria live in
 * apps/docs/neo-league/features/*.mdx (published in the NCT docs site).
 * Tests reference an ID with a tag like
 * `[R1.team.cap-40]` in the test name (Vitest) or description (pgTAP).
 */

export type FeatureStatus = 'draft' | 'approved';

export interface Feature {
  id: string;
  title: string;
  status: FeatureStatus;
  file: string;
}

export interface TestReference {
  id: string;
  file: string;
}

export interface CoverageRow {
  feature: Feature;
  testFiles: string[];
}

export interface CoverageResult {
  rows: CoverageRow[];
  errors: string[];
}

const ID_PATTERN = 'R\\d+(?:\\.[a-z0-9-]+)+';
const HEADING_RE = new RegExp(
  `^##\\s+(${ID_PATTERN})(?:\\s+[—-]\\s+(.+))?\\s*$`
);
const STATUS_RE = /^status:\s*(draft|approved)\s*$/i;
const TAG_RE = new RegExp(`\\[(${ID_PATTERN})\\]`, 'g');

export function parseFeatures(markdown: string, file: string): Feature[] {
  const features: Feature[] = [];
  let current: Feature | undefined;

  for (const line of markdown.split(/\r?\n/)) {
    const heading = HEADING_RE.exec(line);
    if (heading) {
      current = {
        id: heading[1] as string,
        title: heading[2]?.trim() ?? '',
        status: 'draft',
        file,
      };
      features.push(current);
      continue;
    }
    if (line.startsWith('#')) {
      current = undefined;
      continue;
    }
    const status = STATUS_RE.exec(line.trim());
    if (current && status) {
      current.status = (status[1] as string).toLowerCase() as FeatureStatus;
    }
  }

  return features;
}

export function extractTestReferences(
  source: string,
  file: string
): TestReference[] {
  const ids = new Set<string>();
  for (const match of source.matchAll(TAG_RE)) ids.add(match[1] as string);
  return [...ids].map((id) => ({ id, file }));
}

export function computeCoverage(
  features: Feature[],
  references: TestReference[]
): CoverageResult {
  const errors: string[] = [];
  const byId = new Map<string, Feature>();

  for (const feature of features) {
    const existing = byId.get(feature.id);
    if (existing) {
      errors.push(
        `Duplicate requirement ID ${feature.id} in ${existing.file} and ${feature.file}`
      );
      continue;
    }
    byId.set(feature.id, feature);
  }

  const filesById = new Map<string, Set<string>>();
  for (const ref of references) {
    if (!byId.has(ref.id)) {
      errors.push(`${ref.file} references unknown requirement ID [${ref.id}]`);
      continue;
    }
    const files = filesById.get(ref.id) ?? new Set<string>();
    files.add(ref.file);
    filesById.set(ref.id, files);
  }

  const rows = [...byId.values()].map((feature) => ({
    feature,
    testFiles: [...(filesById.get(feature.id) ?? [])].sort(),
  }));

  for (const row of rows) {
    if (row.feature.status === 'approved' && row.testFiles.length === 0) {
      errors.push(
        `Approved requirement ${row.feature.id} (${row.feature.file}) has no test tagged [${row.feature.id}]`
      );
    }
  }

  return { rows, errors };
}

export function renderCoverageTable(rows: CoverageRow[]): string {
  if (rows.length === 0) return '_No requirements in the Feature Map yet._';
  const lines = [
    '| ID | Requirement | Status | Tests | Result |',
    '|---|---|---|---|---|',
  ];
  for (const { feature, testFiles } of rows) {
    const covered = testFiles.length > 0;
    const result = covered
      ? '✅'
      : feature.status === 'approved'
        ? '❌ missing test'
        : '⏳ draft';
    lines.push(
      `| \`${feature.id}\` | ${feature.title || '—'} | ${feature.status} | ${testFiles.length} | ${result} |`
    );
  }
  return lines.join('\n');
}

const TEST_FILE_RE = /\.(test|spec)\.(ts|tsx)$|\.test\.sql$/;

function listFiles(dir: string): string[] {
  try {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name));
  } catch {
    return [];
  }
}

export interface FeatureMapPaths {
  repoRoot: string;
  featuresDir: string;
  testRoots: string[];
}

export function featureMapPaths(repoRoot: string): FeatureMapPaths {
  return {
    repoRoot,
    featuresDir: join(repoRoot, 'apps/docs/neo-league/features'),
    testRoots: [
      join(repoRoot, 'apps/neo-league/src'),
      join(repoRoot, 'apps/neo-league/tests'),
      join(repoRoot, 'apps/neo-league/supabase/tests'),
    ],
  };
}

export function checkFeatureMap(paths: FeatureMapPaths): CoverageResult {
  const rel = (file: string) => relative(paths.repoRoot, file);

  const features = listFiles(paths.featuresDir)
    .filter((file) => /\.mdx?$/.test(file) && !/(^|\/)index\.mdx?$/.test(file))
    .flatMap((file) => parseFeatures(readFileSync(file, 'utf8'), rel(file)));

  const references = paths.testRoots
    .flatMap(listFiles)
    .filter((file) => TEST_FILE_RE.test(file) && !file.includes('node_modules'))
    .flatMap((file) =>
      extractTestReferences(readFileSync(file, 'utf8'), rel(file))
    );

  return computeCoverage(features, references);
}
