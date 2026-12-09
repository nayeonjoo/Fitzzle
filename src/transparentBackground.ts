// Gemini returns an opaque product photo. Remove only the light background
// connected to the image boundary, keeping enclosed light garment details.
export async function transparentBackground(source: string, chroma = false): Promise<string> {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !canvas.width || !canvas.height) throw new Error('이미지 배경을 처리하지 못했어요.');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  const w = canvas.width, h = canvas.height, count = w * h;
  const sample = Math.max(1, Math.floor(Math.min(w, h) / 30));
  const values: number[][] = [[], [], []];
  for (const [cx, cy] of [[0,0],[w-sample,0],[0,h-sample],[w-sample,h-sample]]) {
    for (let y = cy; y < cy + sample; y++) for (let x = cx; x < cx + sample; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 250) return source;
      for (let c = 0; c < 3; c++) values[c].push(data[i + c]);
    }
  }
  const bg = values.map(v => { v.sort((a,b) => a-b); return v[Math.floor(v.length / 2)]; });
  if (chroma ? !(bg[0] > 170 && bg[2] > 140 && bg[1] < 120) : (Math.min(...bg) < 185 || Math.max(...bg) - Math.min(...bg) > 35)) throw new Error('배경을 안전하게 분리하지 못했어요. 다시 정리하거나 원본을 사용해 주세요.');
  if (chroma) {
    // Remove the keyed color even in gaps between legs or a bag and body.
    for (let p = 0; p < count; p++) {
      const i = p * 4;
      const strength = Math.min(data[i], data[i + 2]) - data[i + 1];
      const opacity = Math.max(0, Math.min(1, (65 - strength) / 45));
      data[i + 3] = Math.round(data[i + 3] * opacity);
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png');
  }
  const seen = new Uint8Array(count), queue = new Uint32Array(count);
  let head = 0, tail = 0;
  const distance = (p: number) => Math.max(...bg.map((v,c) => Math.abs(data[p * 4 + c] - v)));
  const add = (p: number) => { if (!seen[p] && distance(p) < 48) { seen[p] = 1; queue[tail++] = p; } };
  for (let x = 0; x < w; x++) { add(x); add((h-1)*w+x); }
  for (let y = 0; y < h; y++) { add(y*w); add(y*w+w-1); }
  while (head < tail) {
    const p = queue[head++], x = p % w, y = Math.floor(p / w);
    if (x) add(p-1); if (x+1<w) add(p+1); if (y) add(p-w); if (y+1<h) add(p+w);
  }
  for (let i=0; i<tail; i++) {
    const p = queue[i], d = distance(p);
    data[p*4+3] = Math.round(255 * Math.max(0, Math.min(1, (d-18)/30)));
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL('image/png');
}
