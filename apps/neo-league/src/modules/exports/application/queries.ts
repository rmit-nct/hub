import {
  type ExportKind,
  exportFileName,
  isExportKind,
  toCsv,
} from '../domain';
import * as repo from '../infrastructure/repository';

export const getSnapshots = repo.snapshots;

/** R8.export.csv: the CSV file for one export, or null (not admin / unknown). */
export async function exportCsv(
  kind: string,
  stamp: string,
  snapshotId?: number
): Promise<{ name: string; body: string } | null> {
  if (!isExportKind(kind)) return null;
  const data =
    snapshotId === undefined
      ? await repo.adminExport(kind as ExportKind)
      : await repo.snapshotExport(snapshotId, kind as ExportKind);
  if (!data) return null;
  return {
    name: exportFileName(kind, stamp),
    body: toCsv(data.columns, data.rows),
  };
}
