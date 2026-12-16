export type LyricLine = { time: number; text: string };

const TIMESTAMP_REGEX = /\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]/g;

export function parseLrc(source: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const rawLine of source.split(/\r?\n/)) {
    const matches = Array.from(rawLine.matchAll(TIMESTAMP_REGEX));
    if (!matches.length) continue;
    const text = rawLine.replace(TIMESTAMP_REGEX, '').trim();
    if (!text) continue;
    for (const match of matches) {
      lines.push({
        time: Number(match[1]) * 60 + Number(match[2]),
        text,
      });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}
