type LayoutItem = { id: string; category: string; ownership: string; name?: string };
export type OrbitPosition = { x: number; y: number; size: number };

// Deterministic scattered placement, reserving space around the whole square
// including the WISH outline. The board grows instead of stacking new items.
export function layoutOrbit(items: LayoutItem[]) {
  const density = Math.max(.65, Math.sqrt(items.length / 23));
  let width = 3400 * density, height = 2400 * density;
  const dimensions = items.map((item, i) => {
    const variation = [0, 18, -12, 25, -20, 8][i % 6];
    const isLongCoat = item.category === 'outer' && (item.id === 'fit-10' || /코트|트렌치|coat|trench/i.test(item.name || ''));
    const base = isLongCoat ? 640 : item.category === 'outer' ? 530 : item.category === 'dress' ? 560 : item.category === 'bottom' ? 500 : item.category === 'top' ? 475 : item.category === 'accessory' ? 350 : 385;
    return base + variation;
  });
  const order = items.map((_, index) => index).sort((a, b) => dimensions[b] - dimensions[a] || a - b);
  for (;;) {
    let seed = 173205;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const placed: OrbitPosition[] = [];
    const result = new Map<string, OrbitPosition>();
    let failed = false;
    for (const i of order) {
      const size = dimensions[i], margin = size / 2 + 60;
      let best: OrbitPosition | undefined, bestScore = -Infinity;
      for (let attempt = 0; attempt < 1000; attempt++) {
        const x = margin + random() * (width - 2 * margin), y = margin + random() * (height - 2 * margin);
        let clearance = Infinity;
        for (const p of placed) {
          const required = (size + p.size) * .57 + 70;
          const dx = Math.abs(x - p.x) - required, dy = Math.abs(y - p.y) - required;
          clearance = Math.min(clearance, Math.max(dx, dy));
        }
        if (clearance < 0) continue;
        const centerDistance = Math.hypot((x - width / 2) / width, (y - height / 2) / height);
        const score = placed.length ? -Math.abs(clearance - 100) - centerDistance * 110 + random() * 90 : -centerDistance * 300 + random() * 100;
        if (score > bestScore) { best = { x, y, size }; bestScore = score; }
      }
      if (!best) { failed = true; break; }
      placed.push(best);
      result.set(items[i].id, best);
    }
    if (!failed) return { width, height, positions: result };
    width *= 1.08; height *= 1.08;
  }
}
