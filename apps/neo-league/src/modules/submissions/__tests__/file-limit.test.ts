import { beforeEach, describe, expect, it, vi } from 'vitest';

const bucket = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn() }));
// As in the database: the server's key cannot read the submission tables.
const versions = vi.hoisted(() => ({ rows: [] as object[] }));
vi.mock('@/shared/db', () => ({
  createServiceSupabase: () => ({
    storage: { from: () => ({ remove: bucket.remove }) },
  }),
  createServerSupabase: async () => ({
    storage: { from: () => ({ list: bucket.list }) },
    from: () => ({
      select: () => ({
        eq: async () => ({ data: versions.rows, error: null }),
      }),
    }),
  }),
}));

const { makeRoom } = await import('../infrastructure/repository');
const files = (n: number) => ({
  data: Array.from({ length: n }, (_, i) => ({ name: `f${i}.pdf` })),
  error: null,
});

describe('[R4.submit.file-limit] room for a new file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    versions.rows = [];
    bucket.remove.mockResolvedValue({ error: null });
  });

  it('removes nothing below 10 files', async () => {
    bucket.list.mockResolvedValue(files(9));
    await makeRoom('team', 'cp1');
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it('at 10, removes the oldest file that was never submitted', async () => {
    bucket.list.mockResolvedValue(files(10));
    versions.rows = [
      { file_path: 'team/cp1/f0.pdf', flow_path: null },
      { file_path: null, flow_path: 'team/cp1/f1.pdf' },
    ];
    await makeRoom('team', 'cp1');
    expect(bucket.remove).toHaveBeenCalledWith(['team/cp1/f2.pdf']);
  });

  it('removes nothing when the submissions cannot be read', async () => {
    bucket.list.mockResolvedValue(files(10));
    versions.rows = null as never;
    await makeRoom('team', 'cp1');
    expect(bucket.remove).not.toHaveBeenCalled();
  });
});
