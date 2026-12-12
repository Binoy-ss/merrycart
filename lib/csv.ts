type Cell = string | number | null | undefined;

function cell(v: Cell): string {
  let s = v == null ? '' : String(v);
  // Neutralise spreadsheet formula injection (customer-supplied names, notes, ...)
  if (/^[=@]/.test(s) || /^[+\-][^0-9]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** CSV with a UTF-8 BOM so Excel opens ₹ and Malayalam text correctly. */
export function toCsv(rows: Cell[][]): string {
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

export function csvResponse(rows: Cell[][], filename: string) {
  return new Response(toCsv(rows), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}
