import { describe, expect, it } from 'vitest';
import { NL_ERROR_MESSAGES, toNlError } from '.';

describe('toNlError', () => {
  it('maps a database code and field to a user message', () => {
    expect(
      toNlError({ message: 'NL_INVALID_FIELD', details: 'student_id' })
    ).toEqual({
      code: 'NL_INVALID_FIELD',
      field: 'student_id',
      message: NL_ERROR_MESSAGES.NL_INVALID_FIELD,
    });
  });

  it('[R8.control.final-lock] says which checkpoints still have unscored submissions', () => {
    const e = toNlError({
      message: 'NL_LOCK_UNSCORED',
      details: 'CP1: 2, CP3: 1',
    });
    expect(e.message).toContain('CP1: 2, CP3: 1');
    expect(e.message).not.toContain('{detail}');
  });

  it('never leaks an unknown database message', () => {
    const e = toNlError({
      message: 'duplicate key value violates unique constraint "x"',
    });
    expect(e.code).toBe('NL_UNKNOWN');
    expect(e.message).not.toContain('duplicate key');
  });
});

describe('error catalogue', () => {
  it('has a user message for every NL_* code the database raises', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const dir = join(__dirname, '../../../supabase/migrations');
    const raised = new Set<string>();
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql'))) {
      for (const m of readFileSync(join(dir, f), 'utf8').matchAll(
        /nl_raise\('(NL_[A-Z_]+)'/g
      )) {
        raised.add(m[1] as string);
      }
    }
    expect(raised.size).toBeGreaterThan(20);
    expect([...raised].filter((c) => !(c in NL_ERROR_MESSAGES))).toEqual([]);
  });
});
