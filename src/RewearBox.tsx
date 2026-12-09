import { useEffect, useState } from 'react';

export type BoxItem = { id: string; name: string; image: string; lastSelectedAt: string };
export default function RewearBox({ items, onRescue, onDiscard }: { items: BoxItem[]; onRescue: (ids: string[]) => void; onDiscard: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { const handle = (event: KeyboardEvent) => { if (event.key === 'Escape') { if (confirming) setConfirming(false); else setOpen(false); } }; window.addEventListener('keydown', handle); return () => window.removeEventListener('keydown', handle); }, [confirming]);
  const ids = items.map(item => item.id);
  const chosen = checked.filter(id => ids.includes(id));
  return <>
    <button type="button" aria-label={`THE BOX, ${items.length}개 아이템`} onClick={() => { setChecked([]); setOpen(true); }} className="absolute bottom-20 left-5 z-30 flex w-32 flex-col items-center gap-1 text-[#171717] md:bottom-24 md:left-9">
      <span className="relative mb-1 whitespace-nowrap rounded-full bg-white px-4 py-1 font-sans text-xs font-normal leading-none tracking-[.02em] shadow-[0_2px_8px_rgba(0,0,0,0.08)] after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-x-[5px] after:border-t-[6px] after:border-x-transparent after:border-t-white after:content-['']">UNWORN {String(items.length).padStart(2, '0')}</span>
      <img src="/images/rewear-box.png" alt="" draggable={false} className={`w-28 object-contain ${items.length ? 'motion-safe:animate-[box-wiggle_5s_ease-in-out_infinite]' : ''}`} />
    </button>
    {open && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4" onClick={() => setOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="rewear-title" className="flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-[20px] border border-[#171717] bg-[#FBFBF9] shadow-xl" onClick={event => event.stopPropagation()}>
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-black/15 px-6"><h2 id="rewear-title" className="text-lg">THE REWEAR BOX</h2><button aria-label="닫기" className="h-11 w-11 text-2xl" onClick={() => setOpen(false)}>×</button></header>
      <div className="min-h-0 overflow-y-auto px-6 py-4"><p className="text-sm">한동안 선택되지 않았던 옷들이에요.</p><p className="mt-1 text-xs text-stone-500">최근 14일 동안 Orbit에서 선택되지 않은 아이템을 모았습니다.</p>
        {items.length > 0 ? <><label className="mt-5 flex items-center gap-3 border-b border-black/15 pb-3 text-sm"><input type="checkbox" checked={chosen.length === items.length} onChange={e => setChecked(e.target.checked ? ids : [])} />전체 선택</label>{items.map(item => <label key={item.id} className="flex items-center gap-4 border-b border-black/10 py-3"><input type="checkbox" checked={chosen.includes(item.id)} onChange={e => setChecked(current => e.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} /><img src={item.image} alt="" className="h-16 w-16 object-contain" /><span><span className="block text-sm">{item.name}</span><span className="mt-1 block text-xs text-stone-500">최근 {Math.max(0, Math.floor((Date.now() - Date.parse(item.lastSelectedAt)) / 86400000))}일 동안 선택되지 않았어요.</span></span></label>)}</> : <p className="py-12 text-center text-sm text-stone-500">상자에 담긴 아이템이 없어요.</p>}
      </div><div className="flex shrink-0 gap-2 border-t border-black/15 p-4"><button disabled={!chosen.length} onClick={() => {onRescue(chosen); setChecked([]); setOpen(false);}} className="flex-1 bg-[#171717] px-4 py-3 text-sm text-white disabled:opacity-30">RESCUE</button><button disabled={!chosen.length} onClick={() => setConfirming(true)} className="flex-1 border border-[#171717] px-4 py-3 text-sm disabled:opacity-30">DISCARD</button></div>
    </section></div>}
    {confirming && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"><section role="alertdialog" aria-modal="true" aria-labelledby="discard-title" className="w-full max-w-sm rounded-xl bg-[#FBFBF9] p-6 shadow-xl"><h2 id="discard-title" className="text-base">선택한 {chosen.length}개 아이템을 옷장에서 완전히 삭제할까요?</h2><p className="mt-2 text-sm text-stone-600">이 작업은 되돌릴 수 없습니다.</p><div className="mt-6 flex justify-end gap-3"><button onClick={() => setConfirming(false)} className="px-4 py-2">취소</button><button onClick={() => { onDiscard(chosen); setChecked([]); setConfirming(false); }} className="bg-[#171717] px-4 py-2 text-white">삭제</button></div></section></div>}
    <style>{`@keyframes box-wiggle { 0%, 90%, 100% { transform: rotate(0); } 92% { transform: rotate(-3deg); } 96% { transform: rotate(3deg); } }`}</style>
  </>;
}
