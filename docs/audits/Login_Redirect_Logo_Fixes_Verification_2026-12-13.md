# Login redirect, logo and polish verification — 2026-12-13

## Inventory and implementation

- Existing authentication already used `AuthShell` for sign-in, forgot/reset and invitation screens; registration and confirmation were the light-theme exceptions. Organisation state already exposed an error field internally, but route protection ignored it.
- Organisation resolution now remains pending until both membership reads finish for the authenticated user. A missing primary organisation selects the first membership without a page reload. Errors produce Retry/Sign out instead of registration. Registration requires resolved data, no error, no memberships, no super-admin status and no pending invitation.
- `get_user_current_organization` and `switch_user_organization` previously trusted `_user_id`; both now ignore it and use `auth.uid()`. Their existing signatures remain. Database ACL inspection shows only postgres, authenticated and service_role execution; PUBLIC and anon are revoked.
- Every lazy route in `App.tsx` and `MEConsolidated.tsx` uses `lazyWithRetry`. Chunk failures reload once per asset per session, never loop, and do not automatically reload over registered or native unsaved form edits. Repeated failures use the clean update error boundary.
- The Vite build plugin emits `/version.json` from bundle contents. Browser polling runs every five minutes and on visibility. A simulated build change displayed the manual Reload banner and dismissed it after reload.
- `ApexLogo` now uses two nested open chevrons with per-instance gradient IDs. Dark auth/landing surfaces use the official mint/teal gradient; light surfaces use darker contrast tokens. Sign-in has the larger lockup and tagline; sidebar/tagline truncation is unchanged because the sidebar uses the mark only. Remember me defaults off and the sign-in accent pill is removed.
- The official favicon already matched. Both PWA icons were mismatched crosshair symbols and were regenerated from the official favicon at their declared 192/512 dimensions. The unimported Heart to Heart `src/assets/logo.png` was renamed to `src/assets/demo/h2ho-logo.png`.
- Registration and confirmation now use the dark shared auth shell; registration inputs/selects use matching dark tokens. Landing headings use balanced wrapping.
- Dashboard attention text no longer repeats counts; coverage/setup rows do not show a stray `1`. Open-work labels use the shared plural helper. All permitted health tiles reserve their space. Programme funding uses one nested Received/Allocated/Spent bar with an accessible tooltip and received text. Admin role badges are neutral.
- White-label sample organisations were removed. The Super Admin `/admin/infera` White-Label tab now reads real organisations; custom domains remain empty because no organisation domain fields exist.
- No consent or financial records were changed.

## Data diagnosis

- H2HO has 857 active beneficiaries. `beneficiaries.consent_given` is true for 408 and not true for 449. Donor name visibility uses this flag.
- The dashboard uses current `consent_records`; there are zero current records for active beneficiaries, hence its 857 warnings. This is a source mismatch, not proof that every beneficiary lacks all consent.
- Donor photo consent separately checks current `consent_documents`; there are zero current documents for active beneficiaries.
- Sponsorship required is KES 47,168,000. The previous KES 51,876,000 included duplicate/inactive enrolment rows and deleted projects. Deduplicating enrolment rows gives KES 49,140,000; the dashboard's distinct active beneficiaries and non-deleted sponsorship projects give KES 47,168,000 (Education KES 44,608,000 + Feeding KES 2,560,000).

## Evidence

- 56 test files / 313 tests pass, including organisation routing, membership fallback, blocked-RPC error state, one-time chunk reload, unsaved-work protection and chunk error presentation.
- Latest preview build: OK.
- Chromium public checks at 1440px and 390px: sign-in, registration, reset, landing navigation/footer; no page errors or horizontal overflow.
- Simulated version change: banner appeared on visibility check, Reload completed, same build did not show it again.
- Screenshots: `/tmp/browser/login-logo-fixes/`.

## Required acceptance answers

| Check | Answer | Evidence / limitation |
|---|---|---|
| a. Existing owner/staff never see registration after email/Google, normal/Slow 4G, five attempts | **No — not fully verified** | State and route tests pass; no real test account or Google journey is available. |
| b. Brand-new user without organisation reaches registration | **No — not fully verified** | Routing unit test passes; no real signup was submitted. |
| c. RPC failure shows Retry/Sign out, not registration | **Yes** | Direct blocked-RPC and route-state tests pass. |
| d. Old tab reloads once after a real deploy, without loops | **No — not fully verified** | One-time recovery and simulated version-change browser tests pass; no actual production redeploy was performed. |
| e. Double-chevron mark on sign-in, sidebar, landing nav/footer | **Yes — implementation verified** | Shared component and public visual checks pass; signed-in sidebar visual was unavailable. |
| f. Sign-in and registration share one theme | **Yes** | Both use `AuthShell`; desktop/mobile screenshots inspected. |
| g. Attention numbers appear once; consent explained | **Yes** | Regression tests and database counts above; live dashboard visual unavailable. |
| h. Organisation RPCs use auth.uid() and reject anon execution | **Yes** | Post-migration function definitions and ACLs inspected. |
| i. Tested as Umazi and a non-admin | **No** | User confirmed no test account is available. |

Existing unrelated Supabase linter findings (571 reported with the migration) were not changed. Publishing was not performed.
