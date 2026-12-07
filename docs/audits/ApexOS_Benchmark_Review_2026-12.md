# ApexOS Benchmark Review — December 2026

**Review date:** 7 December 2026

**Mode:** Read-only source, database, configuration and test review. No application code, migration, policy, setting or business data was changed.

**Evidence rule:** “Confirmed” means the cited implementation or query was observed. It does not mean a deployed exploit or live role journey was demonstrated. Built-but-unreachable entries are included in the scorecard's weakness count.

## 1. EXECUTIVE SUMMARY

ApexOS is unusually broad for its stage. It has real beneficiary, household, programme, project, case, sponsorship, grants, M&E, offline, analytics and communications structures; 236/236 public tables have RLS enabled; approved results have append-only snapshot protections; analytics has server-side permission and small-cell controls; and the recent S1 work materially reduced anonymous privileged database entry points. The application is not a mockup: 98 routes, 86 page files and 35 Edge Function entry points exist, and 212 frontend tests passed during this review.

Its weakness is not breadth but trustworthy operation. The three findings that matter most are: (1) both AI endpoints accept a caller-supplied organisation ID and read through a service-role client without authenticating endpoint callers, while Smart Insights sends identifiable health data to an external gateway; (2) offline conflicts and incomplete field logs can be marked synced without being saved; and (3) grant utilisation can charge every programme expense to every linked grant. These respectively threaten children's data, field-record integrity and restricted-fund reporting.

The commercial story is similarly uneven. The donor directory derives identity from names; current sponsorship coverage uses historical payment rows; donation initiation can return success for a pledge or failed STK initiation; Kiswahili is not implemented; and several integration controls are static presentation rather than working integrations. Operational evidence is thin: the queried database has zero donations, allocations, indicator values, custom-form submissions, staff tasks and message deliveries. This does not prove those modules fail, but it means they are not proven by real usage.

**The sentence a funder or client would reasonably say today:** “ApexOS covers an impressive share of our operating model, but we would need independent proof of tenant safety, offline durability, safeguarding confidentiality and financial accuracy before putting live children and restricted funds into it.”

## 2. SCORECARD

Scores measure the confirmed implementation against the requested benchmark, not visual polish or route count. 0 = absent/unsafe to rely on; 5 = matches the best reference systems.

| Dim. | Score | One-line justification | Weaknesses* | Missing | Highest severity |
|---|---:|---|---:|---:|---|
| A | 3 | Rich records and fuzzy intake exist, but duplicate failure/disposition handling is unsafe. | 2 | 0 | Medium |
| B | 3 | Real hierarchy/attendance/disbursement exists; mixed-currency totals are wrong. | 2 | 0 | High |
| C | 3 | Strong approved-results foundation; broken logframe navigation and no form-to-results path. | 1 | 1 | Medium |
| D | 2 | Cases exist but are not in live navigation; safeguarding confidentiality is too coarse. | 2 | 1 | High |
| E | 2 | Real relationships/packages/correspondence exist; coverage and package metrics are misleading. | 2 | 0 | High |
| F | 1 | Name-based donor identity and inferred restrictions fall well short of a donor CRM. | 2 | 2 | High |
| G | 2 | Broad finance structures are undermined by grant double-attribution and false zeroes. | 2 | 0 | Critical |
| H | 1 | Offline queue ownership is useful, but false sync success can lose field evidence. | 4 | 0 | Critical |
| I | 2 | Builder/import exist; published custom forms have no reachable collection journey. | 2 | 1 | High |
| J | 3 | Verified rechecks are strong; rules and scheduling cover only a narrow chain. | 1 | 1 | Medium |
| K | 3 | Permissioned structured exports exist; capped financial totals and unreachable scheduling remain. | 2 | 0 | High |
| L | 2 | Idempotent delivery infrastructure exists; preferences and delivery truth are incomplete. | 2 | 0 | High |
| M | 3 | Recent scoped SQL is substantial, but scope-only writes and share management remain open. | 4 | 0 | High |
| N | 2 | RLS/consent/share controls exist; consent, cache, auth and definer hardening gaps remain. | 6 | 0 | High |
| O | 3 | Four-organisation schema and configuration exist; active-organisation scope can drift. | 1 | 0 | Medium |
| P | 1 | M-Pesa paths exist, but callbacks, API controls and external integrations are incomplete. | 2 | 1 | High |
| Q | 2 | Lazy routes help, but full-dataset reads and extensive missing indexes block scale claims. | 5 | 0 | High |
| R | 2 | 212 tests pass; discarded errors, loose compiler checks and advisories weaken reliability. | 7 | 0 | High |
| S | 3 | Shared tokens/components exist; dense navigation, native confirms and literal styles persist. | 3 | 0 | Medium |
| T | 1 | Some reduced-motion/landmark support exists; accessible names and Kiswahili are incomplete. | 3 | 1 | High |
| U | 1 | AI is reachable and useful in intent, but endpoint authorization and data minimisation fail. | 2 | 0 | Critical |
| V | 1 | Public giving/legal surfaces exist; payment truth and contractual readiness are release blockers. | 3 | 0 | Critical |

\* Includes “Built but unreachable.” Source-pattern counts elsewhere in this report are review queues, not assertions that every match is defective.

## 3. INVENTORY

### 3.1 Application, navigation and tests

- **Stack:** React 18, Vite 5, TypeScript 5, Tailwind, shadcn/Radix, Supabase JS 2, TanStack Query 5 (`package.json:15-100`).
- **Source:** 698 TS/TSX files; 86 production page files; 251 SQL migrations; 35 Edge Function `index.ts` entry points.
- **Routes:** 98 declarations, including redirects/wildcard (`src/App.tsx:196-568`). Public, auth, people, programme, workspace, finance, M&E, organisation, safeguarding, donor and board route groups are present.
- **Live navigation chain:** `App.tsx` → `DashboardLayout` → `WorkspaceLayout` → `WorkspaceSidebar` (`src/App.tsx:213-218`; `src/components/DashboardLayout.tsx:103`; `src/components/workspace/WorkspaceLayout.tsx:3,22`). `AppSidebar.tsx` is not the live sidebar.
- **Navigation by role (static):** the organisation menu is permission-filtered (`WorkspaceSidebar.tsx:130-209`); scoped staff receive a separate workspace/people/programme/task/field menu based on `staffScope.orgReach` (`:211-237`); dynamic programme spaces and super-admin links are separately gated (`:375-417`). Actual per-role rendered navigation was not exercised.
- **Built but not connected:** `src/pages/Documents.tsx`, `src/pages/VolunteerManagement.tsx`, `src/components/AppSidebar.tsx`, `PlanLimitReached.tsx` and `ExecutiveSummaryPanel.tsx` were identified by the static import graph. This is cleanup/classification evidence, not a request to delete business history.
- **Tests:** 37 frontend test/spec files, plus four Deno test files in the broader source count. `bunx vitest run --maxWorkers=2` on 7 December: **37 files, 212 tests passed in 44.06s**. Non-failing output included one React `act(...)` warning and one PDF table-width warning. No repository-visible CI configuration was found; external CI was not checked.
- **Test limitation:** `src/test/routeProtection.test.ts:5-41` reproduces guard decisions instead of rendering the shipped guard/context wiring.

### 3.2 Database baseline

Read-only queries on 7 December returned:

- **236 public tables; 236 with RLS enabled.** Five public views; no materialised views.
- **777 policies**, of which 775 are permissive and 33 are assigned to the public role. Policy count is not proof of correct authorization.
- **165 SECURITY DEFINER functions:** 105 in `public`, 60 in `app_private`. In `public`, 96 are executable by `authenticated`; two are executable by `anon`: `get_shared_beneficiary_profile(text)` and `get_stakeholder_portal_data(text)`. `app_private.get_invitation_preview(text)` also has anon EXECUTE, but `app_private` is not the public API schema. These three are token-preview/share exceptions, not evidence that the earlier 77 anonymous paths remain open.
- **Storage:** ten buckets; nine private and `org-logos` public. Forty-one `storage.objects` policies; no public-role object policy. All ten buckets have `allowed_mime_types = NULL`; seven have no file-size limit.
- **Indexes:** 169 public tables have an `organization_id` column; 133 have that column covered by an index. The linter reports **320 unindexed foreign keys** and **135 multiple-permissive-policy findings**.
- **Database linter:** 571 security/configuration findings across seven types: 230 anon GraphQL object exposures, 239 authenticated GraphQL exposures, two public definer functions, 96 authenticated definer functions, two public-schema extensions, long OTP expiry and disabled leaked-password protection. GraphQL visibility is not equivalent to row disclosure when RLS is correct.

**Tables grouped by primary domain** (each public table counted once; cross-domain names are assigned to their primary owner):

| Domain | Count | Tables |
|---|---:|---|
| Beneficiaries, households, cases and safeguarding | 47 | `academic_history`, `academic_performance`, `adult_dependants`, `ai_document_drafts`, `approval_requests`, `beneficiaries`, all other `beneficiary_*`, `case_entries`, `child_programs`, `children`, `complaints`, `consent_*`, `dismissed_household_suggestions`, `guardians`, `home_visits`, `household_*`, `interest_types`, `life_event_*`, `need_types`, `risk_reviews`, `safeguarding_incidents`, `school_visits`, `vulnerability_*`, `waitlist_*`, `whistleblower_reports` |
| Programmes, projects, M&E and learning | 64 | `activities`, `activity_*`, `disaggregation_categories`, `indicator_*`, `indicators`, `lessons_learned`, `logframe_*`, `logframes`, `me_*`, `module_entries`, `program_*`, `programs`, `programme_*`, `project_*`, `projects`, `reporting_obligations`, `survey_*`, `surveys`, `theory_of_change`, `toc_*` |
| Finance, grants and procurement | 28 | `allocation_*`, `allocations`, `budget_*`, `budgets`, `burn_impact_snapshots`, `cash_transfer_*`, `currency_rates`, `expense_*`, `expenses`, `financial_transactions`, `funding_schedule_*`, `grant_*`, `grants`, `petty_cash_*`, `purchase_*`, `vendors` |
| Identity, access, HR and configuration | 29 | `branch_*`, `department_*`, `departments`, `feature_flags`, `leave_*`, `org_beneficiary_config`, `org_settings`, `organization_*`, `organizations`, `profiles`, `rate_limits`, `rbac_*`, `regions`, `staff_*`, `task_comments`, `user_roles`, `volunteer_*`, `volunteers` |
| Analytics, governance, documents and audit | 33 | `alert_*`, `analytics_*`, `api_usage_logs`, `audit_logs`, `automation_*`, `board_*`, `compliance_exports`, `data_*`, `dedup_decisions`, `document_*`, `documents`, `duplicate_candidates`, `managed_documents`, `platform_announcement*`, `report_entries`, `report_templates`, `saved_report_templates` |
| Donors, sponsorship and communications | 25 | `beneficiary_donors`, `campaign_*`, `campaigns`, `donation_*`, `donations`, `donor_*`, `impact_stories`, `message_deliveries`, `notifications`, `org_notification_prefs`, `sponsor_*`, `sponsorship_*`, `stakeholder_*`, `user_communication_settings`, `user_notification_preferences`, `visit_requests` |
| Partners, entities and field operations | 10 | `entities`, `entity_*`, `field_*`, `group_members`, `partner_*` |

The full-name query behind these groups is reproduced in the audit evidence; wildcard notation above is only report compression, not an additional count.

### 3.3 Organisations and operating volume

| Organisation | Members | Active beneficiary rows | Programmes | Projects |
|---|---:|---:|---:|---:|
| Heart to Heart Organization | 4 | 897 | 7 | 13 |
| Umazi Foundation | 2 | 0 | 0 | 1 |
| Growthgrove organisation | 1 | 0 | 0 | 0 |
| Heart Orphans | 1 | 0 | 0 | 0 |

Other query totals: 899 beneficiary rows overall; 38 households; 532 active sponsor relationships; 662 legacy beneficiary-donor rows; four sponsorship packages; 7,254 audit logs; 711 financial transactions. **Zero** donations, allocations, grants, expenses, indicator values, custom-form submissions, staff tasks, message deliveries and sponsor-correspondence rows were returned. One sponsorship update exists.

RBAC assignment counts show H2HO with one active Organisation Admin, one Program Manager and one Project Manager; Umazi with one active Organisation Admin and no active assignment for the other standard roles. This query does not rule out legacy role storage, but it does not supply the requested complete role-account matrix.

### 3.4 Recently shipped changes — source verification

- **S1 containment (`1d3e7984`, follow-up migration `20261129073912...`):** confirmed in source. Registration derives user from `auth.uid()`; invitation acceptance binds pending token and JWT email; last-admin and role/member tenant checks exist; anonymous definer access is swept with named public exceptions (`20261128095250...:3-82`; `20261129073912...:1-62`). Deployment parity and real signup/invitation tests remain unverified.
- **Scoped workspace (`31a75a57`):** confirmed in source. Department/programme/project helpers and effective beneficiary/household visibility exist (`20261124073919...:60-153`); `/workspace` and scoped menus exist. Direct project assignment does not intentionally grant whole-programme reach in the SQL helper.
- **Role `data_scope` and effective visibility:** present (`20261118104125...`; `20261124073919...`). Client drift and write-action gaps are findings M-01/M-03.
- **Team assignment:** lead/member policies and checked, end-dated UI removal exist (`20261124073919...:331-369`; `src/components/programs/ProgramTeam.tsx:100-127`). Future-start omission is M-04.
- **Sector cleanup, vulnerability suppression, animated tabs and donor redesign:** source routes/components are present; their signed-in role, responsive, contrast and production data behaviour was not exercised.

### 3.5 Dependencies and advisories

`bun audit` on 7 December reported **32 advisories: 3 critical, 8 high, 20 moderate, 1 low**. Affected package groups include `xlsx@0.18.5`, `dompurify@3.4.17`, `react-router@6.30.6`, `vite@5.4.21`, `vitest@3.2.7`, `tinypool`, `cross-spawn`, `ws`, `esbuild`, `glob`, `minimatch`, `terser` and `postcss-selector-parser`. Critical `tinypool`/`cross-spawn` findings principally affect development/test tooling; direct runtime parsing/routing packages require separate prioritisation. No advisory was treated as proof of production exploitation.

## 4. ROLE WALKTHROUGH RESULTS

**All live walkthroughs are NOT VERIFIED, by the user's chosen audit path.** The environment cannot mint a session for this user-managed Supabase backend. No claim below is a live observation. Each needs the same journey in Heart to Heart and Umazi, with direct API/Edge negative tests and network inspection.

### Organisation admin
- **Static entry points:** full permission-filtered organisation menu, organisation settings, roles, HR, finance and analytics.
- **What to confirm:** onboarding, staff/role assignment, last-admin protection, settings persistence, exports and cross-organisation denial.
- **Known likely confusion:** duplicate/dead integration controls (P-02/P-03); role behaviour cannot be inferred from menu visibility.

### Programme manager (one programme)
- **Static entry points:** scoped workspace, assigned programme, projects/activities, reports and analytics.
- **What to confirm:** full assigned-programme detail, aggregate-only elsewhere with minimum cell five, no unassigned beneficiary/household reads, no sibling-programme writes.
- **Known risk:** scope-based writes do not consistently check action permission (M-01); client metric scope can drift (M-03).

### Project lead (one project)
- **Static entry points:** project workspace, team assignment and scoped record lists.
- **What to confirm:** one-project reach, no sibling-project leakage, lead-only team management, start/end-date enforcement.
- **Known risk:** future-dated lead assignments satisfy current lead predicates (M-04).

### Field officer (one project, 390px)
- **Static entry points:** Field Mode, visits, tasks and assigned records.
- **What to confirm:** complete assigned offline caseload, 390px capture, conflict recovery, logout/account switch, shared-device cache isolation and slow 3G.
- **Known risks:** false sync success (H-01/H-02), organisation-only reference cache (H-03), broad REST cache (N-06).

### M&E department member (organisation-wide reach)
- **Static entry points:** M&E, indicators, reports, analytics and departmental links.
- **What to confirm:** department-derived reach, form collection, result approval permissions, logframe destination and export suppression.
- **Known gaps:** logframe menu fallback (C-01), no direct form-to-results mapping (C-02), custom-form collection not mounted (I-01).

### Finance department member
- **Static entry points:** Financial Suite, funding, allocations, cash transfers and expense claims.
- **What to confirm:** department-only access, no child-sensitive fields beyond need, currency/FX truth, grant attribution and reconciled M-Pesa states.
- **Known risks:** G-01/G-02, B-01, P-01 and V-01.

### Donor / sponsor
- **Static entry points:** `/donor/login`, `/donor/dashboard`, token-based shared profiles and correspondence.
- **What to confirm:** only explicitly linked/shared beneficiaries, approved-period results, no internal notes/health data, consent withdrawal and received-only acknowledgement.
- **Known risks:** external share management/consent (M-02/N-01); AI endpoint exposure is organisation-wide rather than donor-specific (U-01/U-02).

### Board member
- **Static entry points:** `/board-portal`, board-report routes and stakeholder token portal.
- **What to confirm:** approved board-pack-only access, comment/approval rights, no beneficiary-identifying exports and token expiry/revocation.
- **Evidence limitation:** board tables/routes exist, but no board account or live board journey was available.

### Member with no role and no assignments
- **Static expectation:** authenticated membership must not imply record reach or write permission.
- **What to confirm:** empty/narrow workspace, no direct table/RPC/Edge access, no AI organisation-context call and no public-share management.
- **Known risks:** U-01 is endpoint-level; M-01/M-02 require negative tests rather than reliance on UI gating.

## 5. FINDINGS

### A. Domain model and records

#### A-01 Duplicate screening fails open
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/components/beneficiary/BeneficiaryForm.tsx:683-710`; RPC errors fall through and thrown errors log “continuing save.”
- **Impact:** Staff can create duplicates without knowing screening was unavailable.
- **Benchmark:** Leading registries distinguish no match from screening failure and require an audited override.
- **Solution:** Check the RPC error, block or require an override reason, persist it, and recheck material identity edits.
- **Effort:** M
- **Depends on:** none

#### A-02 Intake “different person” decision is not a durable pair disposition
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/components/beneficiary/DuplicatePreSaveDialog.tsx:86-102` writes an audit marker because the real candidate ID is unavailable.
- **Impact:** Repeated warnings and reconciliation work; the two canonical records are not linked by this decision.
- **Benchmark:** Reviewed match decisions persist between canonical record IDs.
- **Solution:** Carry pending candidate identity through intake and finalize a transactional duplicate decision after creation.
- **Effort:** M
- **Depends on:** A-01

### B. Programmes, projects and activities

#### B-01 Activity disbursement totals add incompatible currencies
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/pages/ActivityDetail.tsx:275-280` stores currency; `:295-300` sums every `monetary_value` into one total.
- **Impact:** KES, USD and other values can become a misleading activity/funder figure.
- **Benchmark:** Financial delivery reports group currencies or disclose a captured conversion basis.
- **Solution:** Group by currency immediately; for a converted total, persist rate, date, source and converted amount.
- **Effort:** S
- **Depends on:** none

#### B-02 Reversing attendance leaves arrival evidence behind
- **Type:** Weakness
- **Severity:** Low
- **Evidence:** `src/pages/ActivityDetail.tsx:212-216` resets status but does not clear `arrival_at`.
- **Impact:** Corrected attendance and timestamp disagree.
- **Benchmark:** Participation corrections leave coherent evidence and history.
- **Solution:** Clear or version the timestamp and record the correction reason.
- **Effort:** S
- **Depends on:** none

### C. M&E and results

#### C-01 “Logframe & ToC” live link opens the M&E overview
- **Type:** Built but unreachable
- **Severity:** Medium
- **Evidence:** sidebar `src/components/workspace/WorkspaceSidebar.tsx:154`; accepted tabs exclude `logframe` at `src/pages/MEConsolidated.tsx:16-23,40-42,84-91`.
- **Impact:** Staff cannot reach the named results-chain destination through that menu.
- **Benchmark:** Results-chain navigation reaches an actual logframe/theory-of-change workspace.
- **Solution:** Mount the intended tab or link to an existing verified programme/project results-chain view.
- **Effort:** S for destination correction; M/L for a new consolidated workspace
- **Depends on:** none

#### C-02 Custom-form evidence cannot feed approved automatic results directly
- **Type:** Missing feature
- **Severity:** Medium
- **Evidence:** `compute_results_indicator` supports only listed beneficiary/service/progress/manual sources (`supabase/migrations/20261108202439...:29-46`); form sync writes `me_form_submissions` (`src/hooks/useOfflineSync.ts:161-176`).
- **Impact:** Survey evidence needs manual transformation before approved reporting.
- **Benchmark:** Traceable response → validated measurement → approved result lineage.
- **Solution:** Add versioned form-field/measurement mappings and a reviewed promotion RPC preserving submission IDs and deduplication.
- **Effort:** L
- **Depends on:** I-01

### D. Case management and safeguarding

#### D-01 Case register is routed but absent from the live sidebar
- **Type:** Built but unreachable
- **Severity:** High
- **Evidence:** `src/App.tsx:387-395`; no `/cases` entry in `src/components/workspace/WorkspaceSidebar.tsx:130-234`.
- **Impact:** Caseworkers cannot discover a core register through primary navigation.
- **Benchmark:** Case management is a first-class caseworker workspace.
- **Solution:** Add a permission-gated Cases item to appropriate organisation and scoped menus using the existing route and cases hooks.
- **Effort:** S
- **Depends on:** none

#### D-02 Confidential incident flag does not narrow record visibility
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `is_confidential` and organisation/permission SELECT policy in `supabase/migrations/20260403003939...:40-70`; all columns selected at `src/pages/SafeguardingDashboard.tsx:72-77`.
- **Impact:** Every authorised safeguarding viewer has the same incident visibility regardless of assignment or confidentiality flag.
- **Benchmark:** Need-to-know access within an authorised safeguarding team.
- **Solution:** Add incident-access membership/assigned-investigator rules and elevated safeguarding permission in RLS; align labels and policies.
- **Effort:** M
- **Depends on:** none

#### D-03 Incidents lack structural beneficiary/case links
- **Type:** Missing feature
- **Severity:** Medium
- **Evidence:** free-text `persons_involved`, no beneficiary/case FK in `20260403003939...:40-58`; direct insert at `SafeguardingDashboard.tsx:93-99`.
- **Impact:** Incident-to-case escalation and identity reconciliation remain manual.
- **Benchmark:** Controlled referral/escalation with traceable linked records.
- **Solution:** Add protected incident-beneficiary/case junctions and a permission-checked create/link-case RPC; preserve free text for unidentified persons.
- **Effort:** M
- **Depends on:** D-02

### E. Sponsorship

#### E-01 Historical payment rows are presented as current sponsorship coverage
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/components/financial/SponsorshipDashboard.tsx:38-54,70-91`; latest row per beneficiary is compared with monthly package cost, without a current-period restriction.
- **Impact:** Old payments can imply current coverage; multiple current contributions are not combined; 532 active relationships are not the dashboard's authoritative basis.
- **Benchmark:** Separate enrolment, active relationship, periodic commitment and received/allocation coverage.
- **Solution:** Use `sponsor_relationships` for active status and dated receipts/allocations for period coverage; show each layer separately.
- **Effort:** M
- **Depends on:** none

#### E-02 Package distribution counts payment rows rather than distinct current sponsorships
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `SponsorshipDashboard.tsx:93-98` increments package counts for each retained donor row.
- **Impact:** Frequent payers can inflate package distribution.
- **Benchmark:** Distinct current relationship/package reporting.
- **Solution:** Count distinct active relationship/package pairs, or relabel the metric as historical payment distribution.
- **Effort:** S
- **Depends on:** E-01

### F. Donor CRM and fundraising

#### F-01 Donor identity is a normalised name
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/pages/DonorManagement.tsx:115-124,175-195` reads beneficiary-donor rows and keys donors by trimmed lowercase `donor_name`.
- **Impact:** Same-name people merge; spelling variants split; donors without those rows disappear from the principal directory.
- **Benchmark:** Canonical constituent identity independent of gifts and portal credentials.
- **Solution:** Introduce/authoritatively use stable donor constituent IDs across legacy rows, donations, relationships and accounts; add assisted dedupe and a reviewed migration.
- **Effort:** L
- **Depends on:** none

#### F-02 Gift designation is inferred from programme configuration
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `DonorManagement.tsx:144-172` derives grant/sponsorship mix from project/programme shape.
- **Impact:** Historical funding can be reclassified when programme configuration changes.
- **Benchmark:** Immutable transaction-level restriction/designation.
- **Solution:** Persist contribution type, restricted purpose and relationship IDs on each contribution; use programme settings only as defaults.
- **Effort:** M
- **Depends on:** F-01

#### F-03 Retention, LYBUNT/SYBUNT, lapsed-donor and moves-management workflows are absent
- **Type:** Missing feature
- **Severity:** High
- **Evidence:** repo-wide search on 7 December found no donor retention/LYBUNT/SYBUNT/moves implementation; the only retention label was child lifecycle (`src/components/analytics/ChildLifecycleSection.tsx:205`). Principal donor logic is `DonorManagement.tsx:115-195`.
- **Impact:** Staff cannot systematically retain donors or manage stewardship pipelines, weakening recurring revenue.
- **Benchmark:** Leading donor CRMs provide constituent retention and stewardship workflows.
- **Solution:** Extend the canonical donor model with dated gifts/pledges, segment definitions, stewardship tasks and saved donor segments; compute metrics from immutable transaction dates.
- **Effort:** M after F-01/F-02
- **Depends on:** F-01, F-02

#### F-04 KRA-compliant tax-exemption receipting is absent
- **Type:** Missing feature
- **Severity:** High
- **Evidence:** no KRA/tax-exemption receipt implementation found in `src` or `supabase/functions`; `donations` columns from the information-schema query contain provider/status/amount fields but no receipt number, tax treatment or issued-document reference.
- **Impact:** Kenyan finance teams still need an external, controlled receipt process.
- **Benchmark:** Kenya-ready receipting with immutable numbering, donor identity, received amount and audit copies.
- **Solution:** Add organisation-scoped receipt sequences/documents, issuance only from received gifts, private storage and signed retrieval; obtain Kenyan accounting/legal review of required content.
- **Effort:** M
- **Depends on:** F-01, V-01

### G. Grants and finance

#### G-01 Grant utilisation can double-charge programme expenditure
- **Type:** Weakness
- **Severity:** Critical
- **Evidence:** `src/hooks/useFinancials.ts:407-438` selects all expenses for every programme linked to a grant, then sums by programme without grant, period or expense-status attribution.
- **Impact:** Two grants funding one programme can each show the full spend; unapproved/out-of-period expenses can enter utilisation and funder reports. Current query returned zero grants/expenses, so no present monetary misstatement was demonstrated.
- **Benchmark:** Restricted-fund accounting attributes posted expense lines to a grant and prevents double charging.
- **Solution:** Add `expense_grant_allocations` (amount, currency, period), transactionally cap allocations to expense lines, and compute utilisation through an authorised SQL view/RPC.
- **Effort:** L
- **Depends on:** none

#### G-02 Grant query failures can become reassuring zeroes
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `useFinancials.ts:413-430` destructures only data and converts absent results to empty arrays/zero.
- **Impact:** Permission/network/schema failure can look like no spending.
- **Benchmark:** Financial reports distinguish true zero from unavailable data.
- **Solution:** Check and throw both query errors; render retryable unavailable states and never substitute zero after failure.
- **Effort:** S
- **Depends on:** none

### H. Field operations and offline

#### H-01 Conflicts are marked synced without applying the local write
- **Type:** Weakness
- **Severity:** Critical
- **Evidence:** `src/hooks/useOfflineSync.ts:259-276` logs the conflict then sets `synced`; `:357-360` resolution only updates conflict state. Local UUIDs at `:329-338` are not used as server idempotency keys in key insert paths `:107-112,163-176`.
- **Impact:** Rejected field data can appear successfully saved; ambiguous retries can duplicate records.
- **Benchmark:** Durable idempotent submission and genuine conflict reconciliation.
- **Solution:** Add organisation-scoped `client_submission_id`, idempotent insert RPCs, unresolved conflict states and explicit reapply/discard actions.
- **Effort:** M
- **Depends on:** none

#### H-02 Field logs without a project are counted as successfully synced
- **Type:** Weakness
- **Severity:** Critical
- **Evidence:** `useOfflineSync.ts:233-236` marks `synced` with “skipped: no project_id”; `:299-307` increments success.
- **Impact:** Field evidence is not persisted while the user receives success feedback.
- **Benchmark:** No silent field-data loss; invalid entries remain actionable.
- **Solution:** Validate before enqueueing and keep legacy invalid records in an editable action-required state.
- **Effort:** S
- **Depends on:** H-01

#### H-03 Offline reference cache is organisation-keyed, not user/scope-keyed
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/hooks/useFieldScopeCache.ts:24-29,41-48` keys programmes/beneficiaries by organisation and caps beneficiaries at 1,000; queue ownership instead checks user and organisation (`useOfflineSync.ts:45-51`).
- **Impact:** Same-organisation account changes can reuse another user's reference list; large caseloads are incomplete.
- **Benchmark:** Offline datasets preserve assignment scope and disclose coverage.
- **Solution:** Key by user, organisation and scope version; clear on account change; paginate assigned records and show completeness.
- **Effort:** M
- **Depends on:** none

#### H-04 Sensitive offline payloads lack application-layer encryption and retention enforcement
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** beneficiary/attachment/GPS/visit payloads at `src/lib/offlineStorage.ts:12-36`; direct IndexedDB write at `:76-82`.
- **Impact:** Browser-profile access can expose retained field data on shared devices; OS/device encryption was not assessed.
- **Benchmark:** Shared-device field systems minimise, expire and purge local sensitive data under a defined key/device policy.
- **Solution:** Minimise payloads, add retention/purge rules and consider encrypted payloads with a defensible recovery/key lifecycle.
- **Effort:** M
- **Depends on:** H-03

### I. Data collection and forms

#### I-01 Published custom forms have no reachable collection interface
- **Type:** Built but unreachable
- **Severity:** High
- **Evidence:** builder opening at `src/pages/FormBuilderList.tsx:86-99`; disabled preview at `FormBuilderEditor.tsx:235-242,330-353`; submissions read-only at `:245-259`; `SmartFormRenderer.tsx:42-99` has no mounting call site.
- **Impact:** Staff can author/publish but cannot perform the inspected author → collect → review workflow.
- **Benchmark:** Deployable forms with offline collection and reviewed submissions.
- **Solution:** Mount an active-form picker and collection route in Field Mode using cached schemas and the shared sync provider; enforce form access in a submission RPC.
- **Effort:** L
- **Depends on:** H-01

#### I-02 Beneficiary import lacks safe preflight and row-level recovery
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/components/beneficiary/BulkBeneficiaryUpload.tsx:54-58,92,101-102,126-156`; unknown types default to student, DOB is weakly validated, 50-row batches continue after errors, errors identify batches rather than rows, country is hardcoded at `:144`.
- **Impact:** Misclassification, partial imports and unsafe retries during onboarding.
- **Benchmark:** Mapping, preview, row validation, provenance and deterministic retry.
- **Solution:** Stage `import_jobs`/`import_rows`, validate through schema/RPC, return per-row outcomes and source keys, and retry only failed rows.
- **Effort:** M
- **Depends on:** none

#### I-03 KoboToolbox/ODK/XLSForm interoperability is advertised but not implemented
- **Type:** Missing feature
- **Severity:** Medium
- **Evidence:** only feature-flag/settings references were found (`src/hooks/useFeatureFlag.ts:5`; `src/components/settings/registry.ts:38`); repo search found no XLSForm/ODK/Kobo import implementation.
- **Impact:** Migration from common NGO collection tools remains manual and slows new-customer onboarding.
- **Benchmark:** Leading field-collection platforms support standards-based form/data interchange.
- **Solution:** Add a reviewed XLSForm/ODK import mapping into versioned `me_forms`/`me_form_fields`; add Kobo/ODK submission import only after the custom-form chain is safe.
- **Effort:** L
- **Depends on:** I-01, I-02

### J. Data quality and governance

#### J-01 Automated quality scanning covers only five templates
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `public.scan_data_quality` seeds/scans five beneficiary/consent/need templates (`supabase/migrations/20261108205004...:87-98`).
- **Impact:** Form validity, indicator outliers, required disaggregation and reporting completeness lack equivalent automated checks in this scanner.
- **Benchmark:** Quality controls span the full collection-to-results chain.
- **Solution:** Extend the existing rule registry with typed evaluators and preserve verified correction/recheck behaviour.
- **Effort:** M
- **Depends on:** none

#### J-02 Scheduled quality scans are not implemented
- **Type:** Missing feature
- **Severity:** Medium
- **Evidence:** manual RPC calls in `src/hooks/useDataQuality.ts:70-112`; repo search for data-quality cron/scheduling returned no implementation.
- **Impact:** Issue queues depend on someone remembering to run a scan.
- **Benchmark:** Scheduled, owned and auditable quality controls.
- **Solution:** Add an organisation-scoped schedule and audited scheduler invocation reusing the approved scan RPC and stable rule/record identity.
- **Effort:** M
- **Depends on:** J-01

### K. Analytics, reporting and exports

#### K-01 Financial analytics totals can be silently capped
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `supabase/functions/analytics-query/index.ts:856-880` uses `.limit(20000)` for current/previous/cumulative donation/allocation queries and totals returned rows without pagination.
- **Impact:** Large organisations can receive incomplete totals and comparisons.
- **Benchmark:** Complete, reconcilable aggregates independent of API row caps.
- **Solution:** Move filtered sums/groupings into authorised SQL RPCs or paginate completely and return completeness metadata.
- **Effort:** M
- **Depends on:** none

#### K-02 Scheduled Analytics report dialog is not mounted in the live builder
- **Type:** Built but unreachable
- **Severity:** Medium
- **Evidence:** subscription hook/dialog exist (`src/hooks/useAnalyticsSubscriptions.ts:32-61`; `src/components/analytics/ScheduleReportsDialog.tsx:45-47`), but no mounting call site was found; sender exists at `supabase/functions/send-analytics-snapshot/index.ts`.
- **Impact:** Users cannot rely on the visible Analytics workflow to schedule funder reporting.
- **Benchmark:** Reusable, scheduled, access-controlled report delivery.
- **Solution:** Mount scheduling in Analytics, verify recipient permission/suppression and test scheduler execution against the existing subscription/sender tables.
- **Effort:** M
- **Depends on:** K-01

### L. Communications

#### L-01 Campaign dispatch bypasses recipient preference/quiet-hour checks
- **Type:** Weakness
- **Severity:** High
- **Evidence:** preference gate requires `recipientUserId` (`supabase/functions/_shared/delivery.ts:199-209`); campaign call omits it (`supabase/functions/send-campaign/index.ts:79-86`).
- **Impact:** User-linked campaign recipients can be contacted contrary to channel preferences or quiet hours; external contacts lack equivalent suppression.
- **Benchmark:** Consent/suppression is enforced on every outbound path.
- **Solution:** Resolve and pass user IDs; add organisation/contact/channel suppression for non-users inside `deliver()` before provider dispatch.
- **Effort:** M
- **Depends on:** none

#### L-02 Provider acceptance is stored as delivered
- **Type:** Weakness
- **Severity:** High
- **Evidence:** shared delivery returns SENT after provider success (`delivery.ts:212-216`); campaign maps this to `delivered_count` (`send-campaign/index.ts:88-105`).
- **Impact:** Management/funder communication metrics overstate confirmed receipt.
- **Benchmark:** Separate queued, accepted, delivered, bounced and failed states.
- **Solution:** Keep accepted/sent separate and update delivered/bounced only from authenticated provider webhooks keyed by provider message ID.
- **Effort:** M
- **Depends on:** P-01 for callback-authentication pattern

### M. Access control

#### M-01 Scoped write policies check reach but not action permission
- **Type:** Weakness
- **Severity:** High
- **Evidence:** project/activity insert/update/delete at `supabase/migrations/20261124073919...:182-206`; `row_in_scope` at `:108-113`; authenticated writes granted in `20260617001137...:46`; beneficiary/household scope writes at `20261118104125...:164-179`.
- **Impact:** The cited policies do not enforce read-only/action distinctions even when record reach is correct. No live read-only mutation was attempted.
- **Benchmark:** Authorization combines operation permission and record scope server-side.
- **Solution:** Require membership AND action permission AND scope for every write; audit all permissive policies together and add direct-API negative tests.
- **Effort:** M
- **Depends on:** none

#### M-02 Share-link management is organisation-wide rather than beneficiary/permission scoped
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `share_links_org` grants ALL on organisation membership in `supabase/migrations/20260825225925...:155-164`; resolver beneficiary lookup lacks a local organisation equality check at `:213-219`.
- **Impact:** Scoped staff are not distinguished from authorised sharing managers by this policy; tenant matching relies on constraints not fully reconstructed.
- **Benchmark:** External sharing requires explicit permission and subject scope.
- **Solution:** Replace direct writes with a permission-checked sharing RPC using effective beneficiary visibility; validate beneficiary/link organisation and immutable subject/token fields; add resolver equality defence.
- **Effort:** M
- **Depends on:** M-01

#### M-03 A second client scope implementation diverges from SQL
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/hooks/useMyDataScope.ts:35-74` omits departments/start dates and adds project parent programmes; authoritative SQL differs at `20261124073919...:60-92`; consumer `SponsorshipMetrics.tsx:9-12,34-35`.
- **Impact:** Labels/metric filters can disagree with server scope; no server disclosure is claimed.
- **Benchmark:** One authoritative scope contract for records and presentation.
- **Solution:** Consume the server scope response and preserve project-vs-programme reach semantics.
- **Effort:** S
- **Depends on:** O-01

#### M-04 Future-dated lead assignments satisfy lead predicates
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `leads_program`/`leads_project` check end but not start dates (`20261124073919...:331-340`); scope helpers check both (`:64-87`).
- **Impact:** Future team leads may receive delegated management rights early.
- **Benchmark:** Consistent assignment-effective-date enforcement.
- **Solution:** Reuse the same active-date predicate in lead policies and test future/end-date boundaries.
- **Effort:** S
- **Depends on:** none

### N. Security, privacy and compliance

#### N-01 Generic consent can authorize an externally retrievable child photo/profile
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `get_shared_beneficiary_profile` accepts `photo_release` OR generic `consent_form`, excludes only expired status and falls back to `beneficiaries.consent_given` (`20260825225925...:221-235`); projection at `:237-285`.
- **Impact:** General/non-expired consent is treated as publication consent for identifiable child information.
- **Benchmark:** Purpose-specific, affirmative, unwithdrawn guardian/publication consent with minimum disclosure.
- **Solution:** Use one server-side publication-consent helper with purpose, affirmative status, expiry, withdrawal and guardian authority; remove generic fallback and minimise/review free text.
- **Effort:** M
- **Depends on:** M-02

#### N-02 `next_unique_slug` remains an authenticated definer with caller-selected table/org
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** database function source uses dynamic `EXECUTE format(... public.%I ... organization_id...)`; `pg_scanner` finding `lov_db_function_definer_executable_v1_da8b3a48b547e809` says authenticated can EXECUTE. `%I` quotes the identifier, so SQL injection is not asserted.
- **Impact:** Caller-selected organisation/table slug-existence inference and unnecessary privileged surface remain possible.
- **Benchmark:** Definer functions derive tenant/caller and whitelist permitted operations.
- **Solution:** Derive organisation from authenticated membership, whitelist allowed tables, or make the helper invoker/private and revoke client EXECUTE.
- **Effort:** M
- **Depends on:** none

#### N-03 Auth baseline still permits leaked passwords and long OTP expiry
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** current linter WARN 6/7 and scan `lov_db_auth_leaked_password_protection_v1`; hosted password/MFA/session policies were not otherwise inspected.
- **Impact:** Weak credential and email-token hygiene increase account-takeover risk.
- **Benchmark:** Leaked-password rejection and short OTP validity with enforced privileged MFA.
- **Solution:** Enable leaked-password protection, shorten OTP expiry and verify MFA/session enforcement through hosted Auth settings and negative tests.
- **Effort:** S
- **Depends on:** none

#### N-04 Storage buckets have no MIME allowlists; most lack size limits
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `storage.buckets` query: all ten `allowed_mime_types = NULL`; seven `file_size_limit = NULL`. Bucket-level flags do not prove application validation is absent.
- **Impact:** Oversized or unexpected content can reach storage if another validation layer misses it.
- **Benchmark:** Defence-in-depth type/size controls for sensitive uploads.
- **Solution:** Set per-bucket allowlists/limits, validate actual content server-side, retain private buckets and short-lived signed URLs.
- **Effort:** M
- **Depends on:** none

#### N-05 `org-logos` is publicly listable
- **Type:** Weakness
- **Severity:** Low
- **Evidence:** storage query `public = true`; scan `lov_db_storage_objects_owner_unbound_v1_cb821494af8c77b5`.
- **Impact:** Branding files are publicly enumerable; no child-photo exposure is implied.
- **Benchmark:** Public branding should contain only deliberate public assets with scoped writes.
- **Solution:** Keep only non-sensitive logos, verify scoped writes, or make the bucket private with short-lived signed branding URLs if public enumeration is unnecessary.
- **Effort:** S
- **Depends on:** none

#### N-06 Authenticated REST cache has no explicit account partition or logout purge
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `vite.config.ts:42-56` applies one 24-hour NetworkFirst cache to all Supabase REST URLs; logout implementation `src/hooks/useAuth.tsx:258-276` does not clear it.
- **Impact:** The configuration is unsafe to assume for shared/low-end devices; actual cross-account response reuse was not demonstrated and remains in Not verified.
- **Benchmark:** Sensitive API responses are not reused across authenticated identities.
- **Solution:** Prefer NetworkOnly for sensitive REST; otherwise partition by verified user/organisation and purge on logout/account change, with real service-worker tests.
- **Effort:** M
- **Depends on:** H-03

### O. Multi-tenancy and configurability

#### O-01 `my_scope` uses primary organisation rather than explicit active context
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `my_scope` resolves `get_user_organization_id(auth.uid())` (`20261124073919...:145-153`); helper selects `is_primary` (`20260115173903...:47-58`); client uses current organisation without validating the RPC organisation (`src/hooks/useStaffScope.ts:34-48`).
- **Impact:** Active UI and server scope can diverge if switching and primary membership are not synchronised; no live switch defect was demonstrated.
- **Benchmark:** Every tenant-scoped operation binds and validates explicit active organisation.
- **Solution:** Pass `_org_id`, validate membership server-side, require response/request organisation equality and invalidate all affected queries on switching.
- **Effort:** S
- **Depends on:** none

### P. Integrations and API

#### P-01 Payment callbacks trust submitted outcomes without visible origin verification
- **Type:** Weakness
- **Severity:** High
- **Evidence:** JWT verification disabled (`supabase/config.toml:48-49,66-67`); donation callback writes completed from submitted result (`supabase/functions/donation-callback/index.ts:8-43`); B2C callback does likewise (`mpesa-b2c-callback/index.ts:13-58`).
- **Impact:** A matching submitted reference can drive status changes in the checked-in handlers; deployed ingress/provider safeguards and forgery feasibility are unverified.
- **Benchmark:** Authenticated callbacks plus independent provider reconciliation and idempotent transitions.
- **Solution:** Add provider-supported origin controls, independently query/reconcile amount/reference/recipient before final ledger effects, and preserve immutable provider IDs.
- **Effort:** M
- **Depends on:** none

#### P-02 API-key and webhook controls are non-functional presentation
- **Type:** Built but unreachable
- **Severity:** Medium
- **Evidence:** `src/components/settings/IntegrationSettings.tsx:30-65`; “Generate Key” and “Add Webhook” buttons have no handlers, and access logs are static text.
- **Impact:** Administrators are offered integration controls that cannot perform the named operation.
- **Benchmark:** Scoped, hashed/revocable API credentials and signed, retriable event webhooks.
- **Solution:** Remove the misleading controls until implemented, or add organisation-scoped key/webhook tables, one-time secret display, hashed storage, permission-checked RPCs and signed delivery logs.
- **Effort:** M for removal/truthful state; L for full API/webhooks
- **Depends on:** M-01

#### P-03 QuickBooks, Google Workspace, Mailchimp and Power BI are explicitly not shipped
- **Type:** Missing feature
- **Severity:** Medium
- **Evidence:** `IntegrationSettings.tsx:81-86` lists them under `COMING_SOON`.
- **Impact:** Accounting and productivity workflows require manual export/import; this is not a defect if sales materials are accurate.
- **Benchmark:** Reliable accounting/portability integrations where customer demand justifies them.
- **Solution:** Validate demand first; implement one accounting export/mapping using the ledger and immutable FX rather than building all listed connectors.
- **Effort:** L
- **Depends on:** G-01, F-01

### Q. Performance and scale

#### Q-01 Beneficiary list downloads every matching row before paging
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/pages/Beneficiaries.tsx:202-234` sequentially fetches 1,000-row batches with `select('*')`; `src/hooks/usePagination.ts:39-50` slices the in-memory array.
- **Impact:** Memory, bandwidth and slow-3G cost grow with the whole organisation rather than the visible page.
- **Benchmark:** Server-driven search/filter/order/page and explicit projections.
- **Solution:** Move list queries/aggregates to scoped Supabase queries or RPCs with stable secondary ordering; keep export retrieval separate.
- **Effort:** L
- **Depends on:** M-01

#### Q-02 Every beneficiary realtime event can trigger a complete reload
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `Beneficiaries.tsx:163-175`.
- **Impact:** Active organisations amplify network and render load.
- **Benchmark:** Coalesced invalidation and active-page refreshes.
- **Solution:** Debounce/coalesce events and refetch only active page and aggregate queries.
- **Effort:** M
- **Depends on:** Q-01

#### Q-03 Programme filtering loads organisation-wide enrolment mappings and ignores query failure
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `Beneficiaries.tsx:258-275`.
- **Impact:** Extra full-org data transfer and incorrect filtering when the mapping read fails.
- **Benchmark:** Server-side predicates and checked errors.
- **Solution:** Filter through an authorised scoped query/RPC and check both query errors.
- **Effort:** M
- **Depends on:** Q-01, R-01

#### Q-04 Unread notification count only examines the latest 50
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/hooks/useCommunications.ts:15-31`.
- **Impact:** Older unread items are omitted from the badge/count.
- **Benchmark:** Counts are independent of list page size.
- **Solution:** Use a separate exact count query/RPC and retain the recent-item list.
- **Effort:** S
- **Depends on:** none

#### Q-05 Database indexing/permissive-policy debt is material
- **Type:** Weakness
- **Severity:** High
- **Evidence:** linter: 320 unindexed FKs and 135 multiple-permissive-policy findings; query: 36 of 169 `organization_id` columns lack an index covering that column.
- **Impact:** RLS evaluation, joins and tenant filters will degrade as records/staff grow.
- **Benchmark:** Measured query plans and indexes aligned to tenant/FK access paths.
- **Solution:** Prioritise actual high-volume query plans, add covering indexes and consolidate duplicate permissive policies without weakening authorization.
- **Effort:** L across the estate
- **Depends on:** M-01

### R. Engineering quality and reliability

#### R-01 Live queries can silently turn failures into empty state
- **Type:** Weakness
- **Severity:** High
- **Evidence:** announcements `src/components/DashboardLayout.tsx:55-66`; 98 exact `const { data } =` patterns in 56 files (75 specifically matched `await supabase` in the narrower scan). These counts are a review queue, not 98 confirmed defects; G-02/Q-03 are concrete examples.
- **Impact:** Users cannot distinguish empty data from service/permission failure.
- **Benchmark:** Checked errors, retryable states and no false success/empty financial state.
- **Solution:** Destructure/check errors, throw into React Query, surface toast/retry states and prioritise writes, finance, auth and exports.
- **Effort:** M for prioritised live paths; L for the whole review queue
- **Depends on:** none

#### R-02 Impersonation audit insertion ignores its result
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `DashboardLayout.tsx:39-47` uses `.then(() => {})` without checking the insertion result.
- **Impact:** Security-sensitive activity may lack its intended audit record.
- **Benchmark:** Server-guaranteed audit events for privileged impersonation.
- **Solution:** Move the audit guarantee into the privileged server transaction/RPC and surface failures.
- **Effort:** M
- **Depends on:** none

#### R-03 Compiler and unused-code safety nets are weakened
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `tsconfig.app.json:16-26`; `eslint.config.js:26` disables unused-variable checks.
- **Impact:** Entire classes of integration/refactor defects reach tests rather than static checks.
- **Benchmark:** Strict checks at security/data boundaries with incremental legacy remediation.
- **Solution:** Enable strictness incrementally, beginning with payments, permissions and data-write modules; do not rewrite unrelated files.
- **Effort:** L
- **Depends on:** none

#### R-04 Tests lack a package script and repository-visible CI gate
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `package.json:6-11` has no test script; Vitest config exists (`vitest.config.ts:7-11`); CI config search returned none. External CI is not ruled out.
- **Impact:** The 212 passing tests are not demonstrably enforced on every change.
- **Benchmark:** Repeatable local and CI test/typecheck/security gates.
- **Solution:** Add a test script and CI workflow running focused unit/integration checks, dependency audit and migration/policy tests.
- **Effort:** S for script; M for CI/database fixtures
- **Depends on:** none

#### R-05 Route-protection tests duplicate logic instead of exercising shipped wiring
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/test/routeProtection.test.ts:5-41`.
- **Impact:** Tests can pass while actual guard/context/route integration regresses.
- **Benchmark:** Integration tests exercise the real authorization components and denial paths.
- **Solution:** Render the actual guards/App routes with representative permission/session contexts and direct API tests.
- **Effort:** M
- **Depends on:** R-04

#### R-06 Dependency advisories include direct runtime packages
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `bun audit` 7 December: 32 advisories (3 critical/8 high), including direct `xlsx`, DOMPurify, React Router, Vite and Vitest findings.
- **Impact:** Malicious imports/documents, routing and development infrastructure carry known-risk dependencies; critical dev-tool findings are not represented as production remote exploits.
- **Benchmark:** Supported dependencies with triaged advisories and regression evidence.
- **Solution:** Upgrade patch/minor versions where compatible; replace or source a supported SheetJS release for high `xlsx` findings; separate runtime from dev-only risk and rerun all exports/auth/routing tests.
- **Effort:** M; potentially L if router/export migrations are required
- **Depends on:** R-04

#### R-07 Dead/orphan implementations increase maintenance ambiguity
- **Type:** Weakness
- **Severity:** Low
- **Evidence:** `Documents.tsx`, `VolunteerManagement.tsx`, `AppSidebar.tsx`, `PlanLimitReached.tsx`, `ExecutiveSummaryPanel.tsx` and other import-graph orphans identified above.
- **Impact:** Reviewers and developers can fix or reuse the wrong implementation.
- **Benchmark:** Deliberate retired/incomplete feature classification.
- **Solution:** Classify each as retired, incomplete or awaiting integration; remove only confirmed unused source after checking references, never business records.
- **Effort:** M
- **Depends on:** none

### S. UI and visual design

#### S-01 Styling still bypasses semantic tokens in substantial areas
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** 548 hex literals in 37 source files (467 outside `src/index.css`) and 18 numeric Tailwind palette utilities in five files; token foundation at `src/index.css:26-64`; example `RoleIndicatorSystem.tsx:63`.
- **Impact:** Organisation themes/dark mode can become inconsistent; counts include intentional charts/maps/comments and are not all defects.
- **Benchmark:** Semantic, role-aware styling with intentional exceptions.
- **Solution:** Audit by purpose and migrate component brand/status literals to existing semantic tokens while preserving deliberate visualisation palettes.
- **Effort:** M
- **Depends on:** none

#### S-02 Dense navigation uses very small secondary text
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `WorkspaceSidebar.tsx:316,339-351` uses 10px uppercase group labels and 11px secondary branding.
- **Impact:** Readability at mobile widths, zoom and for low-vision users may suffer; rendered contrast was not measured.
- **Benchmark:** Legible hierarchy under 200% zoom and mobile density.
- **Solution:** Increase secondary text, simplify grouping and verify zoom/mobile contrast in both themes.
- **Effort:** S
- **Depends on:** none

#### S-03 Native confirmation dialogs remain in 23 locations
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** bare `confirm(` count 23; examples `FormBuilderList.tsx:106`, `FormBuilderEditor.tsx:197`, `DynamicProgramPage.tsx:315`.
- **Impact:** Inconsistent destructive-action context, pending states and mobile/accessibility behaviour.
- **Benchmark:** Contextual, keyboard-safe confirmation with clear irreversible consequences.
- **Solution:** Replace with the existing Radix AlertDialog pattern, action-specific labels and checked pending/error states.
- **Effort:** M
- **Depends on:** none

### T. UX and accessibility

#### T-01 Four pagination icon buttons lack accessible names
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/components/workspace/PaginationControls.tsx:85-89,114-118`; shared Button adds no automatic name (`src/components/ui/button.tsx:47-55`).
- **Impact:** Screen-reader users cannot reliably identify first/previous/next/last actions.
- **Benchmark:** WCAG 2.1 AA accessible names for controls.
- **Solution:** Add localised aria-labels and accessible-name tests; triage the separate 155 structural candidates before claiming more violations.
- **Effort:** S
- **Depends on:** none

#### T-02 Collapsed navigation links lack explicit persistent names
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `WorkspaceSidebar.tsx:55-82` removes item text when collapsed; tooltip presence is not a robust accessible-name contract.
- **Impact:** Screen-reader navigation can become ambiguous in collapsed mode.
- **Benchmark:** Every navigation link retains a programmatic name.
- **Solution:** Add `aria-label={item.title}`, mark decorative icons hidden and test collapsed/expanded keyboard navigation.
- **Effort:** S
- **Depends on:** none

#### T-03 Query-string menu destinations cannot match pathname-only active logic
- **Type:** Weakness
- **Severity:** Low
- **Evidence:** active matching at `WorkspaceSidebar.tsx:99,117`; query destinations at `:142,154,245-246`.
- **Impact:** Users lose the visual active indicator for households/logframe links.
- **Benchmark:** Deterministic navigation state including destination semantics.
- **Solution:** Compare parsed pathname/search separately and use the direct `/households` route where available.
- **Effort:** S
- **Depends on:** C-01

#### T-04 Kiswahili localisation is absent
- **Type:** Missing feature
- **Severity:** High
- **Evidence:** hardcoded English menus/legal content (`WorkspaceSidebar.tsx:133-206`; `src/pages/Legal.tsx:18-55`); search found no localisation framework in `src`, `index.html` or `package.json`; 6,458 literal JSX text nodes are a workload indicator, not an exact translation count.
- **Impact:** The stated primary-market language requirement is unmet, especially for field users.
- **Benchmark:** Reviewed English/Kiswahili catalogues, locale formatting and translated errors/destructive actions.
- **Solution:** Add translation catalogues within React; begin with auth, field capture, sync/errors and confirmations, then expand by workflow with Kiswahili reviewer acceptance.
- **Effort:** L
- **Depends on:** none

### U. AI features

#### U-01 AI endpoints accept arbitrary organisation IDs without endpoint user authorization
- **Type:** Weakness
- **Severity:** Critical
- **Evidence:** JWT verification disabled (`supabase/config.toml:15-16,27-28`); `ai-insights/index.ts:14-25,45-68` and `ai-smart-insights/index.ts:14-24,39-56` accept `organizationId`, create service-role clients and read that tenant; UI sends publishable key, not user access token (`src/pages/AIInsights.tsx:49-57`).
- **Impact:** The checked-in implementation permits organisation-data retrieval and paid AI use without authenticating/authorising the endpoint caller. Deployment parity/internet exploitation was not tested.
- **Benchmark:** AI runs as the calling user through RLS with organisation, permission and assignment scope enforced server-side.
- **Solution:** Pass the session JWT, call `auth.getUser()`, enforce membership/AI permission/scope, use a user-scoped client/RLS and revoke unauthorised service-role reads.
- **Effort:** M
- **Depends on:** none

#### U-02 Smart Insights sends identifiable sensitive child data to an external AI gateway
- **Type:** Weakness
- **Severity:** Critical
- **Evidence:** payload includes beneficiary ID, name, location, special needs, HIV status, DOB, institution, academic data and risk (`ai-smart-insights/index.ts:112-136`); external request at `:258-271`.
- **Impact:** Sensitive child data crosses the application boundary with a payload broader than necessary for organisation-level insight; provider retention/contract terms are unverified.
- **Benchmark:** Aggregate-first, purpose-limited, minimised AI context with explicit governance and auditable human review.
- **Solution:** Remove direct identifiers/health/exact DOB, use authorised aggregate RPCs, gate exceptional person-level analysis behind explicit permission/policy and document provider safeguards.
- **Effort:** M
- **Depends on:** U-01

### V. Commercial readiness

#### V-01 Donation initiation returns success for pledges and failed payment initiation
- **Type:** Weakness
- **Severity:** Critical
- **Evidence:** `supabase/functions/donation-init/index.ts:54-76,90-105,139-142`; pending row is created before provider execution; missing credentials/auth failure and failed STK return `success: true`. Stripe/PayPal are explicit stubs (`src/lib/paymentAdapters.ts:28-40`).
- **Impact:** Donor/UI/reporting can confuse pledge, initiation and payment; failed acquisition can look successful and donations can be lost operationally.
- **Benchmark:** Distinct pledge_recorded, payment_initiated, payment_failed and paid states with reconciliation.
- **Solution:** Model truthful states and response codes/messages, never label failed initiation as payment success, and reconcile only provider-confirmed receipts.
- **Effort:** M
- **Depends on:** P-01

#### V-02 Public campaign read failure collapses into “Campaign not found”
- **Type:** Weakness
- **Severity:** Medium
- **Evidence:** `src/pages/PublicDonationPage.tsx:21-41,97-115`.
- **Impact:** Network/service failures look like invalid campaigns, suppressing retry and donor trust.
- **Benchmark:** Distinguish missing/closed campaigns from temporary service failure.
- **Solution:** Check the query error separately and render retryable service-unavailable versus closed/missing states.
- **Effort:** S
- **Depends on:** R-01

#### V-03 Legal assurances are not backed by a complete customer-ready evidence pack
- **Type:** Weakness
- **Severity:** High
- **Evidence:** `src/pages/Legal.tsx:27-39,54-55` makes privacy assurances and defers availability/support/retention to subscription agreements; no reviewed DPA, subprocessor/retention evidence or restore/incident proof was supplied in this audit.
- **Impact:** A second paying customer cannot complete procurement solely from the current product evidence; this is not a legal conclusion of non-compliance.
- **Benchmark:** Reviewed terms, privacy/DPA, retention/subprocessors, support/status, security evidence and tested operational commitments.
- **Solution:** Privacy/legal-owner review; align every public assurance with deployed controls and provide contractual/operational evidence before procurement claims.
- **Effort:** M
- **Depends on:** U-01, U-02, N-01, N-06

## 6. MISSING FEATURES — CONSOLIDATED

| Finding | Missing feature | Dimension | Why it matters | Benchmark reference | Effort | Priority |
|---|---|---|---|---|---|---|
| C-02 | Versioned custom-form-to-results measurement mapping | C | Preserves evidence lineage into approved results | Leading M&E/results workflows | L | NEXT |
| D-03 | Structural incident-beneficiary/case referral links | D | Traceable safeguarding escalation | Leading case/safeguarding workflows | M | NEXT |
| F-03 | Donor retention, LYBUNT/SYBUNT, lapsed segments and moves management | F | Retains donors and recurring revenue | Leading donor CRMs | M | NEXT |
| F-04 | KRA-compliant tax-exemption receipts | F | Kenyan finance/donor requirement | Kenya-ready donor receipting | M | NEXT |
| I-03 | Kobo/ODK/XLSForm interoperability | I | New-customer migration and field interoperability | KoboToolbox/ODK-class workflows | L | NEXT |
| J-02 | Scheduled data-quality scans | J | Issues appear without manual remembering | Leading governance operations | M | NEXT |
| P-03 | Accounting/productivity connectors (choose one by demand) | P | Reduces manual finance/export work | Accounting/portability integrations | L | LATER |
| T-04 | English/Kiswahili localisation | T | Explicit Kenya field-user requirement | Kenya-ready field systems | L | NEXT |

Other benchmark capabilities are listed in **Not verified** where the review could not prove presence or absence; they are not silently converted into missing-feature claims.

## 7. ROADMAP

NOW contains the Critical release blockers and the High items most likely to expose child data, misstate money, lose field evidence or invalidate access control. Remaining High work is explicitly scheduled NEXT rather than presented as a realistic two-week fix for one person.

### NOW (next 2 weeks)

1. **Close AI tenant authorization and minimise payloads** — U-01, U-02.
2. **Make offline sync truthful and idempotent** — H-01, H-02.
3. **Isolate field and REST caches on shared devices** — H-03, N-06.
4. **Correct grant expenditure attribution and failure states** — G-01, G-02.
5. **Authenticate/reconcile payment callbacks and make initiation states truthful** — P-01, V-01.
6. **Enforce action permission plus record scope on writes** — M-01.
7. **Constrain external share management and publication consent** — M-02, N-01.
8. **Enforce need-to-know safeguarding incident access** — D-02.
9. **Rebuild sponsorship coverage from relationships and dated money** — E-01, E-02.
10. **Repair case and logframe navigation** — D-01, C-01.
11. **Stop adding mixed-currency activity totals** — B-01.
12. **Restore accessible navigation names/state** — T-01, T-02, T-03.
13. **Triage and upgrade vulnerable dependencies** — R-06.
14. **Align legal/procurement claims with verified controls** — V-03.

### NEXT (next 2 months)

- Canonical donor identity, immutable designations, retention and KRA receipts — F-01–F-04.
- Safe import, mounted custom-form collection, Kobo/ODK migration and form-results lineage — I-01–I-03, C-02.
- Uncapped financial aggregates and reachable scheduled reports — K-01, K-02.
- Campaign suppression and honest delivery states — L-01, L-02.
- Server-driven beneficiary lists, realtime/query efficiency, unread counts and indexing — Q-01–Q-05.
- Checked live errors, server audit guarantees, real guard integration tests and CI — R-01–R-05.
- Offline encryption/retention, active-organisation binding and scope drift/date corrections — H-04, O-01, M-03, M-04.
- Storage/auth hardening and truthful public campaign failure — N-02–N-05, V-02.
- Incident-case linking, expanded/scheduled quality rules and Kiswahili rollout — D-03, J-01, J-02, T-04.
- Import durability and duplicate-intake dispositions — A-01, A-02, I-02.

### LATER

- One customer-driven accounting connector rather than every listed integration — P-03.
- Full token cleanup, native-dialog replacement and orphan classification after higher-risk work — S-01, S-03, R-07.
- Broader form interoperability and new AI use cases only after their evidence/security chains are safe.
- New visualisations or dashboard density only after financial/offline truth and slow-device performance are demonstrated.

### DO NOT BUILD

- **A Next.js rewrite, second backend or native mobile app:** excluded by the product plan and unnecessary for these fixes.
- **Free-text natural-language queries over the raw schema:** preserve user-scoped RLS and purpose-built aggregate interfaces.
- **Household-level vulnerability pins:** retain sub-county aggregation and minimum-cell suppression.
- **A replacement 108-permission model:** close policy/action gaps in the existing model.
- **More AI insights before U-01/U-02:** additional output quality cannot compensate for tenant and sensitive-data exposure.
- **Stripe/PayPal claims before real integrations:** the current stubs are not payment capabilities; make M-Pesa truthful first.
- **A parallel donor, case, offline or results module:** extend the existing tables, hooks and RPCs rather than duplicating sources of truth.

## 8. READY-TO-PASTE PROMPTS

Each prompt is independent, starts with the required guardrails and is scoped to one change chain. No prompt has been run.

### NOW-1 — AI tenant authorization and data minimisation

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY findings U-01 and U-02 in docs/audits/ApexOS_Benchmark_Review_2026-12.md. Inventory both AI functions and all callers first. Require the signed-in user's JWT, verify with auth.getUser(), enforce organisation membership, AI permission and assigned scope, and read through a user-scoped client/RLS rather than arbitrary caller-selected service-role tenant reads. Make Smart Insights aggregate-first; remove names, beneficiary IDs, exact DOB, HIV status and unnecessary identifiers from provider payloads. Preserve the existing AI route and reviewable UI. Label generated output and prevent unverified person-level claims from reaching donor content.

VERIFY
- Direct calls without a session, with another organisation ID and as an unauthorised Umazi member are denied.
- Authorised scoped users receive only their permitted aggregate context; provider payload inspection contains no direct identifiers or health fields.
- Existing authorised AI insight flow and its error states still work.
NOT DONE
- List every unverified deployment, provider-retention, contractual, role or cross-organisation check.
```

### NOW-2 — Offline sync truth and idempotency

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY H-01 and H-02 using the existing OfflineSyncProvider, queue and record tables. Add an organisation-scoped client_submission_id and idempotent server submission RPCs where needed. A duplicate/conflict or missing project_id must never become synced unless the server actually persisted the intended operation. Keep unresolved records actionable and make reapply/discard explicit. Preserve queue user/organisation isolation, backoff and one upload lock.

VERIFY
- Replay the same queued submission twice and prove one server record.
- Force duplicate/conflict and missing-project paths; neither increments success nor disappears.
- Reapply a resolved conflict and read it back as H2HO non-admin and Umazi; invalid records remain editable.
NOT DONE
- List every untested record type, device/browser, offline retry and second-organisation check.
```

### NOW-3 — Shared-device cache isolation

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY H-03 and N-06. Key offline reference caches by user, organisation and scope version; clear them on account changes and page the assigned caseload with visible completeness. Prefer NetworkOnly for sensitive Supabase REST responses. If any API caching remains, prove identity/organisation partitioning and purge it on logout/switch. Do not disable the installable app shell or public static caching.

VERIFY
- On one browser profile, user A's records cannot appear after switching to same-organisation user B or Umazi.
- Logout, offline restart, five-second network fallback and storage purge are tested at 390px.
- Caseloads over 1,000 show complete paginated coverage or an explicit incomplete state.
NOT DONE
- List every unverified service-worker/browser/device and cross-account condition.
```

### NOW-4 — Grant attribution

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY G-01 and G-02. Preserve all expenses and financial history. Add organisation-scoped expense_grant_allocations with NUMERIC amount, currency and reporting period; support split lines and transactionally prevent allocations exceeding the eligible posted expense. Compute grant utilisation through an authorised SQL view/RPC, never by loading all programme expenses into every grant. Check every query error and show unavailable rather than zero.

VERIFY
- Two grants sharing one programme never count the same expense twice.
- Out-of-period/unapproved expenses are excluded; split allocations and currencies reconcile exactly.
- Forced read failure shows an error; H2HO non-admin and Umazi cannot read or write another tenant's allocations.
NOT DONE
- List every historical-data, FX, approval and live funder-report check not completed.
```

### NOW-5 — Payment callback and donation-state truth

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY P-01 and V-01 across donation-init, donation-callback and mpesa-b2c-callback. Inventory current M-Pesa provider capabilities first. Add provider-supported callback origin controls and independently reconcile reference, amount and recipient before final status/ledger effects. Use shared status constants and idempotent transitions. Separate pledge_recorded, payment_initiated, payment_failed and paid; missing credentials or STK failure must not return payment success. Keep handled errors compatible with UI toasts.

VERIFY
- Forged/replayed/mismatched callbacks cannot complete a donation or transfer.
- Missing credentials, provider auth failure and failed STK display truthful non-paid states.
- Valid sandbox completion is applied once, and unmatched payments remain visible for reconciliation.
NOT DONE
- List every provider, production credential, settlement, ingress and live-money test not performed.
```

### NOW-6 — Action-plus-scope write authorization

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY M-01. Inventory every permissive policy applying to the cited projects, activities, beneficiaries and households writes before replacing any. Require organisation membership, the specific create/update/delete permission and effective record scope. Preserve admin/super-admin and creator exceptions intentionally; do not add a restrictive-looking policy beside a broad permissive one. Keep field/project assignment semantics unchanged.

VERIFY
- Direct API tests show readonly viewers cannot mutate reachable rows.
- Assigned non-admins can perform only granted actions on in-scope rows; sibling project/programme and Umazi rows are denied.
- Admin and legitimate field/project writes still succeed and return checked IDs.
NOT DONE
- List every record type, legacy role, live session and cross-organisation path not exercised.
```

### NOW-7 — External sharing and publication consent

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY M-02 and N-01 in the existing beneficiary_share_links/consent/public-profile flow. Replace broad direct link writes with an explicit sharing-permission RPC that checks effective beneficiary visibility and matching tenant. Make token/subject/organisation immutable and enforce expiry/revocation. Replace generic consent fallback with affirmative purpose-specific publication consent, withdrawal/expiry and guardian authority; minimise the public projection and review free text. Preserve existing valid links without broadening access.

VERIFY
- Scoped staff without sharing permission cannot create/edit/revoke links.
- Cross-organisation beneficiary/link mismatches fail; expired, withdrawn, revoked and generic-consent-only profiles/photos are denied.
- Valid sponsor/public links expose only approved fields; Umazi and non-admin negative tests pass.
NOT DONE
- List every existing-link remediation, legal consent review, public token and live-storage check not completed.
```

### NOW-8 — Safeguarding need-to-know access

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY D-02. Preserve all incident records. Add organisation-scoped incident access membership/assigned-investigator rules and an explicit elevated safeguarding permission so is_confidential changes actual RLS visibility. Align the dashboard labels and queries with the policy; do not expose incident content through shared summaries, donors or exports.

VERIFY
- An ordinary safeguarding viewer cannot read an unassigned confidential incident.
- Assigned investigator and elevated safeguarding roles see only intended records; anonymous/Umazi/direct API reads fail.
- Existing non-confidential workflows and audit history still work.
NOT DONE
- List every legacy incident assignment/migration and live non-admin or export test not completed.
```

### NOW-9 — Sponsorship coverage truth

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY E-01 and E-02 in the existing sponsorship dashboard. Use sponsor_relationships for active enrolment/relationship status and dated received donations/allocations for period funding. Keep committed versus received versus allocated separate, retain allocation-time FX, and count distinct active relationship/package pairs. Do not treat historical beneficiary_donors payment size as current relationship status.

VERIFY
- An old payment does not create current coverage; multiple current contributions aggregate once with disclosed FX.
- Package totals equal distinct active relationships; empty money stores show unknown/zero only when queries succeeded.
- H2HO non-admin scope and Umazi isolation pass; the 532 existing active relationships are preserved.
NOT DONE
- List every legacy-row reconciliation, live donor-facing display and financial-period check not completed.
```

### NOW-10 — Case and logframe navigation

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY C-01 and D-01. Add the existing Cases route to the live WorkspaceSidebar with the same permission/scope rules as its route. Make Logframe & ToC reach a real existing results-chain view or mount the intended tab; do not build a duplicate logframe module. Correct only the related active navigation matching.

VERIFY
- Authorised H2HO and Umazi non-admins can discover Cases and open the intended register.
- Logframe & ToC no longer falls back to overview; unauthorised menu/route access remains denied.
- Keyboard, collapsed and 390px navigation retain correct labels and active state.
NOT DONE
- List every role/theme/mobile and contextual-navigation path not exercised.
```

### NOW-11 — Activity currency totals

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY B-01 in ActivityDetail and any directly shared activity-total helper. Group disbursement totals by currency immediately. If a single organisation-currency total is shown, capture NUMERIC converted amount, FX rate, source and valuation date at entry; otherwise do not show a converted grand total. Preserve every existing disbursement value.

VERIFY
- KES 100 plus USD 100 never displays as a bare total of 200.
- Grouped totals and any converted total reconcile to stored amounts/rates; failed reads do not show zero.
- Existing activity records render for scoped non-admin and Umazi without cross-tenant data.
NOT DONE
- List every export, historical-FX and live mixed-currency check not completed.
```

### NOW-12 — Accessible navigation names and state

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY T-01, T-02 and T-03. Add explicit accessible names to the four PaginationControls actions and collapsed WorkspaceSidebar links, hide decorative icons, and make active matching parse pathname/search correctly. Use shared labels ready for later translation; do not redesign navigation.

VERIFY
- Automated accessible-name assertions cover all four pagination actions and collapsed links.
- Keyboard/screen-reader checks identify every control; household/logframe active states match their destinations.
- 390px, expanded/collapsed and reduced-motion navigation still works for non-admin users.
NOT DONE
- List every untested screen reader, theme, zoom and remaining icon-button candidate.
```

### NOW-13 — Dependency advisory remediation

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY R-06. Reproduce the audit and classify runtime versus development findings. Upgrade compatible patches first; address direct xlsx/DOMPurify/React Router risks with supported versions or a narrowly scoped replacement, without rewriting the stack. Do not claim critical dev-tool advisories are internet-exploitable production flaws. Keep exports, sanitisation, routing and test behaviour intact.

VERIFY
- A fresh dependency audit lists remaining advisories with exact versions and accepted-risk rationale.
- Malicious/ordinary spreadsheet imports and structured exports, sanitised content, routing and all existing tests pass.
- Production dependency output contains no unaddressed high/critical runtime advisory, or the report names the blocker precisely.
NOT DONE
- List every unresolved advisory, major migration, browser and malicious-file check not completed.
```

### NOW-14 — Legal and procurement evidence alignment

```text
STANDING GUARDRAILS
- Never write `const { data } = await supabase...`. Always destructure and check `error`, and surface it to the user with a toast.
- Never compare status/enum strings directly. Use shared exported constants and lowercase both sides.
- Every migration ends with: NOTIFY pgrst, 'reload schema';
- Replacements DELETE the old file/function/policy. Never stub, never hide behind `{false && ...}`, never leave a "legacy" copy.
- Storage buckets stay PRIVATE. Reads go through short-lived signed URLs, never getPublicUrl.
- New SECURITY DEFINER functions derive the caller from auth.uid(), never trust a user id argument, and revoke EXECUTE from PUBLIC and anon.
- Test as a SECOND organisation (Umazi Foundation) and as a NON-ADMIN member, not just as the H2HO owner.
- Do not refactor, rename, or "tidy" anything not asked for.
- End the response with a section titled "NOT DONE" listing every requirement not fully implemented, and why.

TASK
Fix ONLY V-03. With the privacy/legal owner, compare every statement in Legal.tsx and customer-facing material with deployed controls. Produce a processing/purpose inventory and evidence pack for Kenya DPA/ODPC children's-data obligations, lawful basis/guardian authority, retention/deletion, subject requests, breach response, hosting/subprocessors/transfers, support/availability, backups and tested restore. Remove or qualify unsupported assurances; do not claim legal compliance from software controls alone. Keep terms/privacy routes and organisation settings intact.

VERIFY
- A named reviewer signs off every published assurance against dated technical/contractual evidence.
- A second-customer procurement checklist includes DPA/terms/privacy, retention/subprocessors, support/status and restore/incident evidence.
- Product screenshots and legal text contain no unsupported compliance, uptime or security guarantee.
NOT DONE
- List every legal review, operational drill, contractual document and organisational approval still required.
```

## 9. NOT VERIFIED

### Live roles, deployment and exploitability

- Every requested live role walkthrough in Heart to Heart and Umazi; actual rendered navigation per role; 390px field journey; click/screen counts for the five frequent jobs; direct API/Edge negative tests as each role.
- Whether the deployed database and Edge Functions exactly match the reviewed migrations/source. Source findings U-01/U-02, M-01/M-02, P-01 and H-01/H-02 were not exploited against production.
- Real signup, confirmation, invitation acceptance, last-admin concurrency, role assignment/offboarding and organisation switching.
- Successful cross-tenant share-link creation despite missing local resolver equality; independent constraints/triggers were not exhaustively reconstructed.
- Actual cross-account service-worker response reuse, IndexedDB access, offline cold start, storage eviction, OS/device encryption and logout cleanup.
- Real M-Pesa callback forgery feasibility, deployed ingress controls, provider-supported verification, production credentials, settlement and unmatched-payment operations.

### Product and operational assurance

- End-to-end recurring payment execution, failed-payment recovery, campaign settlement, bank reconciliation, accounting period locking/reversals and complete double-entry accounting. No absence claim is made beyond the specifically cited findings.
- Full sponsor letter/review workflow quality, sponsor-change/alumni journeys and donor-facing consent withdrawal; correspondence tables/hooks exist, but no real correspondence rows or live journey were available.
- XLSForm/ODK/Kobo runtime interoperability beyond the confirmed absence of an implementation in the searched source; no external/custom plugin environment was inspected.
- Form skip logic, repeat groups and complete form-version migration behaviour; guided migration beyond the cited beneficiary import; comprehensive import rollback.
- Scheduled Analytics sender execution and provider delivery even though subscriptions/dialog/sender source exist; external scheduler configuration was not inspected.
- WhatsApp/SMS/email provider credentials and actual delivery. The code honestly reports missing WhatsApp credentials, but hosted secrets were not read. Inbound-provider behaviour and opt-out operations were not exercised.
- Indicator calculation from operational live data: the query returned zero `indicator_values` and zero `me_form_submissions`. Approved snapshot correctness was verified in source/tests, not with a real approved period.
- Data-subject request fulfilment, retention/deletion across backups/offline devices, breach-response operations, DPIA approval, ODPC registration applicability, guardian-authority verification, hosting regions, subprocessors and cross-border contractual safeguards. These require operational/legal evidence; ApexOS is not declared compliant or non-compliant.
- Hosted MFA assurance levels, server-side session timeout, password policy beyond the scanner/linter findings, backups and tested restore, incident response, production monitoring, status/SLA and external CI.
- AI provider retention/residency/contractual protections, output accuracy, human review practice and whether generated claims have reached donors. The source payload/authorization defects are confirmed independently.

### Scale, UI and accessibility

- Behaviour at 10,000 beneficiaries/50 staff, production query plans, concurrent users, memory, bundle sizes, Web Vitals, slow 3G and low-end Android performance. Index/linter and source-cap findings are confirmed; measured capacity is not.
- Rendered visual quality, dark/light contrast, 200% zoom, complete keyboard/screen-reader audit and Kiswahili acceptance. The 155 unnamed-icon-button results are candidates, not confirmed violations beyond T-01/T-02.
- Service failure and success states across every route; the 98 data-only destructuring patterns are a review queue, not 98 established user-facing bugs.
- External support channels, billing enforcement, plan limits, tenant self-service and production payment operations. Their absence is not inferred from this source review.

---

**Audit closure:** One report created at `docs/audits/ApexOS_Benchmark_Review_2026-12.md`. No implementation was started.