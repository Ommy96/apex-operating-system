// Mirrors public.notifications_category_check — change both together.
export const NOTIFICATION_CATEGORY = {
  GENERAL: 'general',
  ALERT: 'alert',
  CAMPAIGN: 'campaign',
  SYSTEM: 'system',
  TASK: 'task',
  ENROLLMENT: 'enrollment',
  DONOR_REQUEST: 'donor_request',
  WORK_MANAGEMENT: 'work_management',
  GRANT_DEADLINE: 'grant_deadline',
} as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORY)[keyof typeof NOTIFICATION_CATEGORY];

export const NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = Object.values(NOTIFICATION_CATEGORY);

const LABELS: Record<NotificationCategory, string> = {
  general: 'General', alert: 'Alert', campaign: 'Campaign', system: 'System', task: 'Task',
  enrollment: 'Enrollment', donor_request: 'Donor request', work_management: 'Work', grant_deadline: 'Grant deadline',
};

export function notificationCategoryLabel(value: string | null | undefined): string {
  const v = (value ?? '').toLowerCase() as NotificationCategory;
  return LABELS[v] ?? (value ?? '');
}
