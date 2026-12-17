export type LrcLibResult = {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string | null;
  duration: number | null;
  syncedLyrics: string | null;
  plainLyrics: string | null;
};

export function cleanTrackTitle(raw: string): string {
  const cleaned = raw
    .replace(
      /[\[\(\{「『【][^\]\)\}」』】]*(?:official|mv|m\/v|video|audio|lyric|ver\.?|version|live|cover|prod\.?|ost|sped up|slowed)[^\]\)\}」』】]*[\]\)\}」』】]/gi,
      '',
    )
    .replace(/[「『【][^」』】]*[」』】]/g, '')
    .replace(/[\[\(\{][^\]\)\}]*(?:feat\.?|ft\.?)[^\]\)\}]*[\]\)\}]/gi, '')
    .replace(/\s*(?:feat\.|ft\.|feat\s+|ft\s+).*$/i, '')
    .replace(/\s*\|.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || raw.trim();
}

export function cleanArtistName(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/[\[\(\{][^\]\)\}]*(?:feat\.?|ft\.?)[^\]\)\}]*[\]\)\}]/gi, '')
    .replace(/\s*(?:feat\.|ft\.|feat\s+|ft\s+).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || raw.trim();
}

function sortSyncedFirst(items: LrcLibResult[]): LrcLibResult[] {
  return [...items].sort((a, b) => {
    const aHasSynced = Boolean(a.syncedLyrics?.trim());
    const bHasSynced = Boolean(b.syncedLyrics?.trim());
    if (aHasSynced === bHasSynced) return 0;
    return aHasSynced ? -1 : 1;
  });
}

async function fetchLrcQuery(params: URLSearchParams): Promise<LrcLibResult[]> {
  const response = await fetch(`https://lrclib.net/api/search?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`ค้นหาจาก LRCLIB ไม่สำเร็จ (${response.status})`);
  }
  const data = (await response.json()) as LrcLibResult[];
  if (!Array.isArray(data)) return [];
  return sortSyncedFirst(data);
}

export async function searchLrcLib(
  trackName: string,
  artistName?: string,
): Promise<LrcLibResult[]> {
  const rawTrack = trackName.trim();
  if (!rawTrack) {
    throw new Error('กรุณาระบุชื่อเพลงก่อนค้นหาเนื้อเพลง');
  }

  const cleanTitle = cleanTrackTitle(rawTrack);
  const cleanArtist = cleanArtistName(artistName);

  const queries: URLSearchParams[] = [];
  if (cleanArtist) {
    queries.push(
      new URLSearchParams({ track_name: cleanTitle, artist_name: cleanArtist }),
    );
    queries.push(new URLSearchParams({ q: `${cleanTitle} ${cleanArtist}` }));
  }
  queries.push(new URLSearchParams({ q: cleanTitle }));
  if (cleanTitle !== rawTrack) {
    queries.push(new URLSearchParams({ q: rawTrack }));
  }

  const seen = new Set<string>();
  let fallbackPlain: LrcLibResult[] | null = null;

  for (const params of queries) {
    const key = params.toString();
    if (seen.has(key)) continue;
    seen.add(key);

    const results = await fetchLrcQuery(params);
    if (!results.length) continue;

    if (results.some((item) => Boolean(item.syncedLyrics?.trim()))) {
      return results;
    }
    if (!fallbackPlain) {
      fallbackPlain = results;
    }
  }

  return fallbackPlain ?? [];
}
