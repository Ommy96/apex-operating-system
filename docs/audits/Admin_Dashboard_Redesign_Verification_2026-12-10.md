# Admin dashboard redesign verification — 10 December 2026

## Inventory and changes
The dashboard previously mounted canonical count tiles, ManagementPulse's separate workload/demographic queries, SponsorshipMetrics, a programme-reach chart, indicator status, burn rates, IntelligencePanel, two deadline lists, ActivityFeed, organisation snapshot, page search and floating create menu.

The replacement uses PageHeroHeader, one Needs you signal list, at most four health tiles, a programme table/mobile programme cards, shared active-person demographics/counties, merged folded upcoming items, folded grouped received activity, and permission-gated setup links. The replaced IntelligencePanel and ManagementPulse files were deleted. Age/gender helpers remain tested in a shared library. No backend, RLS, dependency, stored-data or permission-model modifications.

## Data findings (read-only live database evidence)
- **897**: all non-deleted H2HO beneficiary records; the previous top tile used the canonical total.
- **848**: lifecycle_stage `active`; the previous canonical active subtitle used lifecycle_stage (with legacy fallback), not status.
- **857**: non-deleted status `active`; Who we serve and Organisation snapshot independently used status. Female 490 + Male 365 + unrecorded 2 = 857. The dashboard now follows the requested shared, case-normalised active-status definition. Other app pages' lifecycle definitions were not changed.
- **360** active beneficiaries have no DOB. All dashboard demographics and county counts use the same paginated beneficiary facts as the active headline.
- County variants found: `Nairobi` (816) and `Nairobi ` (2). Display merges them to Nairobi 818 without editing stored values. Other counties: Homa Bay, Kajiado, Narok, Nyeri; 34 active records have no county.
- The old ActivityFeed queried beneficiary_donors and labelled every returned relationship a donation, even with a NULL amount. Its five newest NSP-AID rows all have NULL amount_received. There are no donations table rows. Thus the visible activity did **not** prove four payments arrived.
- Two genuine NSP-AID sponsorship receipts exist: KES 45,000 (2026-01-01) and KES 60,000 (2026-09-07), both Education, both active programme enrolments. The complete old coverage query currently returns KES 105,000 too; the screenshot's historical KES 0 cannot be reproduced from current database state. The old UI had unchecked errors and independent cached readers which could render absent data as zero; the evidence does not establish which caused that screenshot.
- New dashboard uses donorMoney.receivedRows/receivedContribution: positive completed donations plus positive recorded sponsorship receipts, deduplicated by donation_id, with captured FX only. The feed uses the same records and no longer calls unpaid relationships donations.
- Distinct active programme enrolments: Education 656, Kipawa Sato 203, Feeding Program 160, Family Adoption 47, Special Needs 16, Self-Empowerment 12, Support Groups 1. A person may be in several programmes; row counts are not added to manufacture an organisation total.
- Current required funding under existing project estimated-cost semantics: Education 656 × KES 68,000 + Feeding 160 × KES 16,000 = KES 47,168,000. Received KES 105,000; gap KES 47,063,000; coverage approximately 0.223%. The screenshot's KES 51.9M is not retained as a made-up constant.
- H2HO: 7 active programmes and 13 non-deleted projects. Umazi currently has no beneficiaries or programmes (one separate project); database totals alone do not verify authenticated isolation.

## Tests and browser evidence
- Full suite: 51 files / 288 tests passed. Focused tests cover counts, county normalisation, positive receipts/activity, donation deduplication, missing FX, programme attribution, spending versus receipt mirrors, coverage threshold, setup permissions and complete pagination/error propagation.
- Browser fixtures render the real shared sections at 1590×889, 390×844, and dark/reduced-motion desktop. No overflow or runtime errors; one Nairobi row, grouped contributions, folded activity, More menu and Retry verified.
- Fixtures are **not** authenticated H2HO/Umazi/non-admin journeys. The real /dashboard redirects to /auth. `lovable auth-session --json --self` refused because the project has a user-managed Supabase backend; no verification session can be minted.

## Acceptance a–i
| Check | Yes / No | Evidence and limit |
| --- | --- | --- |
| a Shared beneficiary number and explained old totals | Yes | One useBeneficiaryCounts reader feeds headline/demographics/counties; rule tests and live source counts above. |
| b Received matches activity and KES 0 cause established | No | Sources now agree and KES 105,000 verified; old false activity labels explained, but historical KES 0 not reproducible. |
| c One signal list, no false all-clear | Yes | Standalone IntelligencePanel deleted; Needs you and header both use dashboardAttention; failed sources explicitly prevent all-clear. |
| d No empty panels on H2HO | No | Empty sections removed by conditions and fixture checked; actual signed-in H2HO not available. |
| e One search/action, no snapshot, normalised Nairobi | Yes | Dashboard search and snapshot removed; desktop floating action removed; fixtures show one Nairobi. Shell search retained. |
| f Full programme names and one data-bar colour | Yes | Real sections checked desktop/mobile; bars use primary token, names wrap. |
| g Non-admin programme manager and setup permissions | No | Existing scope filters, RLS and permission gates retained; isolated rule checks pass but no real member session. |
| h Umazi isolation | No | All queries scoped by current org/user and existing scope; no Umazi authenticated session. |
| i No RLS/edge/dependency changes | Yes | Change set contains frontend/helpers/tests/docs only. |

## Remaining limits
- Actual signed-in H2HO, programme-manager/non-admin and Umazi walkthroughs, create/export destination interactions and live realtime refresh not verified.
- The historical zero cannot be conclusively attributed; no payment rows were invented to match the old feed.
- Grant-report deadlines use the dashboard's existing grant_reports source; the HR submission-obligation ledger is not merged into this reader.
- Programme funding uses attributed sponsorship receipts, scoped allocations, expense ledger rows and priced deliveries. Unassigned donations remain portfolio received; programme totals intentionally need not sum to portfolio total. Unpriced in-kind delivery quantities are not money bars.
- Missing historical FX is disclosed rather than fabricated. Current project-cost funding requirement is not an annualised multi-currency budgeting model.
- No publish operation performed; existing unrelated security findings and earlier roadmap gaps remain untouched.
