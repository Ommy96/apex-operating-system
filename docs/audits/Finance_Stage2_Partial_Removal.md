# Finance removal — Stage 2 partial execution

The user explicitly waived archive-download verification. No request to verify or upload the archive is outstanding.

## Removed

The following 13 tables were re-checked inside the migration and each contained zero rows: budgets, budget_categories, budget_line_items, expenses, expense_claims, petty_cash_funds, petty_cash_transactions, cash_transfers, cash_transfer_batches, funding_schedules, funding_schedule_receipts, purchase_orders, purchase_requisitions.

All policies and non-internal triggers on these tables were removed. Their exact object names are recorded in audit_logs under finance_stage2_objects_removed. Also removed: financial_transactions.financial_transactions_expense_id_fkey; public.program_funding_health_score(uuid); public.v_program_funding_summary; public.update_petty_cash_balance(); public.sync_expense_to_financial(); public.validate_funding_schedule_frequency(); distributions.source_cash_transfer_id. No CASCADE was used.

Deleted standalone Financial Suite, Expense Claims, Cash Transfers and Funding Intelligence pages; financial components, petty cash, funding health/burn gauge, grant financial report, old financial settings, financial hook and obsolete Funding analytics tab. Their historic URLs redirect to donors, tasks or distributions. M-Pesa transfer and callback code/configuration and live functions were deleted.

Removed expense queries and panels in Project dashboard, donor reports, automated reports, old analytics readers and emailed snapshots. Updated and deployed ai-insights, ai-smart-insights, analytics-query and send-analytics-snapshot to stop querying removed tables. The removed budget-gap calculation is no longer offered in Analytics.

## Replacement

Distributions supports scoped programme/project batches, beneficiary search, quantity/unit/type/date/need planning, status updates and a printable sheet. Writes check returned IDs; row-level access and the existing transactional delivery-verifies-need rule remain in force. Batch scope overrides the form scope. It is not an offline or bulk-delivery implementation.

## Evidence

- Database read confirms all 13 tables are absent.
- Generated types updated; latest build entry passed.
- 318 frontend tests passed; 4 analytics privacy tests passed.
- Browser checked /financial, /expense-claims, /cash-transfers, /funding/intelligence and /distributions signed out: each reaches sign-in, no page errors.
- Independent review notification reported clean, 0 findings. Its temporary findings file was no longer available after a sandbox pause; no broader review claim is made.
- 542 pre-existing database linter warnings were reported by migration; unrelated findings were not modified.

## NOT DONE

Stage 2 is not complete. financial_transactions, allocations, allocation_line_items, allocation_overrides, donations, donation_intents, donor_pools, currency_rates, burn_impact_snapshots and remaining money fields/readers have not been removed. Donor reports, dashboard, sponsorship/needs/package editors, programme/project sections, AI and the public giving form still need their no-money replacements. Deleting their remaining data before removing these dependencies would break current screens.

The finance archive remains for the retained records; it was not claimed to be a complete verified safety copy. The attempted temporary safety-copy assembly failed after a sandbox pause erased prior query result files.

Field Mode offline/bulk delivery, household entry, proof capture and live delivery-to-need verification remain open. All-page H2HO/Umazi/non-admin tests are unavailable because this user-managed authentication cannot mint sessions. Publish the changed frontend now: the live database has already changed.
