# Donor portal repair — 7 December 2026

## Diagnosis before changes

| Requested query result | Value |
|---|---:|
| via_name | 550 distinct beneficiaries |
| via_relationship | 524 distinct beneficiaries |
| donation_rows | 654 |
| name_variants | NSP-AID |

The missing active relationships were backfilled without deleting existing records. The post-change count is **550 active rows and 550 distinct beneficiaries**. Receipt rows remain separate. Unmatched names were **Sebastian (1 row)** and **Donation (7 rows)**; these remain unlinked rather than guessed.

## What makes up KES 105,000

| Receipt ID | Beneficiary ID | Recorded date | Amount |
|---|---|---|---:|
| 951b2bec-ac40-4139-96c4-d5e535e77251 | bf81154f-db47-463b-af1c-03583e6841b5 | 2026-01-01 | KES 45,000 |
| a214f4a1-bd4a-4bc8-a203-5db1e276de72 | f8761b63-1bfc-434f-a744-bd8e06368f3e | 2026-09-07 | KES 60,000 |

All other 652 NSP-AID rows have NULL amounts. The total is not a regular payment across all 550 children: it is two recorded receipts. Averaging it across 550 gives approximately KES 190.91, but does not establish a per-child payment. Please confirm whether the two receipt amounts are correct.

## Photo findings

The database contains only four nonempty beneficiary-storage photo references, so five such samples do not exist. Their format is a historical public URL pointing to a now-private object named `<organisation UUID>/<beneficiary UUID>-<timestamp>.<extension>`. Exact stored references are matched; similarly named files do not qualify.

For the 550 active NSP-AID beneficiaries:
- 538 have no photo reference: 356 consented, 182 without consent.
- 8 have Google Drive webpage links: 5 consented, 3 without consent.
- 4 have storage references: 3 consented, 1 without consent.

Private portrait and story policies now require caller membership, an active sponsor relationship, matching organisation, consent and an exact referenced object. Story signing uses the caller's permissions, not elevated storage access. A missing photo is shown as missing, not as a signing failure. No original photos were downloaded from Google Drive or made public.

## Date and money changes

- Relationship dates, not receipt dates, drive anniversaries and sponsorship tenure.
- 297 relationship starts are explicitly marked unverified because their dates are absent or coincide with a high-volume January 1 import. These dates remain stored but are not presented as anniversaries.
- Committed, Received and Allocated share definitions and selected-currency totals.
- Received includes sponsorship receipts and completed donations, excluding donation-linked mirrored receipts counted twice.
- Conversion uses stored transaction/ allocation snapshots only. Missing rates retain the original currency with a visible marker; no KES figure is labelled with a dollar sign.
- Received money with no active allocation is described as received and not yet allocated.
- Account membership supports multiple people without using donor names for access.

## Verification a–f

**These are not signed-in PASS results.** The verification session tool refused this user-managed Supabase backend, and the browser redirected to `/donor/login` without runtime errors.

| Check | Signed-in result | Other evidence |
|---|---|---|
| a. N of N shown, no duplicates | NOT VERIFIED | PASS: regression test collapses Henry's three receipts/repeated relationships to one person; complete relationship/receipt pagination added |
| b. Total matches active relationships | NOT VERIFIED | PASS: database now has 550 active rows / 550 distinct people |
| c. Consented photos render; other-org direct signing denied | NOT VERIFIED | Policies installed and anonymous execution revoked; rendering/direct signing needs actual donor sessions; missing/Drive sources remain |
| d. Real anniversaries or none | NOT VERIFIED | PASS: real-date and unknown/import-date tests; 297 starts suppressed |
| e. Selected-currency amounts, no dollars on KES | NOT VERIFIED | PASS: captured FX, missing FX and KES 105,000 tests |
| f. Umazi donors unaffected | NOT VERIFIED | Umazi has zero donor accounts; no accounts or source records were invented |

Full regression suite: **38 files / 222 tests passed**. Latest preview compilation: **build OK**. Updated allocation-engine, donor-story-photo, donor-impact-feed, bulk-donor-import and donation-callback functions deployed successfully. Deployment success is not signed-in behavioural verification.

## NOT DONE

- NSP-AID signed-in checks a–e, another-organisation direct `createSignedUrl` denial and non-admin checks: no authenticated verification session available.
- Umazi donor test f: no Umazi donor account exists, and no session can be minted here.
- Rendering the five consented Google Drive photos: these are webpage links, not private image objects; original files are needed. Photos cannot be invented for 538 missing references.
- Historical conversion of the two KES receipts into USD: no captured transaction rates exist; original KES with the unavailable-rate marker is intentional.
- Unmatched Sebastian/Donation records: left unlinked pending a confirmed donor account, not guessed.
- Manual amount confirmation: KES 45,000 and KES 60,000 require the owner's confirmation; totals were not altered.
- Existing 571 database advisory findings: outside this repair. The two new membership exposure warnings were resolved; no unrelated warnings were changed.