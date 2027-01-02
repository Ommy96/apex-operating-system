# I2 — Indicators that calculate themselves: verification

## Inventory (before changes)
Existing and reused: `indicators`, `indicator_values`, `indicator_targets`, `indicator_templates`, `indicator_versions`, `indicator_reporting_snapshots` with `guard_results_snapshot`, `approve_results_period`, `get_donor_results`, the Explore engine (`explore_run`), `ProgramLogframe`, `ResultsPeriodPanel`. No new tables.

## Evidence
- Live rollback-only test as H2HO owner: attendance-rate indicator, termly 2026-09-01 – 2026-12-20, by sex. 20/40 = 50%; after editing five attendance records, 25/40 = 62.5%. Recomputing did not duplicate rows.
- Approval produced a snapshot at 62.5% with numerator and complement ≥ 5. Recompute, manual insert and direct edit were refused on the locked period. Amendment without a reason refused; with a reason it created version 2 and kept version 1.
- A 3-person attendance group returned no value, numerator or denominator, and saved as an empty draft.
- Umazi non-admin (manager): read and approve of the H2HO indicator denied; no compute or approval authority in Umazi.
- Signed-in users cannot run the nightly routine; snapshot table is not directly readable.
- 338 app tests pass. Browser fixtures (desktop, 390px, dark): draft badge, status, `<5` cells, compute, term dates, two-breakdown limit, save; approve button absent without approval permission.

## Not done / not verified
See roadmap.md section "I2".
