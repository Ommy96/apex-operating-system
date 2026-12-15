export interface ArchiveFile { name: string; columns: string[]; rows: Record<string, unknown>[]; row_count: number; scope_note: string }
export function csvCell(value: unknown): string {
  let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  // Keep original numeric amounts, while preventing spreadsheet formula execution in text.
  if (typeof value !== 'number' && /^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function archiveCsv(file: ArchiveFile): string {
  if (file.rows.length !== file.row_count) throw new Error(`Incomplete archive file: ${file.name}`);
  return '\uFEFF' + [file.columns.map(csvCell).join(','), ...file.rows.map(row => file.columns.map(key => csvCell(row[key])).join(','))].join('\r\n') + '\r\n';
}