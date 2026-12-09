import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import GeminiFitting from './GeminiFitting';
import AddItem, { type SavedItem, loadItems, saveItems } from './AddItem';
import { transparentBackground } from './transparentBackground';
import { layoutOrbit } from './orbitLayout';
import { placeOrbitLabel, visibleImageRect, type Rect } from './orbitLabels';
import RewearBox from './RewearBox';
import { coldTraits, isColdSuitable } from './coldOutfits';
import WardrobeTransfer from './WardrobeTransfer';

type Category = 'top' | 'bottom' | 'outer' | 'dress' | 'shoes' | 'bag' | 'accessory';
type Weather = 'dry' | 'rain' | 'cold' | 'mild' | 'hot';
type Season = 'spring' | 'summer' | 'fall' | 'winter';
type Style = 'minimal' | 'casual' | 'classic' | 'sporty' | 'romantic' | 'street' | 'statement';
type WardrobeItem = {
  id: string; name: string; image: string; ownership: 'owned' | 'wish'; category: Category;
  color: string; colorLabel: string; season: Season[]; style: Style[];
  formality: 'casual' | 'smart-casual' | 'formal'; weather: Weather[];
  x: number; y: number; size: number; rotation: number;
  lastSelectedAt?: string; inRewearBox?: boolean; rescuedAt?: string; createdAt?: string;
};
const categoryLabels: Record<Category, string> = { top: '상의', bottom: '하의', outer: '아우터', dress: '원피스', shoes: '신발', bag: '가방', accessory: '액세서리' };
const categoryNavigation: { value: Category | 'all'; label: string }[] = [
  { value: 'all', label: 'ALL' }, { value: 'top', label: 'TOPS' }, { value: 'bottom', label: 'BOTTOMS' },
  { value: 'outer', label: 'OUTERWEAR' }, { value: 'dress', label: 'DRESSES' }, { value: 'shoes', label: 'SHOES' },
  { value: 'bag', label: 'BAGS' }, { value: 'accessory', label: 'ACCESSORIES' },
];
type ItemSeed = [string, string, Category, string, string, Style[], WardrobeItem['formality'], number, number, number];
const seeds: ItemSeed[] = [
  ['oxford', '화이트 옥스퍼드 셔츠', 'top', 'white', '화이트', ['classic', 'minimal'], 'smart-casual', 440, 475, 260],
  ['02', '코발트 나일론 셔츠', 'top', 'blue', '코발트', ['sporty', 'statement'], 'casual', 1080, 260, 350],
  ['knit', '차콜 니트', 'top', 'gray', '차콜', ['minimal', 'classic'], 'smart-casual', 1870, 235, 250],
  ['stripe', '스트라이프 롱슬리브', 'top', 'white', '스트라이프', ['casual', 'classic'], 'casual', 2560, 280, 265],
  ['blouse', '테라코타 블라우스', 'top', 'red', '테라코타', ['romantic', 'statement'], 'smart-casual', 3080, 560, 250],
  ['08', '블랙 와이드 팬츠', 'bottom', 'black', '블랙', ['minimal', 'street'], 'smart-casual', 1480, 670, 315],
  ['denim', '인디고 스트레이트 데님', 'bottom', 'blue', '인디고', ['casual', 'classic'], 'casual', 2270, 690, 300],
  ['skirt', '카키 카고 스커트', 'bottom', 'green', '카키', ['street', 'casual'], 'casual', 680, 1000, 250],
  ['shorts', '아이보리 테일러드 쇼츠', 'bottom', 'white', '아이보리', ['minimal', 'classic'], 'smart-casual', 2790, 1040, 240],
  ['trench', '샌드 트렌치', 'outer', 'beige', '샌드', ['classic', 'minimal'], 'formal', 200, 1490, 340],
  ['bomber', '포레스트 봄버', 'outer', 'green', '포레스트', ['street', 'casual'], 'casual', 1010, 1390, 290],
  ['blazer', '네이비 블레이저', 'outer', 'blue', '네이비', ['classic', 'minimal'], 'formal', 1860, 1150, 300],
  ['shell', '실버 테크니컬 셸', 'outer', 'silver', '실버', ['sporty', 'statement'], 'casual', 3100, 1450, 300],
  ['slip', '블랙 슬립 드레스', 'dress', 'black', '블랙', ['minimal', 'romantic'], 'smart-casual', 1440, 1690, 310],
  ['midi', '레드 미디 드레스', 'dress', 'red', '레드', ['romantic', 'statement'], 'formal', 2530, 1640, 310],
  ['11', '모노크롬 러너', 'shoes', 'white', '모노크롬', ['sporty', 'casual'], 'casual', 1120, 910, 200],
  ['loafer', '브라운 로퍼', 'shoes', 'brown', '브라운', ['classic', 'minimal'], 'formal', 2230, 1410, 190],
  ['boot', '실버 앵클 부츠', 'shoes', 'silver', '실버', ['statement', 'street'], 'smart-casual', 2870, 1880, 200],
  ['06', '오렌지 미니백', 'bag', 'orange', '오렌지', ['statement', 'romantic'], 'smart-casual', 2720, 640, 190],
  ['01', '블랙 크레센트백', 'bag', 'black', '블랙', ['minimal', 'classic'], 'smart-casual', 400, 1950, 235],
  ['12', '올리브 토트', 'bag', 'green', '올리브', ['casual', 'minimal'], 'casual', 1700, 2060, 200],
  ['10', '블랙 캡', 'accessory', 'black', '블랙', ['sporty', 'street'], 'casual', 790, 2070, 150],
  ['07', '실버 링', 'accessory', 'silver', '실버', ['minimal', 'statement'], 'smart-casual', 1570, 345, 95],
  ['scarf', '패턴 스카프', 'accessory', 'beige', '패턴', ['classic', 'romantic'], 'smart-casual', 2350, 2070, 180],
];
const seedWardrobe: WardrobeItem[] = seeds.map(([asset, name, category, color, colorLabel, style, formality, x, y, size], i) => ({
  id: `fit-${String(i + 1).padStart(2, '0')}`, name, category, color, colorLabel, style, formality, x, y, size,
  image: `/images/photographic/item-${String(i + 1).padStart(2, '0')}.png`,
  ownership: [12, 14, 17, 20].includes(i) ? 'wish' : 'owned', rotation: ((i * 17) % 29) - 14,
  season: [2, 9, 10, 11, 17].includes(i) ? ['spring', 'fall', 'winter'] : ['spring', 'summer', 'fall', 'winter'],
  weather: [2, 9, 10, 11, 17].includes(i) ? ['dry', 'cold', 'mild', 'rain'] : ['dry', 'rain', 'cold', 'mild', 'hot'],
}));
const removedItems = new Set([12]);
type SelectionMeta = { lastSelectedAt: string; inRewearBox: boolean; createdAt: string; rescuedAt?: string };
const rewearKey = 'fitzzle.rewear.v1';
const purchasedKey = 'fitzzle.purchased-wishes.v1';
function loadPurchased(): string[] { try { const value=JSON.parse(localStorage.getItem(purchasedKey)||'[]'); return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []; } catch { return []; } }
const dayMs = 86400000;
const validDate = (value?: string) => !!value && Number.isFinite(Date.parse(value));
function loadRewear(custom: SavedItem[]): Record<string, SelectionMeta> {
  let saved: Record<string, SelectionMeta> = {};
  try { saved = JSON.parse(localStorage.getItem(rewearKey) || '{}') || {}; } catch { /* Start with a fresh wardrobe. */ }
  let deleted: string[] = [];
  try { const value = JSON.parse(localStorage.getItem('fitzzle.deleted-items.v1') || '[]'); if (Array.isArray(value)) deleted = value; } catch { /* No deleted items. */ }
  for (const id of deleted) delete saved[id];
  const now = Date.now(), current = new Date(now).toISOString();
  const demo = new Map([['fit-03', 31], ['fit-08', 35], ['fit-11', 40], ['fit-23', 45]]);
  for (const item of [...seedWardrobe, ...custom.map(item => ({ id: item.id, ownership: item.ownership === 'wishlist' ? 'wish' : 'owned', createdAt: item.createdAt }))]) {
    if (deleted.includes(item.id)) continue;
    const old = saved[item.id];
    const createdAt = validDate(old?.createdAt) ? old.createdAt : validDate(item.createdAt) ? item.createdAt! : current;
    const lastSelectedAt = validDate(old?.lastSelectedAt) ? old.lastSelectedAt : demo.has(item.id) ? new Date(now - demo.get(item.id)! * dayMs).toISOString() : createdAt;
    saved[item.id] = { ...old, createdAt, lastSelectedAt, inRewearBox: (item.ownership === 'owned' || loadPurchased().includes(item.id)) && (old?.inRewearBox === true || now - Date.parse(lastSelectedAt) >= 14 * dayMs) };
  }
  return saved;
}
// Editorial field: oversized edge anchors, an off-centre hero and loose small accents.
const orbitArt: [number, number, number][] = [
  [412, 418, 560], [1343, 257, 610], [2240, 165, 440], [3046, 280, 520],
  [3620, 786, 650], [1654, 1108, 660], [2758, 982, 470], [470, 1188, 440],
  [1033, 890, 350], [-359, 1108, 800], [861, 1787, 540], [2160, 1695, 590],
  [3590, 1720, 690], [1505, 2258, 620], [3080, 2442, 720], [2586, 1430, 300],
  [3356, 1637, 290], [3632, 2347, 350], [2586, 556, 300], [90, 2189, 340],
  [2287, 2419, 330], [573, 2239, 260], [1815, 602, 280], [838, 613, 300],
];
type Outfit = { items: number[]; score: number; key: string; title: string; reason: string; tags: string[]; visual: string };
const completeLookCatalog = [
  { visual: 'fit-look-a', items: [0, 5, 16, 19] },
  { visual: 'fit-look-b', items: [2, 5, 15, 19] },
  { visual: 'fit-look-c', items: [4, 5, 11, 16] },
  { visual: 'fit-dress-trench-v2', items: [13, 9, 16, 19] },
];
const plans = ['출근', '약속', '산책', '데이트'];
const moods = ['미니멀', '캐주얼', '포인트', '편안함', '로맨틱', '클래식', '스트리트', '스포티'];
const control = 'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2';
const minZoom = .8;
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
type Conditions = { date: string; plan: string; mood: string; weather: Weather; prompt: string };
type WeatherInfo = { kind: Weather; label: string; source: 'forecast' | 'estimate'; loading: boolean };
const weatherLabels: Record<Weather, string> = { mild: '온화한 날 · 19°C', dry: '맑은 날 · 22°C', rain: '비 오는 날 · 16°C', cold: '추운 날 · 4°C', hot: '더운 날 · 30°C' };
const estimateWeather = (date: string): Weather => {
  const month = Number(date.slice(5, 7));
  if ([12, 1, 2].includes(month)) return 'cold';
  if ([7, 8].includes(month)) return 'hot';
  if ([6, 9].includes(month)) return 'rain';
  return month ? 'mild' : 'dry';
};
const defaults = (): Conditions => ({ date: today(), plan: '출근', mood: '미니멀', weather: estimateWeather(today()), prompt: '' });
const getWeather = (c: Conditions): Weather => weatherLabels[c.weather] ? c.weather : estimateWeather(c.date);
const weatherFromCode = (code: number, maximum: number): Weather => {
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99].includes(code)) return 'rain';
  if (maximum <= 8) return 'cold';
  if (maximum >= 27) return 'hot';
  if (code <= 1) return 'dry';
  return 'mild';
};
const weatherName = (kind: Weather) => ({ dry: '맑음', rain: '비', cold: '추움', mild: '온화함', hot: '더움' }[kind]);
const inferConditions = (text: string, current: Conditions): Pick<Conditions, 'plan' | 'mood'> => {
  const normalized = text.toLowerCase();
  const planRules: [string, string[]][] = [
    ['출근', ['출근', '회사', '오피스', '회의', '면접', '발표']], ['데이트', ['데이트', '소개팅', '연인']],
    ['산책', ['산책', '운동', '여행', '공원']], ['약속', ['약속', '모임', '친구', '저녁', '행사', '카페']],
  ];
  const moodRules: [string, string[]][] = [
    ['미니멀', ['미니멀', '심플', '단정', '깔끔']], ['캐주얼', ['캐주얼', '데일리', '가볍게']],
    ['포인트', ['포인트', '화려', '눈에 띄', '개성']], ['편안함', ['편안', '편하게', '여유']],
    ['로맨틱', ['로맨틱', '사랑스러', '여성스러']], ['클래식', ['클래식', '격식', '고급', '차분']],
    ['스트리트', ['스트리트', '힙', '트렌디']], ['스포티', ['스포티', '활동적', '운동']],
  ];
  const bestMatch = (rules: [string, string[]][], fallback: string) => rules
    .map(([value, words]) => ({ value, score: words.reduce((sum, word) => sum + (normalized.includes(word) ? word.length : 0), 0) }))
    .sort((a, b) => b.score - a.score)[0]?.score ? rules
      .map(([value, words]) => ({ value, score: words.reduce((sum, word) => sum + (normalized.includes(word) ? word.length : 0), 0) }))
      .sort((a, b) => b.score - a.score)[0].value : fallback;
  return {
    plan: /수업|학교/.test(normalized) ? '산책' : /약속/.test(normalized) ? '데이트' : bestMatch(planRules, current.plan),
    mood: /크리스마스|연말/.test(normalized) && /데이트|약속/.test(normalized) ? '로맨틱' : bestMatch(moodRules, current.mood),
  };
};
const getSeason = (date: string): Season => (['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'] as Season[])[Math.max(0, Number(date.slice(5, 7)) - 1)] || 'spring';
const neutral = new Set(['white', 'black', 'gray', 'beige', 'brown']);
function recommend(selected: number, conditions: Conditions | null, wardrobe: WardrobeItem[] = seedWardrobe, deleted: Set<string> = new Set()): Outfit[] {
  // An item click without an applied filter must not silently impose today's
  // weather, commute, or mood as mandatory recommendation conditions.
  const c = conditions ?? { ...defaults(), weather: 'mild' as Weather };
  const filtered = conditions !== null;
  const festive = /크리스마스|12월|연말/.test(c.prompt);
  const christmasDate = festive && /데이트|약속/.test(c.prompt);
  const formal = /발표|면접|미팅|회의/.test(c.prompt);
  const campus = /수업|학교/.test(c.prompt);
  const weather: Weather = /추운|추위|한파|눈/.test(c.prompt) || festive || c.weather === 'cold' ? 'cold' : /비/.test(c.prompt) ? 'rain' : getWeather(c);
  if (removedItems.has(selected) || deleted.has(wardrobe[selected].id)) return [];
  const by = (category: Category) => wardrobe.map((item, i) => item.category === category && !removedItems.has(i) && !deleted.has(item.id) && (item.ownership === 'owned' || i === selected) ? i : -1).filter(i => i >= 0);
  const planStyles: Record<string, Style[]> = { 출근: ['classic', 'minimal'], 약속: ['classic', 'statement'], 산책: ['casual', 'sporty'], 데이트: ['romantic', 'classic', 'statement'] };
  const moodStyles: Record<string, Style[]> = { 미니멀: ['minimal'], 캐주얼: ['casual'], 포인트: ['statement'], 편안함: ['sporty', 'casual'], 로맨틱: ['romantic'], 클래식: ['classic'], 스트리트: ['street'], 스포티: ['sporty'] };
  const scoreItem = (i: number) => {
    const item = wardrobe[i];
    return item.style.filter(s => planStyles[c.plan].includes(s)).length * 3
      + item.style.filter(s => moodStyles[c.mood].includes(s)).length * 5
      + (c.plan === '출근' && item.formality !== 'casual' ? 6 : c.plan === '산책' && item.formality === 'casual' ? 6 : 0)
      + (c.plan === '약속' && item.formality === 'smart-casual' ? 4 : 0)
      + (c.mood === '미니멀' && neutral.has(item.color) ? 4 : 0)
      + (item.weather.includes(weather) ? 3 : -8)
      + (weather === 'rain' && [1, 9, 15, 17].includes(i) ? 7 : 0);
  };
  const bases = [...by('top').flatMap(top => by('bottom').map(bottom => [top, bottom])), ...by('dress').map(dress => [dress])];
  const candidates: Outfit[] = [];
  for (const base of bases) for (const shoes of by('shoes')) for (const outer of [-1, ...by('outer')]) for (const bag of by('bag')) {
    const accessory = wardrobe[selected].category === 'accessory' ? selected : -1;
    const items = [...base, shoes, ...(outer < 0 ? [] : [outer]), bag, ...(accessory < 0 ? [] : [accessory])];
    if (!items.includes(selected) || (weather === 'cold' && outer < 0)) continue;
    if (weather === 'cold') {
      // Tights, thermals and extra layers are not in the recipe, so do not
      // assume they exist. Require covered legs and a clearly insulated outer.
      if (base.length!==2 || outer<0 || !isColdSuitable(wardrobe[base[0]],wardrobe[base[1]],wardrobe[outer],wardrobe[shoes])) continue;
    }
    if (campus && (outer < 0 || wardrobe[shoes].formality !== 'casual')) continue;
    if (formal && (base.length !== 2 || outer < 0 || wardrobe[base[0]].formality === 'casual' || wardrobe[outer].formality === 'casual')) continue;
    if (christmasDate && (!(items.some(i => wardrobe[i].style.includes('romantic') || wardrobe[i].color === 'red') || (base.length === 2 && coldTraits(wardrobe[base[1]]).longSkirt)) || wardrobe[shoes].formality === 'casual' || wardrobe[bag].formality === 'casual' || (base.includes(0) && base.includes(5)))) continue;
    if (weather === 'hot' && items.some(i => !wardrobe[i].weather.includes('hot'))) continue;
    const colors = new Set(items.map(i => wardrobe[i].color));
    const score = items.reduce((sum, i) => sum + scoreItem(i), 0) / items.length
      + (c.mood === '포인트' ? colors.size * 2 : -Math.max(0, colors.size - 3) * 2)
      + (weather === 'mild' && outer >= 0 ? 1 : 0)
      + (formal && base.includes(0) ? 15 : 0) + (formal && base.includes(5) ? 15 : 0)
      + (campus && outer >= 0 ? 8 : 0)
      + (weather === 'cold' && coldTraits(wardrobe[base[0]]).warmTop ? 10 : 0)
      + (c.plan === '산책' && base.includes(6) ? 14 : 0);
    const main = wardrobe[base[0]], shoe = wardrobe[shoes];
    candidates.push({ items, score, key: items.join('-'), visual: '',
      title: filtered ? `${main.colorLabel} × ${shoe.colorLabel}, ${c.mood} ${c.plan} 룩` : `${main.colorLabel} × ${shoe.colorLabel}, 데일리 룩`,
      tags: filtered ? [c.plan, c.mood, weatherLabels[weather].split(' · ')[0], main.colorLabel, shoe.colorLabel] : [main.colorLabel, shoe.colorLabel],
      reason: !filtered ? `${wardrobe[selected].name}을 활용해 ${items.filter(i => i !== selected).map(i => wardrobe[i].name).join(', ')}과 함께 조합했어요.` : christmasDate ? `크리스마스 데이트를 위해 ${main.name}와 ${shoe.name}${outer >= 0 ? `, ${wardrobe[outer].name}` : ''}을 조합했어요.${weather === 'cold' ? ' 긴 하의와 보온 아우터를 갖춘 겨울 코디예요.' : ''}` : weather === 'cold' ? `${main.name}와 ${wardrobe[base[1]].name}에 ${wardrobe[outer].name}을 더해 상체와 다리를 덮는 추운 날 ${c.plan} 코디예요.` : `${main.name}에 ${shoe.name}${outer >= 0 ? `와 ${wardrobe[outer].name}` : ''}를 연결해 ${weatherLabels[weather].split(' · ')[0]}의 ${formal ? '발표' : campus ? '수업' : c.plan} 일정에 맞췄어요.` });
  }
  candidates.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const results: Outfit[] = [];
  const seen = new Set<string>();
  while (results.length < 3 && candidates.length) {
    candidates.sort((a, b) => {
      const adjusted = (look: Outfit) => look.score - results.reduce((sum, other) => sum + look.items.filter(i => i !== selected && other.items.includes(i)).length * 2, 0);
      return adjusted(b) - adjusted(a) || a.key.localeCompare(b.key);
    });
    const next = candidates.shift()!;
    if (!seen.has(next.key)) { results.push(next); seen.add(next.key); }
  }
  return results.map(outfit => {
    const exact = completeLookCatalog.find(look => look.items.length === outfit.items.length && look.items.every(i => outfit.items.includes(i)));
    return { ...outfit, visual: exact?.visual || '' };
  });
}
const position = (index: number, mode: string) => mode === 'orbit'
  ? { x: (orbitArt[index] || [500 + ((index * 743) % 2700), 550 + ((index * 479) % 1600), 300])[0], y: (orbitArt[index] || [500 + ((index * 743) % 2700), 550 + ((index * 479) % 1600), 300])[1] }
  : { x: 250 + (index % 6) * 560, y: 430 + Math.floor(index / 6) * 570 };

function Cutout({ item, onContextMenuCapture }: { item: WardrobeItem; onContextMenuCapture?: (event: React.MouseEvent) => void }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label={item.name}><path d="M30 22 12 40 25 53 30 45V85H70V45L75 53 88 40 70 22 60 28H40Z" fill="#171717" /></svg>
    : <img src={item.image} alt={item.name} draggable={false} onContextMenuCapture={onContextMenuCapture} onError={() => setFailed(true)} className="pointer-events-none h-full w-full select-none object-contain drop-shadow-[0_7px_6px_rgba(0,0,0,0.09)] transition-[filter] duration-300 group-hover:drop-shadow-[0_12px_9px_rgba(0,0,0,0.14)]" />;
}

function ChoiceGroup({ label, values, value, change }: { label: string; values: string[]; value: string; change: (value: string) => void }) {
  return <fieldset className="min-w-0">
    <legend className="mb-0.5 font-sans text-xs font-normal tracking-[.02em]">{label}</legend>
    <div className="flex flex-wrap gap-x-1">
      {values.map(option => <button key={option} type="button" aria-pressed={value === option} onClick={() => change(option)} className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center px-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] ${value === option ? 'bg-[#171717] text-[#fffdf8]' : 'text-stone-600 hover:bg-black/5'}`}>{option}</button>)}
    </div>
  </fieldset>;
}

function FittingPreview({ outfit, selected, wardrobe }: { outfit: Outfit; selected: number; wardrobe: WardrobeItem[] }) {
  if (outfit.visual) return <div className="mx-auto flex h-[clamp(180px,calc(86dvh-240px),460px)] max-w-[360px] justify-center"><img src={`/images/model/${outfit.visual}-front.png`} alt={`${wardrobe[selected].name} 포함 착장`} className="h-full w-full object-contain" /></div>;
  return <GeminiFitting items={outfit.items.map(index => wardrobe[index])} selectedName={wardrobe[selected].name} mood={outfit.tags[1] || ''} />;
}

export default function App() {
  const [customItems, setCustomItems] = useState<SavedItem[]>(loadItems);
  const [purchasedIds, setPurchasedIds] = useState<string[]>(loadPurchased);
  useEffect(() => {
    let cancelled = false;
    const previous = loadItems().filter(item => item.extractedImage && !item.transparentVersion && item.image === item.extractedImage);
    void (async () => {
      for (const item of previous) {
        try {
          const image = await transparentBackground(item.extractedImage!);
          if (cancelled) return;
          const current = loadItems();
          const index = current.findIndex(saved => saved.id === item.id && saved.image === item.extractedImage && !saved.transparentVersion);
          if (index < 0) continue;
          current[index] = { ...current[index], image, extractedImage: image, transparentVersion: 1 };
          saveItems(current);
          setCustomItems(current);
        } catch { /* Keep the existing item if conversion or storage fails. */ }
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const [deletedIds, setDeletedIds] = useState<string[]>(() => { try { const value = JSON.parse(localStorage.getItem('fitzzle.deleted-items.v1') || '[]'); return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []; } catch { return []; } });
  const [rewear, setRewear] = useState<Record<string, SelectionMeta>>(() => loadRewear(customItems));
  const [itemMenu, setItemMenu] = useState<{id:string; x:number; y:number} | null>(null);
  const [wishDelete, setWishDelete] = useState<string | null>(null);
  const [menuError, setMenuError] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!itemMenu && !wishDelete) return;
    const dismiss = (event: PointerEvent) => { if (itemMenu && !menuRef.current?.contains(event.target as Node)) setItemMenu(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopImmediatePropagation(); setItemMenu(null); setWishDelete(null); setMenuError(''); } };
    window.addEventListener('pointerdown', dismiss, true); window.addEventListener('keydown', escape, true);
    return () => { window.removeEventListener('pointerdown', dismiss, true); window.removeEventListener('keydown', escape, true); };
  }, [itemMenu, wishDelete]);
  const menuPosition = (clientX:number, clientY:number) => ({
    x: Math.max(4,Math.min(clientX + 8,window.innerWidth-238)),
    y: Math.max(4,Math.min(clientY + 8,window.innerHeight-58)),
  });
  const openItemMenu = (event: React.MouseEvent, id:string) => {
    event.preventDefault(); event.stopPropagation();
    const {x,y}=menuPosition(event.clientX,event.clientY);
    // Keep the item under the pointer until Chrome has completed the native
    // right-click sequence; inserting the menu underneath it on mousedown can
    // make Chrome dispatch a second context menu when the button is released.
    window.setTimeout(() => setItemMenu({id,x,y}), 120);
  };
  const [rescued, setRescued] = useState<string[]>([]);
  useEffect(() => { localStorage.setItem(rewearKey, JSON.stringify(rewear)); }, [rewear]);
  useEffect(() => { const refresh = () => setRewear(loadRewear(loadItems())); window.addEventListener('focus', refresh); const timer = window.setInterval(refresh, 60000); return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer); }; }, []);
  const markSelected = (ids: string[], rescue = false) => {
    const now = new Date().toISOString();
    setRewear(current => { const next = { ...current }; for (const id of ids) next[id] = { ...next[id], createdAt: next[id]?.createdAt || now, lastSelectedAt: now, inRewearBox: false, ...(rescue ? { rescuedAt: now } : {}) }; return next; });
    if (rescue) { setRescued(ids); window.setTimeout(() => setRescued([]), 1800); }
  };
  const [adding, setAdding] = useState(false);
  const wardrobe = useMemo<WardrobeItem[]>(() => [...seedWardrobe.map(item => purchasedIds.includes(item.id) ? {...item, ownership:'owned' as const} : item), ...customItems.map((item, i): WardrobeItem => ({
    id: item.id, image: item.image, name: item.name, ownership: item.ownership === 'wishlist' ? 'wish' : 'owned',
    category: (item.category === 'skirt' ? 'bottom' : item.category === 'other' ? 'accessory' : item.category) as Category,
    color: item.color || 'other', colorLabel: item.color || '기타', style: item.styleTags as Style[], season: ['spring', 'summer', 'fall', 'winter'],
    formality: 'casual', weather: ['dry', 'rain', 'cold', 'mild', 'hot'], x: 500 + ((i * 743) % 2700), y: 550 + ((i * 479) % 1600), size: 300, rotation: 0,
  }))], [customItems,purchasedIds]);
  const [mode, setMode] = useState<'orbit' | 'list'>('orbit');
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [orbitLabels, setOrbitLabels] = useState<{index:number; rect:Rect; size:number}[]>([]);
  const [lookIndex, setLookIndex] = useState(0);
  const [conditions, setConditions] = useState<Conditions>(defaults);
  const [applied, setApplied] = useState<Conditions | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [weatherInfo, setWeatherInfo] = useState<WeatherInfo>(() => ({ kind: defaults().weather, label: weatherLabels[defaults().weather], source: 'estimate', loading: false }));
  const [expanded, setExpanded] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [intro, setIntro] = useState(true);
  const surface = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Chrome can dispatch contextmenu after a hover label or the custom menu
    // has appeared under the pointer. Cancel the native menu before React runs.
    const blockNativeMenu = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, [contenteditable="true"]')) return;
      event.preventDefault();
      const item = target instanceof Element ? target.closest<HTMLElement>('[data-wardrobe-id], [data-orbit-label]') : null;
      if (item) {
        const id = item.dataset.wardrobeId || item.dataset.orbitLabel;
        if (id) {
          event.stopImmediatePropagation();
          const {x,y}=menuPosition(event.clientX,event.clientY);
          window.setTimeout(()=>setItemMenu({id,x,y}),120);
        }
      }
    };
    document.addEventListener('contextmenu', blockNativeMenu, { capture: true, passive: false });
    return () => document.removeEventListener('contextmenu', blockNativeMenu, true);
  }, []);
  const palette = useRef<HTMLDivElement>(null);
  const recommendation = useRef<HTMLElement>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const itemButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const panFrame = useRef<number | null>(null);
  const pendingPan = useRef({ x: 0, y: 0 });
  const gesture = useRef({ x: 0, y: 0, distance: 0, moved: false });
  const boxItems = useMemo(() => wardrobe.filter((item, index) => !removedItems.has(index) && !deletedIds.includes(item.id) && item.ownership === 'owned' && rewear[item.id]?.inRewearBox).map(item => ({ ...item, lastSelectedAt: rewear[item.id].lastSelectedAt })), [wardrobe, deletedIds, rewear]);
  const deleted = useMemo(() => new Set([...deletedIds, ...boxItems.map(item => item.id)]), [deletedIds, boxItems]);
  const visible = useMemo(() => wardrobe.map((_, i) => i).filter(i => !removedItems.has(i) && !deleted.has(wardrobe[i].id)), [wardrobe, deleted]);
  const layout = useMemo(() => layoutOrbit(visible.map(i => wardrobe[i])), [visible, wardrobe]);
  const boardWidth = mode === 'orbit' ? layout.width : 3400;
  const boardHeight = mode === 'orbit' ? layout.height : Math.max(2400, 430 + Math.ceil(visible.length / 6) * 570);
  const base = viewport.width < 800 ? .45 : Math.min((viewport.width - 100) / boardWidth, (viewport.height - 170) / boardHeight, .8);
  const scale = base * view.zoom;
  // Map the existing useful canvas zoom range onto the reference's wider dot range.
  // This keeps garments legible while showing the same dense dots at maximum zoom-out.
  const dotZoom = view.zoom < 1 ? .3 + .7 * (view.zoom - minZoom) / (1 - minZoom) : view.zoom;
  const ranked = useMemo(() => wardrobe.map((_, i) => recommend(i, applied, wardrobe, deleted)), [applied, wardrobe, deleted]);
  const connected = selected === null ? [] : ranked[selected];
  const activeOutfit = connected[lookIndex % Math.max(1, connected.length)];
  const compatible = new Set(activeOutfit?.items || []);
  const getPosition = (index: number) => mode === 'orbit' ? layout.positions.get(wardrobe[index].id)! : position(visible.indexOf(index), mode);
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      const container=surface.current;
      if (!container) return;
      const origin=container.getBoundingClientRect();
      const bounds=visible.flatMap(index=>{
        const node=itemButtons.current[index];
        if (!node) return [];
        const r=node.getBoundingClientRect();
        return [{index,rect:{left:r.left-origin.left,top:r.top-origin.top,right:r.right-origin.left,bottom:r.bottom-origin.top}}];
      });
      const context=document.createElement('canvas').getContext('2d');
      const factor=Math.max(.55,Math.min(1.15,view.zoom*.72));
      const fontSize=14*factor;
      if (context) context.font=`400 ${fontSize}px "DM Sans", "Noto Sans KR", sans-serif`;
      const placed:{index:number;rect:Rect;size:number}[]=[];
      const active = selected === null ? [] : [selected];
      if (hovered !== null && hovered !== selected) active.push(hovered);
      for (const index of active) {
        const target=bounds.find(b=>b.index===index);
        if (!target || !wardrobe[index]) continue;
        const width=Math.min(270*factor,Math.max(64*factor,(context?.measureText(wardrobe[index].name).width || wardrobe[index].name.length*fontSize)+24*factor));
        const obstacles=[...bounds.filter(b=>b.index!==index).map(b=>b.rect),...placed.map(label=>label.rect)];
        const image=itemButtons.current[index]?.querySelector('img');
        const itemRect=image ? visibleImageRect(image,origin) || target.rect : target.rect;
        const rect=placeOrbitLabel(itemRect,{width,height:25*factor},obstacles,{width:origin.width,height:origin.height},10*factor,index===selected);
        if (rect) placed.push({index,rect,size:factor});
      }
      setOrbitLabels(placed);
    };
    update();
    const onTransition = () => { cancelAnimationFrame(frame); frame=requestAnimationFrame(update); };
    const element=surface.current;
    element?.addEventListener('transitionend',onTransition);
    element?.addEventListener('load',onTransition,true);
    return ()=>{cancelAnimationFrame(frame);element?.removeEventListener('transitionend',onTransition);element?.removeEventListener('load',onTransition,true);};
  }, [selected, hovered, wardrobe, visible, layout, mode, view.x, view.y, view.zoom, scale, viewport.width, viewport.height]);
  const edges = new Map<string, [number, number]>();
  (activeOutfit ? [activeOutfit] : []).forEach(outfit => {
    outfit.items.slice(1).forEach((to, index) => {
      const from = outfit.items[index];
      if (visible.includes(from) && visible.includes(to)) edges.set([from, to].sort((a, b) => a - b).join('-'), [from, to]);
    });
  });
  const clear = (restoreFocus = false) => {
    if (restoreFocus && selected !== null) itemButtons.current[selected]?.focus({ preventScroll: true });
    setSelected(null);
  };
  const resetView = () => setView({ x: 0, y: 0, zoom: 1 });
  const resetConditions = () => { const next = defaults(); setConditions(next); setApplied(null); setCategoryFilter('all'); setSelected(null); setLookIndex(0); resetView(); };
  const applyRecommendation = (next: Conditions) => {
    const candidates = wardrobe.map((_, index) => ({ index, outfits: recommend(index, next, wardrobe, deleted) }))
      .filter(candidate => !removedItems.has(candidate.index) && !deleted.has(wardrobe[candidate.index].id) && wardrobe[candidate.index].ownership === 'owned')
      .filter(candidate => candidate.outfits.length > 0)
      .sort((a, b) => (b.outfits[0]?.score || -Infinity) - (a.outfits[0]?.score || -Infinity));
    setApplied({ ...next });
    setLookIndex(0);
    setSelected(candidates[0]?.index ?? null);
    resetView();
    setExpanded(false);
  };
  const changeLook = (delta: number) => setLookIndex(i => (i + delta + connected.length) % Math.max(1, connected.length));
  const zoom = (factor: number) => setView(v => ({ ...v, zoom: Math.max(minZoom, Math.min(2.5, v.zoom * factor)) }));
  const queuePan = (x: number, y: number) => {
    pendingPan.current.x += x;
    pendingPan.current.y += y;
    if (panFrame.current !== null) return;
    panFrame.current = requestAnimationFrame(() => {
      const delta = pendingPan.current;
      pendingPan.current = { x: 0, y: 0 };
      panFrame.current = null;
      setView(value => ({ ...value, x: value.x + delta.x, y: value.y + delta.y }));
    });
  };
  useEffect(() => {
    const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelected(null); };
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', escape);
    const timer = setTimeout(() => setIntro(false), 1000);
    return () => {
      window.removeEventListener('resize', resize); window.removeEventListener('keydown', escape); clearTimeout(timer);
      if (panFrame.current !== null) cancelAnimationFrame(panFrame.current);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const fallback = estimateWeather(conditions.date);
    setConditions(value => ({ ...value, weather: fallback }));
    setWeatherInfo({ kind: fallback, label: weatherLabels[fallback], source: 'estimate', loading: true });
    const loadWeather = async () => {
      const historical = conditions.date < today();
      const endpoint = historical ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
      const query = new URLSearchParams({
        latitude: '37.5665', longitude: '126.9780', start_date: conditions.date, end_date: conditions.date,
        daily: 'weather_code,temperature_2m_max,temperature_2m_min', timezone: 'Asia/Seoul',
      });
      try {
        const response = await fetch(`${endpoint}?${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Weather response unavailable');
        const data = await response.json();
        const maximum = Number(data.daily?.temperature_2m_max?.[0]);
        const minimum = Number(data.daily?.temperature_2m_min?.[0]);
        const code = Number(data.daily?.weather_code?.[0]);
        if (![maximum, minimum, code].every(Number.isFinite)) throw new Error('Weather data unavailable');
        const kind = weatherFromCode(code, maximum);
        setConditions(value => value.date === conditions.date ? ({ ...value, weather: kind }) : value);
        setWeatherInfo({ kind, label: `${weatherName(kind)} · ${Math.round(minimum)}–${Math.round(maximum)}°C`, source: 'forecast', loading: false });
      } catch (error) {
        if ((error as Error).name !== 'AbortError') setWeatherInfo({ kind: fallback, label: weatherLabels[fallback], source: 'estimate', loading: false });
      }
    };
    loadWeather();
    return () => controller.abort();
  }, [conditions.date]);
  useEffect(() => {
    if (selected === null || expanded) return;
    const focusable = () => Array.from(recommendation.current?.querySelectorAll<HTMLButtonElement>('button') || []);
    const closeButton = focusable()[0];
    closeButton?.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        setLookIndex(i => (i + (event.key === 'ArrowRight' ? 1 : -1) + connected.length) % Math.max(1, connected.length));
      }
      if (event.key === 'Tab') {
        const list = focusable(), first = list[0], last = list[list.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', trap);
    return () => { window.removeEventListener('keydown', trap); };
  }, [selected, applied, connected.length, expanded]);
  useEffect(() => {
    if (!expanded) return;
    const elements = () => Array.from(palette.current?.querySelectorAll<HTMLElement>('button, input, textarea') || []);
    elements()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
      if (event.key === 'Tab') {
        const list = elements(), first = list[0], last = list[list.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => { window.removeEventListener('keydown', handleKey); filterTrigger.current?.focus(); };
  }, [expanded]);
  useEffect(() => {
    const element = surface.current;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      setView(v => ({ ...v, zoom: Math.max(minZoom, Math.min(2.5, v.zoom * Math.exp(-event.deltaY * .001))) }));
    };
    element?.addEventListener('wheel', wheel, { passive: false });
    return () => element?.removeEventListener('wheel', wheel);
  }, []);
  const outfitRows = activeOutfit
    ? [...(activeOutfit.items.some(i => wardrobe[i].category === 'dress') ? ['원피스'] : ['상의', '하의']), '신발', '아우터', '가방', ...(activeOutfit.items.some(i => wardrobe[i].category === 'accessory') ? ['액세서리'] : [])]
    : [];

  return <main lang="ko" className="fixed inset-0 h-dvh w-full overflow-clip bg-[#FBFBF9] font-sans text-[#171717] selection:bg-[#171717] selection:text-[#F8F7F3]">
    <div aria-hidden="true" data-orbit-dots className="pointer-events-none absolute inset-0" style={{
      backgroundImage: `radial-gradient(circle, #d6d6cf ${1.4 * dotZoom}px, transparent ${1.4 * dotZoom + .2}px)`,
      backgroundSize: `${72 * dotZoom}px ${72 * dotZoom}px`,
      backgroundPosition: `${viewport.width / 2 * (1 - dotZoom) + view.x + 8 * dotZoom}px ${viewport.height / 2 * (1 - dotZoom) + view.y}px`,
      opacity: Math.min(1, dotZoom * 2),
    }} />
    <header className="pointer-events-none absolute left-0 top-0 z-0 px-5 py-5 md:px-9 md:py-10">
      <h1 className="text-[64px] font-extrabold leading-[.85] tracking-[-5px] md:text-[144px] md:tracking-[-11px] lg:text-[168px]">Fitzzle<span className="ml-1 inline-block h-2 w-2 bg-[#171717] md:ml-2 md:h-2.5 md:w-2.5" /></h1>
    </header>
    <nav className="absolute right-5 top-5 z-30 md:right-9 md:top-6" aria-label="옷장 보기"><div className="flex items-center gap-3 bg-[#FBFBF9] px-2"><div role="tablist" aria-label="옷장 레이아웃" className="flex gap-3">{(['orbit', 'list'] as const).map(m => <button role="tab" aria-selected={mode === m} key={m} onClick={() => { setMode(m); resetView(); }} className={`${control} gap-2 font-sans text-xs font-normal tracking-[.02em] ${mode === m ? 'text-[#171717]' : 'text-stone-600'}`}>{m.toUpperCase()}{mode === m && <span className="h-1 w-1 bg-[#171717]" />}</button>)}</div><button type="button" onClick={() => setAdding(true)} className="bg-[#171717] px-3 py-2 font-sans text-xs font-normal tracking-[.02em] text-white">+ ADD ITEM</button></div></nav>
    <WardrobeTransfer />
    {adding && <AddItem onClose={() => setAdding(false)} onSave={item => { const next = [...customItems, item]; saveItems(next); setCustomItems(next); markSelected([item.id]); setAdding(false); }} />}
    {itemMenu && <div ref={menuRef} role="menu" className="fixed z-[110] w-[230px] max-w-[calc(100vw-8px)] border border-black/15 bg-[#FBFBF9] p-1 shadow-lg" style={{left:itemMenu.x,top:Math.min(itemMenu.y,window.innerHeight-100)}}>
      {wardrobe.find(value=>value.id===itemMenu.id)?.ownership==='wish' && <button type="button" role="menuitem" className="w-full px-3 py-3 text-left text-xs hover:bg-black/5" onClick={()=>{const id=itemMenu.id;const now=new Date().toISOString();try {const current=customItems.find(item=>item.id===id);if(current){const next=customItems.map(item=>item.id===id?{...item,ownership:'owned' as const}:item);saveItems(next);setCustomItems(next);}else{const next=[...new Set([...purchasedIds,id])];localStorage.setItem(purchasedKey,JSON.stringify(next));setPurchasedIds(next);}const metadata={...rewear,[id]:{...rewear[id],createdAt:rewear[id]?.createdAt||now,lastSelectedAt:now,inRewearBox:false}};localStorage.setItem(rewearKey,JSON.stringify(metadata));setRewear(metadata);setItemMenu(null);setLookIndex(0);}catch{setMenuError('변경 내용을 저장하지 못했어요. 다시 시도해 주세요.');setItemMenu(null);}}}>구매 완료 · 내 옷장에 추가</button>}
      <button type="button" role="menuitem" className="w-full px-3 py-3 text-left text-xs hover:bg-black/5" onClick={() => { const item=wardrobe.find(value=>value.id===itemMenu.id); if(!item)return; if(item.ownership==='wish'){setWishDelete(item.id);setItemMenu(null);return;} const now=new Date().toISOString(); const next={...rewear,[item.id]:{...rewear[item.id],createdAt:rewear[item.id]?.createdAt||now,lastSelectedAt:rewear[item.id]?.lastSelectedAt||now,inRewearBox:true}}; try {localStorage.setItem(rewearKey,JSON.stringify(next));setRewear(next);setItemMenu(null);setSelected(null);setHovered(null);setLookIndex(0);} catch {setItemMenu(null);setMenuError('상태를 저장하지 못했어요. 다시 시도해 주세요.');} }}>{wardrobe.find(value=>value.id===itemMenu.id)?.ownership==='wish'?'DELETE WISH ITEM':'SEND TO REWEAR BOX'}</button></div>}
    {wishDelete && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/35 p-4"><section role="alertdialog" aria-modal="true" aria-labelledby="wish-delete-title" className="w-full max-w-sm rounded-xl bg-[#FBFBF9] p-6 shadow-xl"><h2 id="wish-delete-title" className="text-base">이 위시 아이템을 완전히 삭제할까요?</h2><p className="mt-2 text-sm text-stone-600">이 작업은 되돌릴 수 없습니다.</p>{menuError && <p role="alert" className="mt-2 text-sm text-red-700">{menuError}</p>}<div className="mt-6 flex justify-end gap-3"><button className="px-4 py-2" onClick={()=>{setWishDelete(null);setMenuError('');}}>취소</button><button className="bg-[#171717] px-4 py-2 text-white" onClick={()=>{const item=wardrobe.find(value=>value.id===wishDelete);if(!item||item.ownership!=='wish')return;try {const nextCustom=customItems.filter(value=>value.id!==wishDelete);const nextDeleted=[...new Set([...deletedIds,wishDelete])];const nextRewear={...rewear};delete nextRewear[wishDelete];saveItems(nextCustom);localStorage.setItem('fitzzle.deleted-items.v1',JSON.stringify(nextDeleted));localStorage.setItem(rewearKey,JSON.stringify(nextRewear));setCustomItems(nextCustom);setDeletedIds(nextDeleted);setRewear(nextRewear);setSelected(null);setHovered(null);setLookIndex(0);setWishDelete(null);setMenuError('');}catch{setMenuError('삭제 내용을 저장하지 못했어요. 다시 시도해 주세요.');}}}>삭제</button></div></section></div>}
    {menuError && !wishDelete && <div role="alert" className="fixed left-1/2 top-4 z-[120] -translate-x-1/2 bg-[#FBFBF9] p-3 text-sm text-red-700 shadow-lg" onClick={()=>setMenuError('')}>{menuError}</div>}

    <div ref={surface} className={`absolute inset-0 z-10 overflow-clip touch-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      onClick={event => { if (!gesture.current.moved && !(event.target as HTMLElement).closest('button')) clear(); }}
      onPointerDown={event => {
        if ((event.target as HTMLElement).closest('button') || event.button !== 0) return;
        event.preventDefault();
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        gesture.current = { x: event.clientX, y: event.clientY, distance: 0, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
      }}
      onPointerMove={event => {
        const old = pointers.current.get(event.pointerId);
        if (!old) return;
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (Math.hypot(event.clientX - gesture.current.x, event.clientY - gesture.current.y) > 5) gesture.current.moved = true;
        const points = [...pointers.current.values()];
        if (points.length === 2) {
          const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
          if (gesture.current.distance) zoom(distance / gesture.current.distance);
          gesture.current.distance = distance;
        } else queuePan(event.clientX - old.x, event.clientY - old.y);
      }}
      onPointerUp={event => {
        pointers.current.delete(event.pointerId); gesture.current.distance = 0;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        if (!pointers.current.size) setDragging(false);
      }}
      onPointerCancel={event => {
        pointers.current.delete(event.pointerId); gesture.current.distance = 0;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        if (!pointers.current.size) setDragging(false);
      }}>
      <div className="absolute left-1/2 top-1/2 origin-center" style={{ width:boardWidth, height:boardHeight, transform: `translate(calc(-50% + ${view.x}px), calc(-50% + ${view.y}px)) scale(${scale})` }}>
        {activeOutfit && <svg viewBox={`0 0 ${boardWidth} ${boardHeight}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={`추천 코디 ${lookIndex + 1}, ${edges.size}개의 연결`}>
          <g>
          {[...edges.entries()].map(([key, [a, b]]) => {
            const start = getPosition(a), end = getPosition(b);
            return <g key={key} data-connection={`${wardrobe[a].id}:${wardrobe[b].id}`}><line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#171717" strokeOpacity=".45" strokeWidth="1" vectorEffect="non-scaling-stroke" /></g>;
          })}
          </g>
        </svg>}
        {visible.map(index => {
          const item = wardrobe[index], point = getPosition(index);
          const dimension = mode === 'orbit' ? layout.positions.get(item.id)!.size : 230;
          const isSelected = selected === index;
          const outfitDimmed = selected !== null && !compatible.has(index);
          const categoryDimmed = selected === null && categoryFilter !== 'all' && item.category !== categoryFilter;
          return <button key={item.id} data-wardrobe-id={item.id} ref={element => { itemButtons.current[index] = element; }} aria-label={`${item.name}${item.ownership === 'wish' ? ', WISH' : ', 내 옷장'}, 코디 연결 보기`} aria-pressed={isSelected}
            onContextMenuCapture={event=>openItemMenu(event,item.id)}
            onPointerEnter={event => { if (hoverTimer.current) clearTimeout(hoverTimer.current); if (event.pointerType !== 'touch') setHovered(index); }}
            onPointerLeave={() => { hoverTimer.current=setTimeout(()=>setHovered(value => value === index ? null : value),250); }}
            onFocus={() => setHovered(index)}
            onBlur={() => setHovered(value => value === index ? null : value)}
            onPointerDown={event => {
              event.stopPropagation();
            }}
            onClick={event => {
              event.stopPropagation();
              markSelected([item.id]); setSelected(index); setLookIndex(0);
            }}
            className={`group absolute min-h-11 min-w-11 cursor-pointer outline-none transition-[left,top,width,opacity] duration-200 hover:z-30 focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-[#171717] motion-reduce:transition-none ${isSelected ? 'z-30' : ''}`}
            style={{ left: point.x, top: point.y, width: dimension, transform: 'translate(-50%,-50%)', opacity: outfitDimmed ? .18 : categoryDimmed ? .24 : 1 }}>
            {rescued.includes(item.id) && <span className="pointer-events-none absolute -top-8 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap bg-[#171717] px-3 py-1 text-[12px] text-white">BACK IN ORBIT</span>}
            {item.ownership === 'wish' && <span className="pointer-events-none absolute -inset-3 border border-dashed border-[#77736C]/60"><span className="absolute left-2 bg-[#FBFBF9] font-sans font-normal tracking-[.02em]" style={{ top: -14 / scale, paddingInline: 4 / scale, fontSize: 12 / scale }}>WISH</span></span>}
            <span className="block aspect-square rotate-[var(--tilt)] transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:rotate-0 group-hover:scale-[1.025] group-focus-visible:-translate-y-1.5 group-focus-visible:rotate-0 group-focus-visible:scale-[1.025] motion-reduce:transition-none"
              style={{ '--tilt': `${isSelected || mode === 'list' ? 0 : item.rotation}deg` } as React.CSSProperties}><Cutout item={item} onContextMenuCapture={event=>openItemMenu(event,item.id)} /></span>
          </button>;
        })}
        {mode === 'list' && [710, 1280, 1850].map(y => <div key={y} className="pointer-events-none absolute left-[100px] right-[100px] border-t border-[#171717]/15" style={{ top: y }} />)}
      </div>
      <div className="pointer-events-none absolute inset-0 z-30" aria-hidden="true">{orbitLabels.map(({index,rect,size})=><span key={wardrobe[index].id} data-orbit-label={wardrobe[index].id} onContextMenuCapture={event=>openItemMenu(event,wardrobe[index].id)} onPointerEnter={()=>{if(hoverTimer.current)clearTimeout(hoverTimer.current);setHovered(index);}} onPointerLeave={()=>setHovered(value=>value===index?null:value)} onClick={event=>{event.stopPropagation();markSelected([wardrobe[index].id]);setSelected(index);setLookIndex(0);}} className="pointer-events-auto absolute flex cursor-pointer items-center justify-center overflow-hidden whitespace-nowrap bg-white font-sans font-normal text-[#171717] shadow-[0_2px_3px_rgba(0,0,0,0.06),0_8px_18px_rgba(0,0,0,0.045)]" style={{left:rect.left,top:rect.top,width:rect.right-rect.left,height:rect.bottom-rect.top,paddingInline:12*size,fontSize:14*size,borderRadius:8*size,lineHeight:1}}><span className="overflow-hidden text-ellipsis">{wardrobe[index].name}</span></span>)}</div>
    </div>

    <RewearBox items={boxItems} onRescue={ids => markSelected(ids, true)} onDiscard={ids => {
      const nextCustom = customItems.filter(item => !ids.includes(item.id));
      const nextDeleted = [...new Set([...deletedIds, ...ids])];
      try { saveItems(nextCustom); localStorage.setItem('fitzzle.deleted-items.v1', JSON.stringify(nextDeleted));
        setCustomItems(nextCustom); setDeletedIds(nextDeleted); setRewear(current => { const next = { ...current }; ids.forEach(id => delete next[id]); return next; }); setSelected(null); setLookIndex(0);
      } catch { window.alert('삭제 내용을 저장하지 못했어요. 다시 시도해 주세요.'); }
    }} />
    <nav aria-label="Wardrobe categories" className="category-strip absolute bottom-4 left-1/2 z-30 max-w-[calc(100%-220px)] -translate-x-1/2 overflow-x-auto max-md:bottom-20 max-md:max-w-[calc(100%-24px)]">
      <div className="flex min-w-max items-center gap-3 md:gap-5" role="group">
        {categoryNavigation.map(category => <button key={category.value} type="button" aria-pressed={categoryFilter === category.value}
          onClick={() => { setCategoryFilter(category.value); setSelected(null); }}
          className={`${control} border-b px-1 font-sans text-xs font-normal tracking-[.02em] transition-colors ${categoryFilter === category.value ? 'border-[#171717] text-[#171717]' : 'border-transparent text-[#77736C] hover:text-[#171717]'}`}>
          {category.label}
        </button>)}
      </div>
    </nav>

    <button ref={filterTrigger} aria-expanded={expanded} aria-controls={expanded ? 'conditions' : undefined} aria-haspopup="dialog" onClick={() => setExpanded(true)} className={`${control} absolute bottom-8 left-5 z-30 gap-6 bg-[#FBFBF9] px-1 font-sans text-xs font-normal tracking-[.02em] md:left-9`}>OUTFIT FILTER <span aria-hidden="true" className="text-xl">+</span></button>
    {expanded && <div className="absolute inset-0 z-50" onClick={() => setExpanded(false)}>
      <div ref={palette} role="dialog" aria-modal="true" aria-labelledby="filter-title" className="absolute bottom-4 left-4 flex max-h-[calc(100dvh-40px)] w-[calc(100%-2rem)] max-w-[390px] flex-col overflow-hidden rounded-[20px] border border-[#171717] bg-[#FBFBF9] p-0 shadow-[0_12px_48px_rgba(0,0,0,0.12)] md:bottom-24 md:left-9 md:max-h-[calc(100dvh-130px)]" onClick={event => event.stopPropagation()}>
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-black/15 px-6"><h2 id="filter-title" className="text-lg font-medium">TODAY’S EDIT</h2><button aria-label="필터 닫기" onClick={() => setExpanded(false)} className={`${control} -mr-2 text-2xl`}>×</button></div>
        <form id="conditions" className="min-h-0 overflow-y-auto overscroll-contain px-6 py-3"
          onSubmit={event => { event.preventDefault(); const next=conditions.prompt.trim() ? {...conditions,...inferConditions(conditions.prompt,conditions)} : conditions; setConditions(next); applyRecommendation(next); }}>
          <div className="grid grid-cols-1 gap-3">
          <div><label className="block font-sans text-xs font-normal tracking-[.02em]">DATE & WEATHER
            <input required aria-label="날짜 선택" type="date" value={conditions.date} onChange={event => setConditions(v => ({ ...v, date: event.target.value }))} className="mt-1 min-h-9 w-full border-b border-[#77736C]/40 bg-transparent font-sans text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]" />
          </label>
          <div className="mt-1 flex min-h-9 items-center justify-between border-b border-[#77736C]/30 text-sm" aria-live="polite"><span>서울</span><span className="text-[#77736C]">{weatherInfo.loading ? '날씨 불러오는 중…' : weatherInfo.label}</span></div>
          {weatherInfo.source === 'estimate' && !weatherInfo.loading && <p className="mt-1 text-[11px] text-[#77736C]">예보 범위 밖의 날짜는 계절 기준 예상값을 사용해요.</p>}</div>
          <ChoiceGroup label="TODAY’S PLAN" values={plans} value={conditions.plan} change={plan => setConditions(v => ({ ...v, plan }))} />
          <div>
            <ChoiceGroup label="YOUR MOOD" values={moods} value={conditions.mood} change={mood => setConditions(v => ({ ...v, mood }))} />
            <label className="mt-2 block font-sans text-xs font-normal tracking-[.02em]">DESCRIBE YOUR DAY
              <textarea value={conditions.prompt} onChange={event => setConditions(v => ({ ...v, prompt: event.target.value }))} placeholder="예: 비 오는 날 친구와 편한 저녁 약속" rows={2} className="mt-1 w-full resize-none border border-black/15 bg-transparent p-2 font-sans text-sm leading-normal outline-none placeholder:text-[#77736C] focus-visible:ring-2 focus-visible:ring-[#171717]" />
            </label>
          </div>
          </div>
          <button type="submit" className={`${control} mt-3 w-full bg-[#171717] px-4 text-sm text-[#FFFDF8]`}>코디 추천</button>
          <div className="flex items-center justify-between"><span className="text-xs text-stone-600">큐레이션 기반 AI 데모</span><button type="button" onClick={resetConditions} className={`${control} text-xs underline underline-offset-4`}>조건 초기화</button></div>
        </form>
      </div>
    </div>}

    {(visible.length === 0 || (applied && selected === null && !ranked.some(looks => looks.length))) && <section role="status" className="absolute left-1/2 top-1/2 z-20 w-[min(82vw,460px)] -translate-x-1/2 -translate-y-1/2 bg-[#FBFBF9] p-5 text-center">
      <p className="mb-5 font-mono text-xs tracking-widest">NO CONNECTIONS, YET.</p><p className="text-lg leading-relaxed">현재 옷장에는 이 조건에 정확히 맞는 조합이 부족해요.</p><button className={`${control} mt-5 border-b border-[#171717] text-sm`} onClick={resetConditions}>조건 초기화 <span className="ml-5">↗</span></button>
    </section>}
    {selected !== null && <section ref={recommendation} role="dialog" aria-modal={viewport.width < 800} aria-labelledby="recommendation-title"
      className="absolute bottom-0 right-0 z-40 flex h-[88dvh] w-full flex-col overflow-hidden rounded-t-[20px] border border-[#171717] bg-[#FBFBF9] shadow-[0_12px_48px_rgba(0,0,0,0.12)] motion-safe:animate-[drawer-in_280ms_ease-out_both] md:bottom-auto md:right-5 md:top-[max(80px,9dvh)] md:h-[min(86dvh,calc(100dvh-100px))] md:w-[400px] md:rounded-[20px]">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-black/15 px-6"><h2 id="recommendation-title" className="text-lg font-medium">추천 코디</h2><button className={`${control} -mr-2 text-2xl`} aria-label="추천 코디 닫기" onClick={() => clear(true)}>×</button></div>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pb-3">
        <div className="flex min-h-6 items-center justify-center pt-2"><span aria-live="polite" aria-atomic="true" data-look-counter className="font-sans text-sm font-normal tracking-[.02em]">{String(connected.length ? lookIndex + 1 : 0).padStart(2, '0')} / {String(connected.length).padStart(2, '0')}</span></div>
        {activeOutfit && <div key={activeOutfit.key} data-active-outfit={activeOutfit.key} className="motion-safe:animate-[look-change_180ms_ease-out_both]">
        {wardrobe[selected].ownership === 'wish' && <p className="text-center text-xs text-stone-600">위시 아이템을 내 옷장에 추가했을 때 활용할 수 있는 코디예요.</p>}
        <div className="relative mt-0"><button disabled={connected.length < 2} aria-label="이전 코디" onClick={() => changeLook(-1)} className={`${control} absolute -left-3 top-1/2 z-40 -translate-y-1/2 text-xl disabled:cursor-default disabled:text-stone-500`}>←</button><FittingPreview outfit={activeOutfit} selected={selected} wardrobe={wardrobe} /><button disabled={connected.length < 2} aria-label="다음 코디" onClick={() => changeLook(1)} className={`${control} absolute -right-3 top-1/2 z-40 -translate-y-1/2 text-xl disabled:cursor-default disabled:text-stone-500`}>→</button></div>
        <h3 className="mt-2 text-lg font-medium leading-snug tracking-tight">{activeOutfit.title}</h3>
        <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0">{activeOutfit.tags.map((tag, i) => <span key={`${tag}-${i}`} className="border-b border-[#171717]/30 px-1 py-1 text-xs">{tag}</span>)}</div>
        <p className="mt-4 text-sm leading-relaxed text-stone-600">{activeOutfit.reason}</p>
        <h4 className="mb-1 mt-7 border-b border-[#171717] pb-3 text-sm font-medium">착장 정보</h4>
        {outfitRows.map(slot => {
          const index = activeOutfit.items.find(i => categoryLabels[wardrobe[i].category] === slot);
          return <div key={slot} className="flex min-h-20 items-center gap-3 border-b border-black/10 py-2">
            <span className="w-12 shrink-0 text-xs text-stone-600">{slot}</span>
            {index !== undefined ? <><div className="h-14 w-14 shrink-0"><Cutout item={wardrobe[index]} /></div><div className="min-w-0"><button type="button" className="text-left text-sm underline-offset-4 hover:underline" onClick={() => { markSelected([wardrobe[index].id]); setSelected(index); setLookIndex(0); }}>{wardrobe[index].name}</button><p className="mt-1 font-mono text-xs text-stone-600">{index === selected ? 'SELECTED · ' : ''}{wardrobe[index].ownership.toUpperCase()}</p></div></> : <><div className="h-12 w-12 shrink-0 border border-dashed border-stone-400" /><p className="text-sm text-stone-600">이 조합에서는 생략했어요</p></>}
          </div>;
        })}
        </div>}
        {connected.length < 3 && <div role="status" className="my-6 border-t border-black/20 pt-5"><p className="text-sm leading-relaxed">조건에 맞는 조합이 아직 부족해요. 다른 분위기나 일정을 선택해보세요.</p><button onClick={resetConditions} className={`${control} mt-3 text-sm underline underline-offset-4`}>조건 초기화</button></div>}
        <p className="mt-5 font-mono text-xs text-stone-600">FITZZLE CURATION</p>
      </div>
    </section>}

    <footer className="pointer-events-none absolute bottom-0 right-0 z-30 flex items-end justify-end px-5 pb-5 pt-2 md:px-9 md:pb-7">
      <div className="pointer-events-auto flex items-end gap-5">
        <div className="relative mb-2 hidden h-12 w-20 overflow-hidden border border-[#77736C]/50 lg:block" aria-label="현재 캔버스 위치">{visible.map(i => <span key={i} className="absolute h-0.5 w-1 bg-[#77736C]" style={{ left: `${getPosition(i).x / boardWidth * 100}%`, top: `${getPosition(i).y / boardHeight * 100}%` }} />)}<span className="absolute left-4 top-2 h-7 w-11 border border-[#171717]" style={{ transform: `translate(${-view.x / 35}px,${-view.y / 35}px) scale(${1 / view.zoom})` }} /></div>
        <div><p className="text-right font-mono text-xs text-stone-600">{Math.round(view.zoom * 100)}%</p><div className="flex"><button aria-label="축소" onClick={() => zoom(1 / 1.2)} className={`${control} text-xl`}>−</button><button aria-label="확대" onClick={() => zoom(1.2)} className={`${control} text-xl`}>+</button><button aria-label="캔버스 위치 초기화" onClick={resetView} className={`${control} text-xl`}>↺</button></div></div>
      </div>
    </footer>
    <span className="sr-only" role="status">{selected === null ? applied ? `${visible.length}개의 옷이 조건과 일치합니다.` : '' : `${wardrobe[selected].name} 선택됨. 연결 가능한 코디 ${connected.length}개.`}</span>
    {intro && <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[#FBFBF9] motion-safe:animate-[intro_1s_ease-in-out_forwards]"><p className="text-8xl font-extrabold tracking-[-7px]">Fitzzle.</p></div>}
  </main>;
}
