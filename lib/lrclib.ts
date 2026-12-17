export type LrcLibResult = {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string | null;
  duration: number | null;
  syncedLyrics: string | null;
  plainLyrics: string | null;
};

export async function searchLrcLib(
  trackName: string,
  artistName?: string,
): Promise<LrcLibResult[]> {
  const cleanTrack = trackName.trim();
  const cleanArtist = artistName?.trim() || '';
  if (!cleanTrack) {
    throw new Error('กรุณาระบุชื่อเพลงก่อนค้นหาเนื้อเพลง');
  }

  const params = new URLSearchParams({ track_name: cleanTrack });
  if (cleanArtist) {
    params.set('artist_name', cleanArtist);
  }

  const response = await fetch(`https://lrclib.net/api/search?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`ค้นหาจาก LRCLIB ไม่สำเร็จ (${response.status})`);
  }

  const data = (await response.json()) as LrcLibResult[];
  if (!Array.isArray(data)) return [];

  return [...data].sort((a, b) => {
    const aHasSynced = Boolean(a.syncedLyrics?.trim());
    const bHasSynced = Boolean(b.syncedLyrics?.trim());
    if (aHasSynced === bHasSynced) return 0;
    return aHasSynced ? -1 : 1;
  });
}
