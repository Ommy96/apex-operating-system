import { describe, expect, it } from 'vitest';
import { distributionSummary, validDistributionQuantity, distributionScope } from './distributions';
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

it('uses the chosen batch scope rather than a sibling project', () => {
  expect(distributionScope({program_id:'p',project_id:'sibling'},{program_id:'p',project_id:'assigned'})).toEqual({program_id:'p',project_id:'assigned'});
});

it('does not invent project scope for an organisation-wide batch', () => {
  expect(distributionScope({program_id:'p',project_id:'sibling'},{program_id:null,project_id:null})).toEqual({program_id:null,project_id:null});
});
