export async function extractAccentColor(
  imageUrl?: string,
  fallback = '#a78bfa',
): Promise<string> {
  if (!imageUrl || typeof document === 'undefined') return fallback;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const finish = (color: string) => {
      img.onload = null;
      img.onerror = null;
      resolve(color);
    };

    img.onload = () => {
      try {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(fallback);

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 128) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const brightness = (r + g + b) / 3;
          if (brightness < 24 || brightness > 235) continue;

          const saturation = max === 0 ? 0 : (max - min) / max;
          const weight = 0.25 + saturation * 2.5;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }

        if (weightSum === 0) return finish(fallback);
        const rAvg = Math.min(255, Math.max(60, Math.round(rSum / weightSum)));
        const gAvg = Math.min(255, Math.max(60, Math.round(gSum / weightSum)));
        const bAvg = Math.min(255, Math.max(60, Math.round(bSum / weightSum)));
        const toHex = (n: number) => n.toString(16).padStart(2, '0');
        finish(`#${toHex(rAvg)}${toHex(gAvg)}${toHex(bAvg)}`);
      } catch {
        finish(fallback);
      }
    };

    img.onerror = () => finish(fallback);
    img.src = imageUrl;
  });
}
