import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { exportFileName, isExportKind, toCsv } from '../domain';

describe('CSV exports', () => {
  it('[R8.export.csv] files open in Excel and Sheets with Vietnamese names intact', () => {
    const csv = toCsv(
      ['Full name', 'Team'],
      [['Nguyễn Thị Ánh', 'Lotus, "Labs"']]
    );
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('Nguyễn Thị Ánh,"Lotus, ""Labs"""');
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('[R8.export.csv] a cell starting with = + - or @ cannot run as a formula; numbers stay numbers', () => {
    expect(toCsv(['a'], [['=HYPERLINK("x")']])).toContain(
      `"'=HYPERLINK(""x"")"`
    );
    expect(toCsv(['a'], [[-3.5]])).toContain('-3.5');
    expect(toCsv(['a'], [['\t=1+1']])).toContain(`'\t=1+1`);
  });

  it('[R8.export.csv] any text round-trips through quoting', () => {
    // A minimal RFC 4180 reader for one cell.
    const read = (cellText: string) =>
      cellText.startsWith('"')
        ? cellText.slice(1, -1).replace(/""/g, '"')
        : cellText;
    fc.assert(
      fc.property(fc.string(), (s) => {
        const body = toCsv(['x'], [[s]]).slice(1);
        const cellText = body.slice('x\r\n'.length, -2);
        const guarded = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s);
        expect(read(cellText)).toBe(guarded ? `'${s}` : s);
      })
    );
  });

  it('[R8.export.csv] only the six exports exist and files are named by kind and time', () => {
    expect(isExportKind('guest_list')).toBe(true);
    expect(isExportKind('catering')).toBe(false);
    expect(exportFileName('guest_list', '2027-04-17-1730')).toBe(
      'neo-league-guest-list-2027-04-17-1730.csv'
    );
  });
});
