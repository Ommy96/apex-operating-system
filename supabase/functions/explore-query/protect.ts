import { cellIsUnsafe, validatedCellSize } from '../_shared/analyticsPrivacy.ts';

export interface Cell { g1: string | null; g2: string | null; value: number | null; people: number | null; rows: number | null; suppressed: boolean }
export interface Total { value: number | null; people: number | null; rows: number | null; suppressed: boolean }
export interface RawResult { cells?: Cell[] | null; total?: Total | null; previous_cells?: Cell[] | null; previous_total?: Total | null; minimum_cell_size?: number; [k: string]: unknown }

const HIDDEN = { value: null, people: null, rows: null, suppressed: true } as const;

/** A cell that stands for 1 to (minimum - 1) distinct people never leaves the server. */
export function protectCells(cells: Cell[] | null | undefined, minimum: number): Cell[] {
  return (cells ?? []).map(c => c.suppressed || (c.people != null && cellIsUnsafe(c.people, null, minimum)) ? { ...c, ...HIDDEN } : c);
}

/** The total is withheld whenever a cell is hidden, so the hidden cell cannot be worked out by subtraction. */
export function protectTotal(total: Total | null | undefined, cells: Cell[], minimum: number): Total | null {
  if (!total) return null;
  const hide = total.suppressed || cells.some(c => c.suppressed) || (total.people != null && cellIsUnsafe(total.people, null, minimum));
  return hide ? { ...HIDDEN } : total;
}

export function protectResult(raw: RawResult, requestedMinimum?: number): RawResult & { cells: Cell[]; total: Total | null; previous_cells: Cell[] | null; previous_total: Total | null; minimum_cell_size: number } {
  const minimum = Math.max(validatedCellSize(requestedMinimum), validatedCellSize(raw.minimum_cell_size));
  const cells = protectCells(raw.cells, minimum);
  const previous = raw.previous_cells ? protectCells(raw.previous_cells, minimum) : null;
  return { ...raw, minimum_cell_size: minimum, cells, total: protectTotal(raw.total, cells, minimum),
    previous_cells: previous, previous_total: previous ? protectTotal(raw.previous_total, previous, minimum) : null };
}
