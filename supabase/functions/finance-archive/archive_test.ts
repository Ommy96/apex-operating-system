import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { archiveCsv, csvCell } from "./archive.ts";

Deno.test("amounts are kept exactly and text formulas are neutralised", () => {
  assertEquals(csvCell(45000.5), '"45000.5"');
  assertEquals(csvCell(-200), '"-200"');
  assertEquals(csvCell("=SUM(A1)"), `"'=SUM(A1)"`);
  assertEquals(csvCell('He said "hi"'), '"He said ""hi"""');
  assertEquals(csvCell(null), '""');
});

Deno.test("a file whose rows do not match its count is refused", () => {
  const file = { name: "donations.csv", columns: ["id", "amount"], rows: [{ id: "a", amount: 10 }], scope_note: "" };
  assertEquals(archiveCsv({ ...file, row_count: 1 }), '\uFEFF"id","amount"\r\n"a","10"\r\n');
  assertThrows(() => archiveCsv({ ...file, row_count: 2 }));
});
