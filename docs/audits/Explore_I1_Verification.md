# I1 — Data catalogue and Explore verification

## Added
- `/data-catalogue`: datasets, fields, dynamic M&E forms/surveys, custom beneficiary fields, scoped row counts, latest recorded date and field completeness.
- `/explore`: dataset/measure, two breakdowns, date/programme/county and field filters, preceding equal-length period, suggested line/bar/cross-tab/county map, paginated aggregate table, CSV/Excel, saved views and pinning.
- `/dashboards` and `/dashboards/:dashboardId`: saved-view grids with common period/programme/location filters, sharing, preserved removal. Pinned views on admin and programme overview screens.
- One server query entry point (`explore-query` -> `explore_run`), strict request schema, allow-listed field expressions, parameterised values, caller RLS and explicit staff-scope checks.
- Distinct-person cell protection, percentage numerator/complement protection, withheld totals, same protected result for screen and exports. Sensitive assessment/case content and money fields excluded.

## Existing pages retained / merged
The user explicitly chose **Keep Analytics for now**. `/analytics`, its question builder, old saved views and scheduled reporting remain. `/reports-analytics` already redirects to `/analytics`; that redirect is unchanged. `/ai-insights` remains, including its existing insights charts. **No old page was merged or removed in this request.** New Explore views are separated from Analytics views by `kind`.

## Verification
- Full frontend suite: 332 tests passed (58 files), including 14 Explore tests.
- Five Deno request/privacy tests passed with an isolated Deno command; the tool runner's npm resolution problem was fixed by using a versioned HTTPS Zod import.
- Live rollback-only SQL tests ran under `authenticated` with the H2HO owner and the Umazi non-admin identities: all 15 standard datasets and field profiles executed; catalogue and enrolment/needs questions executed; new M&E form and boolean question appeared without catalogue changes; temporary three-person activity attendance was suppressed; raw SQL and free-text grouping were rejected; the Umazi caller's H2HO request was refused.
- Additional live authenticated-role SQL test: H2HO programme-manager enrolments matched the explicitly assigned programme/project scope, and differed from the whole-org count.
- Additional live SQL test: a tile could be archived after its saved view was archived; inserting a new pin to the archived view was refused. Temporary test records were rolled back.
- Independent review raised two high findings; both fixed: orphan tile removal and portable full catalogue/engine definitions.
- Browser: signed-out `/explore`, `/data-catalogue`, `/dashboards` reached sign-in. Isolated UI fixture exercised visible chart bars, protected table cells, actual CSV download containing `<5`, public county outlines with protected values, selection, zoom/reset, dark/light and 390px layouts. These are fixtures, not actual signed-in screen checks.
- New dashboard tables have RLS and no anonymous SELECT grant. Sign-out call to deployed edge returned “Please sign in again.”

## Brief's yes/no checks
| Check | Result | Evidence |
| --- | --- | --- |
| A new M&E form appears without code changes | Yes, server; UI unverified | Transactional form/question creation -> catalogue -> query passed, rolled back |
| Attendance by sex and county with preceding-period comparison, under a minute | Configuration yes; timed user flow unverified | Model test and server query; no browser sign-in session |
| Programme manager sees only assigned programmes | Yes, server; UI unverified | Live authenticated-role count matched scope and differed from whole-org |
| Three-person cell shows `<5` on screen and in CSV | Yes, component; real-user UI unverified | Live SQL suppression plus fixture table and actual CSV download |
| Umazi sees no H2HO data | Yes, server; UI unverified | H2HO query denied to Umazi non-admin identity |
| No raw SQL accepted from client | Yes | Strict request schema and live RPC rejection |

## NOT DONE
- Actual signed-in catalogue, builder, save/share, pinning and dashboards in H2HO/Umazi browsers: user-managed Supabase authentication cannot mint a test session. No credentials were requested or fabricated.
- Sub-county choropleth: only county public boundaries are shipped; sub-county values are available as chart/table breakdowns, not fabricated map outlines.
- Full “ANY data” coverage: the initial registry exposes selected fields from 15 core datasets plus dynamic M&E forms and surveys; legacy academic subject rows, programme-specific custom-field values and other unregistered datasets are not yet included. Confidential health/safeguarding assessment content is intentionally excluded.
- M&E submissions that link multiple beneficiaries: the registry uses the first beneficiary for dimensions and distinct-person calculations; full multi-beneficiary attribution is not yet implemented.
- True database paging of aggregate results and full exports over 2,000 groups: query currently returns at most 2,001 groups, flags truncation and disables partial exports; table paging is client-side over aggregate cells.
- <2 second performance at 50,000 rows: indexes are added but no 50k dataset/performance run was available.
- Time-group comparison alignment: preceding-period totals work; date-labelled groups are matched by their literal labels, not rebased to equivalent positions in the current period.
- 544 unrelated pre-existing database linter findings remain untouched. The two new authenticated GraphQL discoverability flags are intentional: these UI tables are readable to authenticated callers subject to RLS; anonymous access was revoked.
