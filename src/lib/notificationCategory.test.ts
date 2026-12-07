import { describe, it, expect } from 'vitest';
import { NOTIFICATION_CATEGORIES, notificationCategoryLabel } from './notificationCategory';
describe('notification categories', () => {
  it('includes the categories written by donor requests, assignments and grant reminders', () => {
    for (const c of ['donor_request', 'work_management', 'grant_deadline']) expect(NOTIFICATION_CATEGORIES).toContain(c);
  });
  it('labels case-insensitively', () => expect(notificationCategoryLabel('DONOR_REQUEST')).toBe('Donor request'));
});
