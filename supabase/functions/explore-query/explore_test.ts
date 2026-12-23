import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { protectResult } from './protect.ts';
import { ExploreRequest } from './schema.ts';

const org = 'a0000000-0000-0000-0000-000000000001';
const cell = (people: number | null, value = people) => ({ g1: 'A', g2: null, value, people, rows: people, suppressed: false });

Deno.test('a cell of 3 people is hidden and the total is withheld', () => {
  const out = protectResult({ cells: [cell(3), cell(40)], total: { value: 43, people: 43, rows: 43, suppressed: false }, minimum_cell_size: 5 });
  assertEquals(out.cells[0], { g1: 'A', g2: null, value: null, people: null, rows: null, suppressed: true });
  assertEquals(out.cells[1].value, 40);
  assertEquals(out.total, { value: null, people: null, rows: null, suppressed: true });
});
Deno.test('cells of 5 or more people, empty cells and non-person data pass through', () => {
  const out = protectResult({ cells: [cell(5), cell(0), cell(null, 2)], total: { value: 7, people: 5, rows: 7, suppressed: false } });
  assertEquals(out.cells.map(c => c.suppressed), [false, false, false]);
  assertEquals(out.total?.value, 7);
});
Deno.test('the minimum cannot be lowered below five', () => {
  const out = protectResult({ cells: [cell(4)], total: null, minimum_cell_size: 1 }, 2);
  assertEquals(out.minimum_cell_size, 5);
  assertEquals(out.cells[0].suppressed, true);
});
Deno.test('the previous period is protected the same way', () => {
  const out = protectResult({ cells: [cell(9)], total: null, previous_cells: [cell(2)], previous_total: { value: 2, people: 2, rows: 2, suppressed: false } });
  assertEquals(out.previous_cells?.[0].value, null);
  assertEquals(out.previous_total?.suppressed, true);
});
Deno.test('raw SQL and unknown keys are refused', () => {
  const base = { organization_id: org, dataset: 'beneficiaries', measure: { type: 'count' } };
  assertEquals(ExploreRequest.safeParse(base).success, true);
  assertEquals(ExploreRequest.safeParse({ ...base, sql: 'select * from beneficiaries' }).success, false);
  assertEquals(ExploreRequest.safeParse({ ...base, query: 'select 1' }).success, false);
  assertEquals(ExploreRequest.safeParse({ ...base, dataset: 'beneficiaries; drop table x' }).success, false);
  assertEquals(ExploreRequest.safeParse({ ...base, measure: { type: 'count', expr: 'count(*)' } }).success, false);
  assertEquals(ExploreRequest.safeParse({ ...base, groups: ['d:sex', 'd:county', 'd:ward'] }).success, false);
  assertEquals(ExploreRequest.safeParse({ ...base, minimum_cell_size: 3 }).success, false);
});
