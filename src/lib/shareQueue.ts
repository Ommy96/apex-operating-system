/** Item kinds staff can share with a donor from the "Ready to share" queue. */
export const SHARE_KIND = { UPDATE: 'update', DOCUMENT: 'document', STORY: 'story' } as const;
export type ShareKind = typeof SHARE_KIND[keyof typeof SHARE_KIND];
export const STORY_PUBLISHED = 'published';

/** Document types that may never be offered for sponsor sharing (mirrors the database guard). */
export const NEVER_SHAREABLE_DOCUMENT = /(consent|medical|health|intake|assessment|national_id|birth_cert|safeguard|legal|case)/i;

export function documentShareable(type: string | null | undefined): boolean {
  return !NEVER_SHAREABLE_DOCUMENT.test(type || '');
}
export function storyReady(s: { approved_at?: string | null; consent_checked?: boolean | null; status?: string | null }): boolean {
  return !!s.approved_at && s.consent_checked === true && (s.status || '').toLowerCase() !== STORY_PUBLISHED;
}
