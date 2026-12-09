# Donor Overview upgrade — verification

## Implemented
- Seven role-aware tabs, horizontal mobile scroll, legacy query-tab aliases, owner-only Team in the account menu with refresh/sign-out/currency.
- Institutional welcome and record-driven headline tiles; individual/family child-led welcome and compact programme strip.
- Date control for year, configured term and all time. Term is unavailable until a valid organisation term length exists; it is never guessed.
- Current sponsored children/programmes remain labelled as current; selected dates drive visits, money, shared activity and report defaults.
- Session-idempotent last-seen tracking uses the authenticated JWT session ID, row locking and the previous visit, not every refresh.
- Account/role/consent-scoped updates and approved request responses; new-item chips open filtered activity and individual items.
- Featured approved story or visit update; private consent-bound story and portrait photos, strip suppressed below three successfully signed photos.
- Programme cards ordered by current child reach then received amount in the chosen currency; only approved indicator data renders, no indicator placeholder.
- Overview and Money share the same period-report money source/calculations. Programme-wide spending is labelled; missing FX remains in original currencies and is not guessed.
- Real scheduled requests and report period-end dates in Coming up; consent-permitted individual milestones from the existing reader.
- Organisation donor contact settings use checked writes and invalidate the contact reader; general email fallback.

## Acceptance checks requested in the brief
Live checks are marked **FAIL — not verified**, not as proven defects. Sample browser fixtures are explicitly not real donor sessions.

| Check | Result | Evidence / limitation |
|---|---|---|
| a. NSP-AID real welcome, figures, order, no indicator placeholder | FAIL — live not verified | Fixture PASS at 1280px; real account/member inventory confirmed, but executing account reads through the read-only inspection role was denied. |
| b. Money bar equals Money tab in the same period | FAIL — live not verified | Shared period report model and existing money tests pass; real-account reconciliation could not execute. |
| c. Staff approves update; next sign-in counts and opens it | FAIL — live not verified | Fixture PASS for new-update chip, filtered tab and opened dialog; real staff approval/sign-in unavailable. |
| d. Viewer has no money card/bars | FAIL — live not verified | Fixture PASS at 390px plus existing viewer role tests; no live viewer session. |
| e. Individual sponsor sees child-led hero | FAIL — live not verified | Fixture PASS at 390px; no live sponsor session. |
| f. One-row tab bar at 1280px; old URLs redirect | PASS — fixture layout/navigation | All seven owner tabs in one row; old allocations URL rewrites to money and selects Money. Not a live-role proof. |
| g. 390px, reduced motion static | PASS — fixture layout | Viewer and individual fixtures have no page overflow/runtime errors with reduced motion; actual portal theme/data not authenticated. |

## Test evidence
- Full regression suite: 45 files, 266 tests passed.
- Additional count-up regression and focused donor tests: 22 tests passed (including 1 new animation test).
- Latest harness build: OK.
- Real signed-out /donor/dashboard redirects to donor login.
- New public RPC wrappers are invokers; definers are private. Database metadata confirms authenticated execution and no anonymous execution on all new lookups.
- No new security linter warnings after private wrappers; 571 existing findings were not changed.

## NOT DONE
- Live NSP-AID, Umazi and non-admin acceptance checks: this user-managed Supabase project cannot mint a verification session, and the inspection role cannot execute the protected RPCs. No access grants were weakened to work around this.
- New published-report count: existing report packs have no publication timestamp or immutable publication event, so update timestamps were not relabelled as publication dates.
- Visit-report photos and direct completed-request document links: the approved request projection supplies approved text, not approved file/photo references. Stories and portraits use the existing safe image paths instead.
- Historical exited sponsorship reach: child/programme headlines show explicitly labelled current sponsorships; selected-period money/activity is implemented without pretending current reach is historical reach.
- Optional per-donor contact override: only the required organisation contact was added; no override editor exists.
- Real private image rendering, signed-in settings save/readback, full WCAG AA audit and published-site parity were not verified. No suitable authenticated session is available; fixture checks do not prove these.
