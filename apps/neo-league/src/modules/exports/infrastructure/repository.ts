import { createServerSupabase } from '@/shared/db';
import type { ExportKind } from '../domain';

export interface ExportData {
  columns: string[];
  rows: unknown[][];
}

export async function adminExport(
  kind: ExportKind
): Promise<ExportData | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_admin_export', {
    p_kind: kind,
  });
  if (error || !data) return null;
  return data as unknown as ExportData;
}

export async function snapshots() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_snapshots');
  return data ?? [];
}

export async function snapshotExport(
  id: number,
  kind: ExportKind
): Promise<ExportData | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_admin_snapshot_export', {
    p_id: id,
    p_kind: kind,
  });
  if (error || !data) return null;
  return data as unknown as ExportData;
}
