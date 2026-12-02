import manifest from '../generated/art-manifest.json';

export type ArtCategory = 'characters' | 'areas' | 'areas_px' | 'scenes' | 'crests' | 'items' | 'mods' | 'nodes' | 'sprites';

/** Pixel art is copied as PNG so it stays crisp; illustrated art is WebP. */
const PIXEL: ArtCategory[] = ['sprites', 'areas_px', 'nodes'];

const sets: Record<string, Set<string>> = Object.fromEntries(
  Object.entries(manifest as Record<string, string[]>).map(([k, v]) => [k, new Set(v)]),
);

/** URL for a processed art file, or null when it hasn't been made yet (show a placeholder). */
export function artUrl(category: ArtCategory, id: string): string | null {
  if (!sets[category]?.has(id)) return null;
  const ext = PIXEL.includes(category) ? 'png' : 'webp';
  return `${import.meta.env.BASE_URL}art/${category}/${id}.${ext}`;
}
