import { supabase } from '@/integrations/supabase/client';
import { resolvePhotoSrc } from '@/lib/photoUrl';
import { DONOR_IMAGE_TTL_SECONDS } from '@/lib/donorProfile';
import { downloadSponsorProfile } from '@/lib/shareableProfile';
import type { SponsorProfilePack } from '@/lib/sponsorProfile';

/** Fetches the server-checked pack (donor: own consented sponsorships; staff: visible scope) and saves the PDF. */
export async function generateSponsorProfile(beneficiaryId: string): Promise<SponsorProfilePack> {
  const { data, error } = await (supabase as any).rpc('get_sponsor_profile_pack', { _beneficiary: beneficiaryId });
  if (error) throw error;
  if (!data) throw new Error('Profile not available');
  const pack = data as SponsorProfilePack;
  const photo = pack.child.consented && pack.child.photo_path
    ? await resolvePhotoSrc(pack.child.photo_path, DONOR_IMAGE_TTL_SECONDS).catch(() => null)
    : null;
  await downloadSponsorProfile(pack, photo);
  return pack;
}
