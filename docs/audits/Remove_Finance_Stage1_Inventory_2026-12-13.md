# Remove finance — Stage 1 inventory (2026-12-13)

## Routes
/financial, /expense-claims, /cash-transfers, /funding/allocation-engine, /funding/donations-inbox, /funding/intelligence, /intelligence/burn-vs-impact, /give/:orgSlug/:campaignSlug (PublicDonationPage).

## Pages (24 with money terms)
AIInsights, ActivityDetail, AllocationEngine, Alumni, BeneficiaryProfile, BurnVsImpact, CashTransfers, Dashboard, DonationsInbox, DonorManagement, DonorPortal, ExpenseClaims, FinancialSuite, FundingIntelligence, GrantDiscovery, Index (landing), InferaAdminDashboard, PartnerCollaboration, ProjectDashboard, PublicDonationPage, SharedProfile, SponsorshipPackages, StakeholderPortal, WaitlistManagement.

## Components (by folder, files)
beneficiary 14, programs 8, financial 8, donor-portal 8, settings 7, funding 6, analytics 5, reports 4, indicators 4, finance 3, executive 3, automation 3, admin 3, dashboard 2, workspace/waitlist/projects/insights/donors/baselines 1 each, AppSidebar.

## Hooks
useAIInsights, useAdminDashboard, useAnalyticsTabsData, useAutomation, useBeneficiaryLifecycle, useBeneficiaryRisk, useCurrency, useDonationCampaigns, useDonorFx, useDonorPortal, useDonorScope, useExecutiveAnalytics, useFinancials, useFundingIntelligence, useGrantDiscovery, useManagedPrograms, useNeeds, useOrgSettings, useOverviewMetrics, usePartners, usePermissions, useRiskAssessment, useSponsorRelationships, useSponsorshipCoverage, useSponsorshipPackages, useWaitlist.

## Lib
adminDashboard, allocationEngine, analyticsConfig, beneficiaryExport, beneficiaryReportGenerator, burnRate, donorLanding, donorMoney, donorOverview, donorPeriodReport(+Model/Export), lifecycle, reportAggregation, shareableProfile, sponsorProfile, staffScope (+ tests).

## Edge functions
Payment/disbursement (to remove): mpesa-b2c-transfer, mpesa-b2c-callback, donation-init, donation-callback, allocation-engine, donor-money-flow, fetch-exchange-rates.
Money figures inside (to clean): ai-insights, ai-smart-insights, analytics-query, bulk-donor-import, donor-impact-feed, grant-discovery, project-anomaly-scan, proposal-generator, risk-scoring, send-analytics-snapshot, _shared.

## Tables and money columns (live row counts)
Finance tables: financial_transactions 711; budgets, budget_categories, budget_line_items, expenses, expense_claims, petty_cash_funds, petty_cash_transactions, allocations, allocation_line_items, allocation_overrides, cash_transfers, cash_transfer_batches, donations, donor_pools, funding_schedules, funding_schedule_receipts, purchase_orders, purchase_requisitions, donation_campaigns, grants — all 0 rows.
Money columns on kept tables: beneficiaries.amount_given; beneficiary_donors.amount_received/currency/fx_snapshot (662 rows); beneficiary_needs.estimated_cost/funded_amount/currency; beneficiary_services.sponsorship_amount/currency; donation_intents.committed_amount/currency/fx_snapshot (574); need_types.default_cost/currency; sponsorship_packages.monthly_cost/currency; sponsorship_package_items.cost; programs.total_budget/currency; projects.budget/estimated_cost/sponsorship_target_amount/currency; grants, grant_opportunities, grant_sources, grant_programs amounts; organizations.base_currency/budget_approval_threshold; activity_disbursements.monetary_value/currency; partner_shared_resources.value_amount; program_donors.contribution_amount; program_partners.contribution_currency; burn_impact_snapshots; currency_rates; donor_accounts.preferred_currency; waitlist_application_needs.estimated_cost/currency.

## Key facts
- cash_transfers has 0 rows, so the Distributions migration would move 0 rows.
- Sponsorship records: sponsor_relationships 558 (donor portal model, 550 active children) and beneficiary_donors 662 (older links).
