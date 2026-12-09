import { useRef, useState } from 'react';
import { loadItems, saveItems, type SavedItem } from './AddItem';

const rewearKey = 'fitzzle.rewear.v1';
const validItem = (value: unknown): value is SavedItem => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && !!item.id && typeof item.name === 'string' &&
    typeof item.image === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(item.image) &&
    typeof item.originalImage === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(item.originalImage) &&
    (item.extractedImage === undefined || typeof item.extractedImage === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(item.extractedImage)) &&
    (item.ownership === 'owned' || item.ownership === 'wishlist') && typeof item.category === 'string' &&
    typeof item.color === 'string' && Array.isArray(item.styleTags) && item.styleTags.every(tag => typeof tag === 'string') && typeof item.createdAt === 'string';
};

export default function WardrobeTransfer() {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const download = () => {
    try {
      const items = loadItems();
      if (!items.length) { setMessage('이 브라우저에 직접 등록한 아이템이 없어요.'); return; }
      const allMeta = JSON.parse(localStorage.getItem(rewearKey) || '{}');
      const rewear = Object.fromEntries(items.filter(item => allMeta[item.id]).map(item => [item.id, allMeta[item.id]]));
      const file = new Blob([JSON.stringify({ format: 'fitzzle-wardrobe', version: 1, items, rewear })], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a'); link.href = url; link.download = 'fitzzle-wardrobe.json'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`${items.length}개 아이템을 파일로 저장했어요.`);
    } catch { setMessage('옷장을 저장하지 못했어요. 다시 시도해 주세요.'); }
  };
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 50 * 1024 * 1024) throw new Error('파일이 너무 커요.');
      const data = JSON.parse(await file.text());
      if (data?.format !== 'fitzzle-wardrobe' || data.version !== 1 || !Array.isArray(data.items) || !data.items.every(validItem)) throw new Error('Fitzzle 옷장 파일을 확인해 주세요.');
      const current = loadItems(); const ids = new Set(current.map(item => item.id));
      const added = (data.items as SavedItem[]).filter(item => !ids.has(item.id) && (ids.add(item.id), true));
      if (!added.length) { setMessage('가져올 새 아이템이 없어요.'); return; }
      const previous = localStorage.getItem('fitzzle.custom-items.v1');
      try {
        saveItems([...current, ...added]);
        const meta = JSON.parse(localStorage.getItem(rewearKey) || '{}');
        if (data.rewear && typeof data.rewear === 'object' && !Array.isArray(data.rewear)) for (const item of added) {
          const value = data.rewear[item.id];
          if (value && typeof value === 'object' && typeof value.lastSelectedAt === 'string' && typeof value.createdAt === 'string' && typeof value.inRewearBox === 'boolean') meta[item.id] = value;
        }
        localStorage.setItem(rewearKey, JSON.stringify(meta));
      } catch (error) {
        if (previous === null) localStorage.removeItem('fitzzle.custom-items.v1'); else localStorage.setItem('fitzzle.custom-items.v1', previous);
        throw error;
      }
      window.alert(`${added.length}개 아이템을 가져왔어요. 기존 아이템도 유지됩니다.`);
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error && error.message.includes('파일') ? error.message : '아이템을 가져오지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); }
    finally { if (input.current) input.current.value = ''; }
  };
  return <div className="absolute right-5 top-[76px] z-30 flex flex-wrap items-center justify-end gap-3 bg-[#FBFBF9] px-2 py-1 text-xs md:right-9 md:top-[76px]">
    <button type="button" className="underline underline-offset-4" onClick={download}>옷장 내보내기</button>
    <button type="button" className="underline underline-offset-4" onClick={() => input.current?.click()}>옷장 가져오기</button>
    <input ref={input} type="file" accept="application/json,.json" className="hidden" onChange={event => void upload(event.target.files?.[0])} />
    {message && <span role="status" className="basis-full text-right text-stone-600">{message}</span>}
  </div>;
}
