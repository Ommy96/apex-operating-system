# ApexOS Post-Implementation Audit (audit-only, no fixes)

## S1 v2 — authorization containment (current request)
- [x] Inventory vulnerable RPCs, signup callers, role policies and storage state; confirmation is enabled.
- [x] Replace registration/invitation signatures and revoke anonymous/internal helper access.
- [x] Finish authenticated signup completion, URL conflict recovery and safe invitation preview.
- [x] Harden RBAC writes, last-admin protection, profile promotion, merge and allocation chain; verify preserved functions.
- [~] Run tests (212 pass); live signed-in flows blocked — a numbered evidence report including all blocked real-user flows.

## Remove duplicate sector fields (current request)
- [x] Check stored sector data: query returned no rows; no education migration or undated history decisions needed.
- [x] Remove five duplicate names from existing configs without changing other custom fields.
- [x] Remove education seed duplicates, keep indicators, add settings duplicate warning, and include core education columns in exports.
- [x] Verify cleanup in H2HO and preservation of all five Umazi fields; zero retained attendance/term/sponsorship rows; duplicate guard and genuine-field/export checks pass.
- [ ] Verify a–d authenticated edit/save, registration/enrollment, genuine custom-step rendering and download as H2HO/Umazi non-admin — external unmanaged auth cannot mint sessions. Existing Category step means student counts are 8 editing / 9 registering, not the brief’s 7 / 8; no unrelated step removed.

## Staff assignment fix (current request only)
- [x] Diagnose exact live project-team read, FK/profile policies and missing offboarding column.
- [x] Repair project list with checked reads, staff names, skeleton/empty/error/retry states and returned-ID checks on writes.
- [x] Mount existing programme Team tab under staff/role management permission; end-date removals.
- [x] Add missing project-team update timestamp; end-date access immediately and prevent field project assignments granting sibling programmes.
- [x] Run focused tests: 11 passed, including forced project/programme failures and successful retries; full suite 179 passed and preview build OK.
- [ ] Verification a–f: assignment/readback, exact assigned-project RPC output, single-field-role beneficiary scope, removal reload and Umazi isolation — external authenticated session unavailable; database read tool cannot execute the assigned-project RPC.
- [ ] Verification g: live signed-in forced failure remains unavailable; both list error/retry paths pass isolated tests.

## Adoption prompts (run in uploaded order)
- [x] A: Global header sync indicator — shared app-level sync owner, upload lock, scoped queue, quiet synced state, mobile icon/count and link to sync tab.
- [x] A: Compliance tray alerts and red-only dashboard banner, shared expiry rules and settings cache.
- [ ] A: Signed-in checks including Umazi/non-admin and 390px header — external authentication unavailable.
- [~] S1 v2: uploaded; containment work tracked above.
- [x] B: Obligation model, scoped derived periods, HR matrix/filters, team bulk creation, selected-period programme rollups and idempotent audited reminders.
- [ ] B: Verification a–f (submission flip, overdue boundary, programme lead, own-only/API and Umazi isolation, twice-send-once) — external authenticated testing unavailable; no existing submissions or obligations to exercise.
- [x] B: Zero-obligation denominator verified in a focused test; full suite 161 passed. Signed-out reminder call denied without sending.
- [ ] B: Signed-in HR matrix/bulk-create and zero-obligation screen — external authentication unavailable.
- [x] C: Server-scoped aggregate vulnerability map, suppression, ranked cold zones and audited organisation visit-gap setting; existing map reused, edge deployed.
- [x] C: Seven focused privacy/threshold tests and full suite (168 passed); colour luminance differs in both themes. Anonymous RPC access revoked.
- [ ] C: Complete administrative centroid coverage — current allowlist covers 11 named sub-counties; unmapped areas are listed without fabricated pins, villages await verified public centres.
- [ ] C: Live verification a–f, saved threshold readback, responsive map framing and theme contrast — external authentication unavailable; /map redirects to /auth and database test role cannot execute authenticated RPCs.

- [x] Correct repeated role choices: organisation-scoped catalogue, identical-grant deduplication, distinct-grant labels; preserve stored roles/access.
- [x] Assignment dropdown: one choice per standard role, choosing the fewest-grant version without altering existing assignments.
- [ ] Verify corrected role choices signed in as Umazi and non-admin (external authentication unavailable).

- [x] Part 1: Feature-by-feature implementation verification (9 areas)
- [x] Part 2: Database & architecture audit (tables, FK, RLS, storage, functions, jobs, isolation)
- [x] Part 3: Security & permissions testing (per role; blocked items marked BLOCKED)
- [x] Part 4: Functional workflow testing (blocked where auth unavailable)
- [x] Part 5: UI/UX audit
- [x] Part 6: Feature scorecard
- [x] Part 7: Prioritized defect register
- [x] Part 8: UI/UX screenshot inventory
- [x] Part 9: Final audit report + top-10 actions → /mnt/documents/ApexOS_PostImplementation_Audit_2026-11-09.md
- [x] Run existing test suite as evidence (132/132 pass)
- [x] Check browser auth availability (external Supabase → signed-in tests BLOCKED)

- Platform-wide UI/UX transformation (uploaded brief), in phases:
  - [x] Phase 1: management menu regrouped into brief's module map (permission-gated)
  - [~] Phase 2: Overview — operations pulse + demographics added; full layout rework pending
  - [x] Phase 3: Tasks — list/board/calendar, search, assignee filter, sort (cases timeline pending)
  - [ ] Phase 4: Data Quality + Impact dashboards
  - [ ] Phase 5: Roles & Access (categorised permissions)
  - [ ] Phase 6: Funding & Sponsorship (committed/received/disbursed)
  - [ ] Phase 7: Registration wizard + beneficiary profile
  - [ ] Phase 8: Analytics, Communications, staff/donor workspace menus

## Donor portal defects — current request
- [x] Diagnose relationship/name counts, photo paths, imported dates and funding rows.
- [x] Replace donor name authorization with account membership/relationships; preserve/backfill links and receipt identity.
- [x] Add consent-bound private photo policies for portraits and stories.
- [x] Deduplicate cards, suppress imported anniversaries and reconcile captured-rate money totals.
- [x] Run regression tests (222 pass).
- [ ] Signed-in NSP-AID/Umazi/cross-organisation photo checks — this backend cannot provide verification sessions; Umazi has no donor account.
- [ ] Replace Google Drive webpage photo links with private stored photos — needs the original image files.

## Donor teams — current request
- [x] Extend membership roles/status, donor types and server-side role/MFA access.
- [x] Add email-bound expiring invitations and owner/admin Team management.
- [x] Add account audit trail and download/sign-in recording.
- [x] Test role matrix and last-owner rules (9 tests).
- [ ] Signed-in checks a–g (invite email, wrong email/reuse/expiry, viewer, removal, downloads, isolation) — no verification sessions on this backend.

## Donor Overview upgrade — December 2026
- [x] Consolidate navigation, retain old tab URLs, move account actions into the menu.
- [x] Personal donor hero, period control, consent-signed photos, honest ordered programme cards.
- [x] Session-idempotent last visit and new update/story/request chips.
- [x] Shared period money summary, coming up, requests, organisation contact settings.
- [ ] Published-report change count — existing report packs have no publication timestamp.
- [ ] Full signed-in acceptance checks a–g, Umazi and non-admin — external Supabase cannot mint verification sessions.
- [x] Run 266 regression tests plus count-up test, verify fixture desktop/mobile journeys and commit current work.
- [ ] Visit-report photos and completed-request document links — approved request projection contains response text, not file references.
- [ ] All-time/current child-count distinction — Overview labels current sponsorships; historical exited sponsorship reach is not reconstructed.

## Design system elevation v2
- [~] Shared hierarchy shell/folds/helper implemented; full page adoption and success integrations remain incomplete.
- [x] Overlay-only glass, layer tokens, solid phone/transparency fallback and reduced-motion checks.
- [~] Persisted grouped navigation, rail flyouts and donor icons done; inline nesting/Help/global icon audit incomplete.
- [x] Priority reference folds, browser fixture interactions, 274 tests and successful preview build.
- [ ] Live Umazi/non-admin/donation checks blocked by external authentication; Android/PDF/print and complete AA checks not run.

## Admin dashboard redesign
- [x] Unify active-status beneficiary facts, demographics/counties and received funding; old count/false-activity causes verified, historical zero not reproducible.
- [x] Replace duplicate/empty panels with Needs you, at most four health tiles, programme table, demographics, folded upcoming/activity and setup checklist.
- [x] 288 tests pass; desktop/mobile/dark shared-section fixtures pass; acceptance a–i recorded in dashboard verification report.
- [ ] Real H2HO/Umazi/non-admin checks and live publishing — external backend cannot mint a verification session; no publish requested.

## Login redirect, deploy recovery, logo and polish fixes
- [x] Resolve organisation data for the authenticated user, preserve membership fallback, and add safe error/retry routing; server functions use auth.uid() and reject anon.
- [x] Add guarded lazy-route recovery, build version detection and generic unsaved-work protection; simulated update-banner browser journey passes.
- [x] Apply official double-chevron branding, correct mismatched PWA icons, rename the unused H2HO asset and unify authentication screens.
- [x] Polish dashboard attention counts, stable tiles, one funding bar, pluralisation and neutral role badge; diagnose consent sources and sponsorship change without changing records.
- [x] Replace sample white-label tenants with real organisations and balance landing headings.
- [x] Run 313 tests, successful preview build and public desktop/mobile browser checks; record acceptance a–i in docs/audits/Login_Redirect_Logo_Fixes_Verification_2026-12-13.md.
- [ ] Live owner/staff/new-user/Google/Slow 4G repeated sign-ins, actual redeploy, signed-in dashboard/sidebar and Umazi/non-admin checks — no test account; publishing not performed.

## Remove finance — Stage 1 replacements and Stage 2 cleanup
- [x] Inventory money routes, files, functions, tables and columns; preserve all historical data.
- [x] Confirm sponsor_relationships is the single sponsorship record going forward.
- [x] Owner-only organisation-scoped CSV ZIP archive with file counts and download audit; H2HO owner recorded (Brian Omari Ombogo). Signed-out and non-signed-in calls refused; signed-in owner/non-owner/Umazi download not exercised (no test sign-in).
- [ ] Record an owner for Umazi, Heart Orphans and Growthgrove (none hold finance rows today).
- [~] Coverage, covered-needs and need-verification fields added on sponsor_relationships/beneficiary_needs; shared useSponsorshipCoverage(scope) reader and screens not built.
- [ ] Old need-status recompute still derives status from money; replace before removing cost fields.
- [~] Quantity-only Distributions page now has scoped batches, recipient planning, delivery status updates and printable sheet; 0 cash-transfer rows needed migration. Field Mode offline/bulk delivery, household creation and proof capture remain open.
- [ ] Replace finance screens, donor reports/PDFs, dashboard cards, programme/project tabs and giving form.
- [ ] Remove payment/disbursement functions, money inputs/copy and finance role modules; redirect old URLs.
- [ ] Acceptance a–h including H2HO/Umazi/non-owner verification.
- [x] Stage 2 authorised; user waived archive verification.
- [x] Retire standalone Financial, Expense Claims, Cash Transfers and Funding Intelligence screens; redirect their URLs and remove 13 empty finance tables, policies/triggers and finance-only functions. M-Pesa transfer and callback sources and live endpoints deleted.
- [x] Remove all runtime queries to those 13 dropped tables, including AI/analytics/email readers; regenerate types.
- [ ] Finish removing allocation, donations, currencies and remaining money modules after replacing their donor/reporting readers.
- [ ] Remove remaining donor/reporting money readers before dropping the ledger/allocation tables and shared money columns.
- [~] Generated types updated; 318 frontend tests and 4 analytics privacy tests passed. Five retired/new paths reach sign-in without runtime errors. H2HO/Umazi/non-admin signed-in flows unavailable: user-managed authentication cannot mint test sessions.

## I1 — Data catalogue and Explore (current request)
- [x] Inventory and user decision: keep Analytics, its saved views and schedules; add Explore beside it.
- [x] Server catalogue, dynamic forms/surveys/custom beneficiary fields, one allow-listed caller-scoped aggregation engine, protected percentages/cells/totals, indexes.
- [x] Explore builder, compare totals, suggested charts, county map, table, safe CSV/Excel; catalogue with profiles; saved/shared views and dashboard pinning.
- [x] Custom dashboard grid and common filters; admin/programme pinned views; Explore and Dashboards in both sidebars.
- [x] Two review findings fixed: archived-view tile removal and full portable function definitions.
- [x] Live authenticated-role SQL checks: form discovery, 3-person suppression, raw SQL refusal, programme-manager scope, Umazi isolation and orphan tile removal. Tests rolled back.
- [x] Full suite 332 passed and five edge tests passed; component browser fixture verified protected table/CSV/chart/map and mobile/dark/light; signed-out routes work.
- [ ] Actual signed-in screen/save/share/pin verification and timed under-a-minute flow — no test session can be minted on this user-managed backend.
- [ ] Remaining I1 scope: sub-county boundaries, all legacy/programme-custom datasets, multi-beneficiary form attribution, database aggregate paging and 50k performance; details in docs/audits/Explore_I1_Verification.md.

## I2 — Indicators that calculate themselves
- [x] Inventory; user chose exact term dates per indicator.
- [x] Explore-based definitions (value or numerator/denominator), required disaggregations, periods, thresholds; manual entry blocked for source-backed indicators.
- [x] Computed drafts, nightly refresh (02:14 UTC, drafts only), approval lock and reasoned amendments through existing snapshots; donor numerator/denominator rules preserved.
- [x] Status, trend vs last period, protected disaggregation table, source-quality notes; logframe roll-up by entry and level.
- [x] Library templates: attendance rate, needs met, distribution delivery rate, reach by sex/age, confirmed full sponsorship coverage; sponsorship coverage added as an Explore source without money.
- [x] Rollback-only live checks: 20/40 → 25/40 after an attendance edit, idempotent drafts, locked approved period, amendment needs reason, 3-person cell withheld, Umazi non-admin denied. 338 tests; browser fixtures desktop/phone.
- [ ] Targets per disaggregation; Theory of Change roll-up (only the logframe has it); late-submission and duplicate checks (shown as "Not assessed"); completeness is all-time, not per period.
- [ ] Templates not built: transition rate, case resolution time, MUAC-screened children (no source fields in the catalogue yet). Attendance template uses activity attendance, not school registers.
- [ ] Indicators covering more than one programme cannot be automated yet; nightly refresh failures are only written to the database log.
- [ ] Signed-in screen checks as H2HO, Umazi and non-admin, and a real donor-portal read of a computed snapshot — no test session can be minted on this backend.
