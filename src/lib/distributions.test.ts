import { describe, expect, it } from 'vitest';
import { distributionSummary, validDistributionQuantity } from './distributions';
describe('quantity-only distributions', () => {
  it('accepts positive quantities, not zero, negative or invalid quantities', () => {
    expect(validDistributionQuantity(2)).toBe(true);
    expect(validDistributionQuantity(0)).toBe(false);
    expect(validDistributionQuantity(-1)).toBe(false);
    expect(validDistributionQuantity(NaN)).toBe(false);
  });
  it('counts delivered and not collected separately, case-insensitively', () => {
    expect(distributionSummary([{status:'DELIVERED'},{status:'planned'},{status:'not_collected'},{status:'returned'}]))
      .toEqual({total:4, delivered:1, notCollected:1, deliveredPercent:25});
  });
  it('does not divide by zero for an empty batch', () => {
    expect(distributionSummary([]).deliveredPercent).toBe(0);
  });
});
