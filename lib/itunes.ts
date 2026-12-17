import { cleanArtistName, cleanTrackTitle } from './lrclib';

export type ItunesTrack = {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName: string;
  artworkUrl: string;
};

type RawItunesResult = {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
};

export async function searchItunes(
  trackName: string,
  artistName?: string,
): Promise<ItunesTrack[]> {
  const cleanTitle = cleanTrackTitle(trackName);
  const cleanArtist = cleanArtistName(artistName);
  if (!cleanTitle) {
    throw new Error('กรุณาระบุชื่อเพลงก่อนค้นหา');
  }

  const terms: string[] = [];
  if (cleanArtist) {
    terms.push(`${cleanTitle} ${cleanArtist}`);
  }
  terms.push(cleanTitle);

  const seen = new Set<string>();
  for (const term of terms) {
    const normalized = term.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);

    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(normalized)}&entity=song&country=TH&limit=6`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`ค้นหาจาก iTunes ไม่สำเร็จ (${response.status})`);
    }
    const json = (await response.json()) as { results?: RawItunesResult[] };
    const mapped = (json.results ?? [])
      .map((item) => ({
        trackId: item.trackId ?? 0,
        trackName: item.trackName?.trim() || '',
        artistName: item.artistName?.trim() || '',
        collectionName: item.collectionName?.trim() || '',
        artworkUrl: (item.artworkUrl100 || '').replace('100x100bb', '600x600bb'),
      }))
      .filter((item) => Boolean(item.trackName && item.artworkUrl));

    if (mapped.length > 0) {
      return mapped;
    }
  }

  return [];
}

export async function fetchCoverAsFile(
  artworkUrl: string,
  filename = 'cover.jpg',
): Promise<File> {
  const response = await fetch(artworkUrl);
  if (!response.ok) {
    throw new Error(`ดาวน์โหลดรูปปกไม่สำเร็จ (${response.status})`);
  }
  const blob = await response.blob();
  return new File([blob], filename, { type: blob.type || 'image/jpeg' });
}
