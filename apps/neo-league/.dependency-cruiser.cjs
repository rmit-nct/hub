/**
 * Architecture rules for the NEO League modular monolith.
 * See apps/neo-league/AGENTS.md for the reasoning behind each rule.
 *
 * Paths are relative to apps/neo-league.
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Module dependencies must flow one way.',
      from: { path: '^src/(modules|shared)/' },
      to: { circular: true },
    },
    {
      name: 'module-public-api-only',
      severity: 'error',
      comment:
        'A module may only use another module through its index.ts (public API).',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/[^/]+/.+',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.tsx?$'],
      },
    },
    {
      name: 'app-uses-public-api-only',
      severity: 'error',
      comment: 'Routes in src/app may only import a module through index.ts.',
      from: { path: '^src/app/' },
      to: {
        path: '^src/modules/[^/]+/.+',
        pathNot: '^src/modules/[^/]+/index\\.tsx?$',
      },
    },
    {
      name: 'modules-do-not-import-app',
      severity: 'error',
      comment: 'Routing depends on modules, never the other way round.',
      from: { path: '^src/(modules|shared)/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'shared-does-not-import-modules',
      severity: 'error',
      comment: 'The shared kernel must not know about business modules.',
      from: { path: '^src/shared/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'domain-is-pure',
      severity: 'error',
      comment:
        'domain/ holds pure types and rules: no I/O, no framework, no other layers.',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: {
        path: [
          '^src/modules/[^/]+/(application|infrastructure|ui)/',
          '^src/app/',
          '^src/shared/(db|auth|ui)/',
        ],
      },
    },
    {
      name: 'domain-no-packages',
      severity: 'error',
      comment: 'domain/ may only use zod from npm, and no Node core modules.',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: {
        dependencyTypes: ['npm', 'npm-dev', 'npm-peer', 'core'],
        pathNot: 'node_modules/zod/',
      },
    },
    {
      name: 'ui-does-not-touch-infrastructure',
      severity: 'error',
      comment: 'ui/ talks to application/ (actions, queries), never to the DB.',
      from: { path: '^src/modules/[^/]+/ui/' },
      to: { path: '^src/modules/[^/]+/infrastructure/' },
    },
    {
      name: 'infrastructure-does-not-import-upper-layers',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/infrastructure/' },
      to: { path: '^src/modules/[^/]+/(application|ui)/' },
    },
    {
      name: 'application-does-not-import-ui',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: '^src/modules/[^/]+/ui/' },
    },
    {
      name: 'supabase-only-in-infrastructure',
      severity: 'error',
      comment:
        'Only infrastructure/ and src/shared/db may talk to Supabase directly.',
      from: {
        path: '^src/(modules|shared|app)/',
        pathNot: ['^src/modules/[^/]+/infrastructure/', '^src/shared/db/'],
      },
      to: {
        path: '(^@supabase/|^@ncthub/supabase|node_modules/@supabase/|packages/supabase/)',
      },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: { path: '^src/(modules|shared)/' },
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)\\.next/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.d.ts'],
    },
  },
};
