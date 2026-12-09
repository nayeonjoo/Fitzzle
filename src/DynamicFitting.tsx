import { useEffect, useId, useState } from 'react';

type Garment = { id: string; image: string; name: string; category: string };
type Bounds = { x: number; y: number; width: number; height: number; sourceWidth: number; sourceHeight: number };
const boundsCache = new Map<string, Promise<Bounds>>();
// Measure transparent margins only; never erase light fabric pixels.
function measure(src: string): Promise<Bounds> {
  if (boundsCache.has(src)) return boundsCache.get(src)!;
  const promise = new Promise<Bounds>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(1, 400 / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * ratio); canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d')!; ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let left = canvas.width, top = canvas.height, right = -1, bottom = -1;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
          if (data[(y * canvas.width + x) * 4 + 3] > 100) {
            left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
          }
        }
        if (right < left) throw new Error('Empty garment');
        resolve({ x: left / ratio, y: top / ratio, width: (right - left + 1) / ratio, height: (bottom - top + 1) / ratio, sourceWidth: img.width, sourceHeight: img.height });
      } catch (error) { reject(error); }
    };
    img.onerror = () => reject(new Error('Garment unavailable')); img.src = src;
  });
  boundsCache.set(src, promise);
  promise.catch(() => boundsCache.delete(src));
  return promise;
}

// Front-view anchors on the same 1024 × 1536 base model for every outfit.
const slots: Record<string, [number, number, number, number]> = {
  'fit-01': [225, 275, 570, 505], 'fit-02': [220, 275, 580, 505],
  'fit-03': [225, 275, 570, 485], 'fit-04': [220, 280, 580, 485],
  'fit-05': [230, 275, 560, 505], 'fit-06': [335, 675, 350, 795],
  'fit-07': [345, 675, 330, 795], 'fit-08': [340, 675, 340, 650],
  'fit-09': [335, 675, 350, 260], 'fit-10': [205, 275, 610, 1060],
  'fit-11': [220, 275, 580, 500], 'fit-12': [215, 275, 590, 605],
  'fit-14': [320, 285, 380, 1045], 'fit-15': [310, 280, 400, 1060],
  'fit-16': [365, 1425, 290, 100], 'fit-17': [365, 1425, 290, 100],
  'fit-18': [365, 1300, 290, 225], 'fit-19': [710, 710, 185, 190],
  'fit-20': [680, 635, 210, 330], 'fit-21': [705, 720, 220, 280],
  'fit-22': [405, 30, 210, 120], 'fit-23': [236, 865, 24, 22],
  'fit-24': [375, 265, 270, 230],
};
const order: Record<string, number> = { bottom: 1, shoes: 2, top: 3, dress: 4, outer: 5, bag: 6, accessory: 7 };

function GarmentLayer({ item, bounds }: { item: Garment; bounds: Bounds }) {
  const [x, y, width, height] = slots[item.id] || [300, 300, 420, 450];
  return <svg data-fitting-item={item.id} x={x} y={y} width={width} height={height}
    viewBox={bounds ? `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}` : '0 0 320 320'} preserveAspectRatio="none" overflow="hidden">
    <title>{item.name}</title>
    <image href={item.image} width={bounds?.sourceWidth || 320} height={bounds?.sourceHeight || 320} />
  </svg>;
}

export default function DynamicFitting({ items, selectedName }: { items: Garment[]; selectedName: string }) {
  const maskId = useId().replace(/:/g, '');
  const signature = items.map(item => `${item.id}:${item.image}`).join('|');
  const [loaded, setLoaded] = useState<{ signature: string; bounds: Bounds[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    Promise.all(items.map(item => measure(item.image))).then(bounds => {
      if (current) setLoaded({ signature, bounds });
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [signature, retry]);
  const ready = loaded?.signature === signature;
  const hasSleeves = items.some(item => item.category === 'outer');
  return <div data-dynamic-fitting={items.map(item => item.id).join(',')} aria-busy={!ready && !failed}>
    <div className="mx-auto h-[min(60dvh,540px)] max-w-[360px]">
      {!ready ? <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-stone-500" role="status">
        {failed ? <>옷 이미지를 불러오지 못했어요.<button type="button" className="min-h-11 px-3 underline" onClick={() => setRetry(value => value + 1)}>다시 불러오기</button></> : '선택한 옷을 입히고 있어요…'}
      </div> :
      <svg viewBox="180 0 760 1550" className="h-full w-full" role="img" aria-label={`${selectedName} 포함, 고정 여성 모델 2D 코디 미리보기`}>
        <defs><clipPath id={maskId}>
          <path d="M510 15 C443 15 407 59 405 121 L389 265 Q348 284 333 306 L308 402 L280 558 L240 760 L226 829 Q218 866 240 906 L264 899 L277 850 L273 810 L318 660 L355 524 L369 636 L352 700 L350 857 L381 1050 L404 1195 L396 1382 L375 1481 Q370 1525 431 1525 L452 1490 L449 1400 L460 1180 L486 1006 L503 800 L524 800 L542 1006 L567 1180 L575 1400 L570 1490 L588 1525 Q650 1525 651 1481 L626 1382 L624 1195 L651 1050 L674 857 L674 700 L656 636 L670 524 L706 660 L751 810 L747 850 L762 899 L786 906 Q807 866 795 829 L784 760 L742 558 L714 402 L690 306 Q673 284 634 265 L617 121 C615 59 578 15 510 15 Z" />
        </clipPath>
        <mask id={`${maskId}-body`}><rect width="1024" height="1536" fill="white" />
          {hasSleeves && <><rect x="180" y="310" width="165" height="510" fill="black" /><rect x="680" y="310" width="165" height="510" fill="black" /></>}
          <rect x="355" y="1460" width="315" height="76" fill="black" />
        </mask>
        <mask id={`${maskId}-open-coat`}><rect width="1024" height="1536" fill="white" /><path d="M510 440 L462 1329 L560 1329 Z" fill="black" /></mask>
        </defs>
        <g mask={`url(#${maskId}-body)`}><image data-base-model href="/images/model/base-female-v3.png" width="1024" height="1536" clipPath={`url(#${maskId})`} /></g>
        {items.map((item, i) => ({ item, bounds: loaded.bounds[i] })).sort((a, b) => order[a.item.category] - order[b.item.category]).map(({item, bounds}) => <g key={item.id} mask={item.id === 'fit-10' ? `url(#${maskId}-open-coat)` : undefined}><GarmentLayer item={item} bounds={bounds} /></g>)}
      </svg>}
    </div>
    <p className="mt-2 text-center text-xs text-stone-500">2D 코디 미리보기</p>
  </div>;
}
