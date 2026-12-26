/** Hackathon Day checkpoints (D14); times and rubric are rows, not code. */
export type CheckpointKey = 'cp1' | 'cp2' | 'cp3';

export const CHECKPOINT_KEYS: readonly CheckpointKey[] = ['cp1', 'cp2', 'cp3'];

export const CHECKPOINT_LABELS: Record<CheckpointKey, string> = {
  cp1: 'CP1',
  cp2: 'CP2',
  cp3: 'CP3',
};

export function isCheckpointKey(value: unknown): value is CheckpointKey {
  return value === 'cp1' || value === 'cp2' || value === 'cp3';
}

/**
 * A value from <input type="datetime-local"> read as Vietnam time
 * ("2027-04-17T12:30" → "2027-04-17T12:30:00+07:00"), or null.
 */
export function vnLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    local.trim()
  );
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31)
    return null;
  if (Number(h) > 23 || Number(mi) > 59 || Number(s ?? 0) > 59) return null;
  return `${y}-${mo}-${d}T${h}:${mi}:${s ?? '00'}+07:00`;
}

/** "1:05:09" or "12:04"; never negative. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export type CheckpointState = 'upcoming' | 'open' | 'closed';

/** Half-open window [opens, closes): the closing second is already closed. */
export function checkpointState(
  opensAtMs: number,
  closesAtMs: number,
  atMs: number
): CheckpointState {
  if (atMs < opensAtMs) return 'upcoming';
  return atMs < closesAtMs ? 'open' : 'closed';
}

export interface EventStatus {
  server_now: string;
  day_active: boolean;
  open: { key: CheckpointKey; title: string; closes_at: string } | null;
  next: { key: CheckpointKey; title: string; opens_at: string } | null;
}

export interface RubricRow {
  label: string;
  points: string;
}

export type RubricParse =
  | { ok: true; criteria: { label: string; max_points: number }[] }
  | { ok: false; message: string };

/**
 * R5.control.rubric-config: the admin form's rows (blank rows ignored) as
 * criteria whose maxima add up to the checkpoint's maximum score.
 */
export function parseRubric(rows: RubricRow[], maxScore: number): RubricParse {
  const criteria: { label: string; max_points: number }[] = [];
  for (const row of rows) {
    const label = row.label.trim().replace(/\s+/g, ' ');
    const points = row.points.trim();
    if (!label && !points) continue;
    if (label.length < 2 || label.length > 60) {
      return {
        ok: false,
        message: 'Each sub-criterion needs a name of 2–60 characters.',
      };
    }
    if (
      !/^\d{1,2}$/.test(points) ||
      Number(points) < 1 ||
      Number(points) > 50
    ) {
      return {
        ok: false,
        message: `Give "${label}" a maximum of 1–50 points.`,
      };
    }
    criteria.push({ label, max_points: Number(points) });
  }
  if (criteria.length === 0) {
    return { ok: false, message: 'Add at least one sub-criterion.' };
  }
  const total = criteria.reduce((sum, c) => sum + c.max_points, 0);
  if (total !== maxScore) {
    return {
      ok: false,
      message: `The sub-criteria add up to ${total}; they must add up to ${maxScore}.`,
    };
  }
  return { ok: true, criteria };
}
