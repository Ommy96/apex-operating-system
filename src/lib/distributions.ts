export const DISTRIBUTION_STATUS = { PLANNED: 'planned', DELIVERED: 'delivered', NOT_COLLECTED: 'not_collected', RETURNED: 'returned' } as const;
export const DISTRIBUTION_TYPE = { IN_KIND: 'in_kind', CASH_OR_VOUCHER: 'cash_or_voucher', SERVICE: 'service' } as const;
export function isDistributionStatus(value: string, status: string) { return value.toLowerCase() === status.toLowerCase(); }
export function validDistributionQuantity(quantity: number) { return Number.isFinite(quantity) && quantity > 0; }
export function distributionSummary(rows: { status: string }[]) {
  const delivered = rows.filter(row => isDistributionStatus(row.status, DISTRIBUTION_STATUS.DELIVERED)).length;
  const notCollected = rows.filter(row => isDistributionStatus(row.status, DISTRIBUTION_STATUS.NOT_COLLECTED)).length;
  return { total: rows.length, delivered, notCollected, deliveredPercent: rows.length ? Math.round(delivered / rows.length * 100) : 0 };
}

export function distributionScope(input: { program_id: string | null; project_id: string | null }, batch?: { program_id: string | null; project_id: string | null } | null) {
  return batch ? { program_id: batch.program_id, project_id: batch.project_id } : input;
}
