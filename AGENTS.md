# Project rules

- Organisation and invitation signup completion runs through the shared authenticated completion helper after session establishment; invitations use token-and-email-bound server assignment and safe previews, never browser-written roles.
- Allocation entry points authenticate before dispatch and validate every referenced donor, intent and target against the source organisation, including calls using server privileges; this prevents bypassing RPC containment via the edge URL.

- Beneficiary custom fields reuse the existing sector step and config; settings validate names and labels against shared core-field rules, and exports read education from core columns to avoid duplicate sources of truth.

- Team lists read assignment rows separately from staff names (existing organisation staff RPC), and end-date removals with checked returned IDs; profile embeds must not assume optional profile columns, and field project assignments must not imply sibling-project access.

- Vulnerability maps aggregate distinct active people server-side under explicit permission and assigned scope; public RPCs suppress unsafe partitions and the edge allowlist adds administrative centroids only, never person GPS or sensitive assessment content. Cold-zone settings reuse org_settings and audited server writes.

- Reporting obligations use anchored cadence periods and live M&E existence checks, with server-scoped ledger/team RPCs; reminders reuse source tasks, audit_logs and deliver() with one obligation-period key so retries preserve history without duplicate sends.

- Offline sync has one app-level provider and a synchronous upload lock; all consumers share state and timers, and queue reads/uploads remain scoped to the current organisation and user to prevent duplicate uploads and cross-account exposure.

- Compliance tray and dashboard alerts share the settings query and expiry helper; this keeps saved certificate dates and urgency thresholds consistent without storing duplicate notifications.

- Role catalogues scope to the current organisation, prefer local system roles over global templates, and collapse only identical system permission sets; preserve distinct grants and stored assignments to avoid accidental access changes.
- New-assignment dropdowns offer one standard role per name, selecting the fewest-grant version deterministically; full role catalogues retain distinct permission versions and existing assignments remain unchanged.

- Every settings/config UPDATE or UPSERT appends `.select('id')` and passes the result through `ensureWritten` (src/lib/settingsWrite.ts) — RLS-filtered updates return no error and 0 rows, which otherwise shows "Saved" then reverts.
- Settings forms read saved values from the table that stores them (e.g. `organizations`), never from `currentOrganization`, which only carries id/name/slug/role.
- Care-arrangement values are compared only through `src/lib/careArrangement.ts` constants/helpers — no raw string literals.
- Family-status selectors, composition fields and reports use `src/lib/familyStatus.ts`; custom options extend existing org configuration, and selection changes retain hidden data and guardian links because composition is not care responsibility.
- Admin account recovery for members (confirmation status, resend, admin-confirm) goes through the `member-account-actions` edge function, which verifies org owner/admin or super admin server-side.
- Vulnerability assessments are append-only versions saved through the permission-checked transaction RPC; shared panels support beneficiary, household and entity subjects, and database triggers derive safe summaries and the existing waitlist priority.
- Health/safeguarding assessment content must stay out of shared summaries, donor queries and exports; assessment panels are print-hidden and sensitive access uses the life-event server helper.
- Role scoping is enforced server-side: `beneficiaries`/`households` RLS restricts program-manager-only and field-staff-only users (field_officer/data_entry/staff_member) to assigned programmes/projects via the DB helpers; `src/lib/rbacRoles.ts` mirrors the SQL role lists — change both together. Org-elevated and unassigned org members keep full org access; programme managers see other programmes via `get_program_aggregate` (minimum cell size 5).
- Departing staff access ends through the `revoke_staff_access` RPC (HR "End access"); it deactivates roles, ends team memberships and reassigns pending approvals — never delete historical records.
- Keep cases (ongoing situations) distinct from tasks (actions), extending `beneficiary_cases` and `staff_tasks`; enforce assignment scope in database policies, deduplicate source tasks by organisation/event/source record, reuse `notifications` and `audit_logs`, and never change need status from task completion.
- Donor access uses active account membership roles (app_private.donor_allowed; mirrored in src/lib/donorTeam.ts — change both) plus active sponsor relationships, never names or donor_accounts.user_id; team changes, invitations and activity go only through the app_private RPCs; receipts attach to relationships, and private photo policies require exact consented sponsored objects.
- Donor readers use shared live query invalidation; distinguish recorded sponsorship funding from received donations and allocations, use immutable allocation FX snapshots, and route requests through existing visit_requests with donor-safe approved projections so internal notes never leak.
- Results use the existing indicator/logframe catalogue and shared direction-aware calculation helpers; approved period snapshots are append-only and server-computed, while donor results use permission-checked approved projections to preserve reporting truth.
- Data quality extends existing flags and fuzzy matching through approved template RPCs; rule/record uniqueness and correction rechecks enforce truth, while merge manifests preserve link IDs and block unsupported immutable history.
- Analytics exports consume the same permission-checked aggregate report model as charts; server-side small-cell and complementary suppression run before serialization, and prepared files preserve user activation for downloads.
- Every outbound email/WhatsApp/SMS goes through `supabase/functions/_shared/delivery.ts` `deliver()` with a stable idempotency key; it logs to `message_deliveries`, blocks confidential beneficiary terms, honours per-user channel preferences/quiet hours for non-transactional mail, and keeps the fixed sender domain — so retries never duplicate and failures are never shown as sent.

- Scope has one definition: app_private.user_scope_program_ids/project_ids/user_has_org_reach (roles' data_scope, team links, departments); record RLS, effective_*_visibility and legacy user_assigned_*/beneficiary_visible_scoped wrappers all call them, project links never imply sibling projects, and ScopedHomeGate on /dashboard is the only landing redirect — so narrow-by-default access cannot drift between tables or pages.
- Donor portal: institutional donor types (src/lib/donorOverview.ts) get the programme-led overview from `get_donor_institution_overview` (aggregate-only, minimum cell 5, money gated by money_summary); sponsors lead with their child. The whole portal uses the `.donor-theme` tokens, applied to body while mounted so dialogs match.
- Individual items reach donors only through staff approval (Donor Management → Ready to share); aggregates are shown automatically.
- Donor portal names come only from `get_donor_beneficiary_names` (consented children, org `donor_name_display`); programme membership everywhere in the portal is active enrolments via `src/lib/donorPortalDisplay.ts`, matching the Overview RPC; colours are `.donor-theme` tokens with `donor-prog-N` chips — so names never leak and counts never disagree.
- Hobbies and ambition are stored only in `hobbies_list` and `career_ambition`; `hobbies`/`future_ambition` are legacy and unused so staff and donor views share one source.
- Notification categories live in src/lib/notificationCategory.ts and mirror notifications_category_check (change both); notification inserts in DB functions catch check_violation so alerts never roll back the triggering action.
- The child sponsorship profile PDF has one template (buildSponsorProfilePdf in src/lib/shareableProfile.ts) fed only by get_sponsor_profile_pack, which applies donor-sponsorship or staff-scope plus consent masking server-side; donor portal and staff Share → Sponsor both use it.
- Donor period reports (portfolio/programme/beneficiary) come only from `get_donor_period_report` (role, sponsorship, consent and minimum-cell checks server-side) and one model (`src/lib/donorPeriodReportModel.ts`) feeding screen, PDF and Excel; money terms live in `donorMoney.ts` (spending = `expense` transactions + activity deliveries, never `beneficiary_support`) so reports never repeat the profile or invent figures.
- Donor Overview, Money and Reports reuse the donor period-report money model and URL period controls; last-seen tracking is idempotent by authenticated session ID, and activity reads are account/role/consent checked server-side so refresh and tab consolidation cannot widen access or invent figures.

- Visual elevation extends PageHeroHeader/DashboardLayout and shared UI primitives only; presentation components must not add data readers or change saves, so visual upgrades preserve access and reporting truth.
- FoldSection and NavigationGroup use best-effort per-user preferences; validation, unread items and active navigation override closed preferences so important state remains visible.
- Overlay glass and layer roles are global semantic tokens with solid mobile/contrast/transparency fallbacks; supporting page surfaces stay solid to preserve capture performance and legibility.
- confirmSuccess wraps the existing toast, only in confirmed-success branches; loading controls keep labels and block repeat submissions.
- Dashboard counts share paginated active-status facts and one gated attention list.
- Organisation owner is `organizations.owner_user_id` (trigger-guarded), never a role name; owner RPCs check it via auth.uid().


- Calculated indicators store an Explore definition in `indicators.formula_config.explore_definition` and compute only through `app_private.calculate_indicator_view` (via `explore_run`); drafts are written by `record_calculated_period`, approval stays in the existing snapshot guard, and `src/lib/calculatedIndicators.ts` mirrors status/period rules — so suppression, scope and locked periods have one path.
