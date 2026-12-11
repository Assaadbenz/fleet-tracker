/**
 * RFC 4180 CSV. Starts with a UTF-8 BOM so Excel shows accents correctly.
 * Cells that start with = + - @ are prefixed with ' to block formula injection.
 */
export function toCsv(rows: (string | number)[][]): string {
  const escape = (value: string | number) => {
    let s = String(value);
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(escape).join(',')).join('\r\n');
}
