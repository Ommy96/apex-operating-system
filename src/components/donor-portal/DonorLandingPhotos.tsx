import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { parsePhotoRef } from '@/lib/photoUrl';
import { toast } from 'sonner';
export interface LandingPhoto { key: string; url: string; title: string }
export function useLandingPhotos(account: string | undefined, stories: any[], people: any[]) {
  const candidates = [...stories.filter(s => s.photo_urls?.length).slice(0, 6).map(s => ({ key: s.id, story: s.id, path: null as string | null, title: s.title })),
    ...people.filter(b => b.consent_given && parsePhotoRef(b.photo_url)?.kind === 'storage').slice(0, 6).map(b => ({ key: b.id, story: null as string | null, path: b.photo_url as string, title: b.display_name || 'Sponsored child' }))].slice(0, 6);
  return useQuery({ queryKey: ['donor-portal', 'landing-photos', account, candidates.map(c => c.key).join(',')], enabled: !!account && !!candidates.length, staleTime: 240_000, queryFn: async () => {
    const photos: LandingPhoto[] = [];
    for (const candidate of candidates) {
      if (candidate.story) {
        const { data, error } = await supabase.functions.invoke('donor-story-photo', { body: { story_id: candidate.story, index: 0 } });
        if (error || data?.error) { toast.error(error?.message || data?.error); continue; }
        if (data?.url) photos.push({ key: candidate.key, url: data.url, title: candidate.title });
      } else {
        const ref = parsePhotoRef(candidate.path);
        if (ref?.kind !== 'storage') continue;
        const { data, error } = await supabase.storage.from(ref.bucket).createSignedUrl(ref.path, 300);
        if (error) { toast.error('A shared portrait could not be loaded'); continue; }
        if (data?.signedUrl) photos.push({ key: candidate.key, url: data.signedUrl, title: candidate.title });
      }
    }
    return photos;
  }});
}
export function DonorPhotoStrip({ photos }: { photos: LandingPhoto[] }) {
  if (photos.length < 3) return null;
  return <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="From your community">{photos.slice(0,6).map(p => <img key={p.key} src={p.url} alt={p.title} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />)}</div>;
}
