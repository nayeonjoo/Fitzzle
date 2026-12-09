import { useEffect, useRef, useState } from 'react';
import { transparentBackground } from './transparentBackground';

export type SavedItem = { id: string; image: string; originalImage: string; extractedImage?: string; transparentVersion?: number; ownership: 'owned' | 'wishlist'; category: string; name: string; color: string; styleTags: string[]; createdAt: string; seasons?: string[] };
const storageKey = 'fitzzle.custom-items.v1';
export function loadItems(): SavedItem[] { try { const v=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(v)?v.map((item:SavedItem)=>({...item,image:item.image||item.extractedImage||''})):[]; } catch { return []; } }
export function saveItems(items:SavedItem[]) { localStorage.setItem(storageKey,JSON.stringify(items.map(item=>item.image===item.extractedImage?{...item,image:''}:item))); }
const categories=[['top','상의'],['bottom','하의'],['outer','아우터'],['dress','원피스'],['skirt','스커트'],['shoes','신발'],['bag','가방'],['accessory','액세서리'],['other','기타']];
const styles=[['minimal','미니멀'],['casual','캐주얼'],['romantic','페미닌'],['street','스트리트'],['classic','포멀'],['sporty','스포티'],['statement','포인트']];
const readImage=(file:File)=>new Promise<string>((resolve,reject)=>{if(!['image/png','image/jpeg','image/webp'].includes(file.type))return reject(new Error('PNG, JPEG 또는 WebP 이미지를 선택해 주세요.'));const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('이미지를 읽지 못했어요.'));reader.readAsDataURL(file);});
async function compactImage(src:string, max:number, transparent:boolean):Promise<string> {
  const blob=await (await fetch(src)).blob(); const bitmap=await createImageBitmap(blob);
  try { const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height)); const canvas=document.createElement('canvas'); canvas.width=Math.max(1,Math.round(bitmap.width*scale)); canvas.height=Math.max(1,Math.round(bitmap.height*scale)); const ctx=canvas.getContext('2d'); if(!ctx)throw new Error('이미지를 처리하지 못했어요.'); ctx.drawImage(bitmap,0,0,canvas.width,canvas.height); return canvas.toDataURL('image/webp',transparent?.88:.8); } finally { bitmap.close(); }
}

export default function AddItem({onClose,onSave}:{onClose:()=>void;onSave:(item:SavedItem)=>void}) {
  const [image,setImage]=useState('');const [ownership,setOwnership]=useState<''|'owned'|'wishlist'>('');const [category,setCategory]=useState('');
  const [loading,setLoading]=useState(false);const [extracted,setExtracted]=useState('');const [name,setName]=useState('');const [color,setColor]=useState('');const [style,setStyle]=useState<string[]>([]);const [error,setError]=useState('');
  const version=useRef(0);const autoStarted=useRef('');const input=useRef<HTMLInputElement>(null);const dialog=useRef<HTMLDivElement>(null);
  const clearImage=()=>{version.current++;autoStarted.current='';setImage('');setExtracted('');setLoading(false);setCategory('');setName('');setColor('');setStyle([]);setError('');};
  async function receive(file?:File) {
    if(!file)return;const current=++version.current;autoStarted.current='';setExtracted('');setImage('');setCategory('');setName('');setColor('');setStyle([]);setError('');setLoading(false);
    try {const result=await readImage(file);if(current===version.current)setImage(result);} catch(e) {if(current===version.current)setError((e as Error).message);}
  }
  async function extract(regenerate=false, selectedCategory=category) {
    if(!image||loading)return;const current=++version.current;setLoading(true);setError('');
    try {
      const response=await fetch('/api/extract-garment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image,category:selectedCategory,regenerate})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||typeof data.image!=='string')throw new Error(data.error||'AI 이미지 정리 기능을 설정 중입니다. 원본으로 등록할 수 있어요.');
      if(current!==version.current)return;
      if(!categories.some(([value])=>value===data.category))throw new Error('카테고리를 확인하지 못했어요. 직접 선택해 주세요.');
      const transparent=await transparentBackground(data.image,data.background==='magenta');
      if(current!==version.current)return;
      setCategory(data.category);setExtracted(transparent);
      if(data.suggestions){setName(data.suggestions.name||'');setColor(data.suggestions.color||'');setStyle(data.suggestions.styleTags||[]);}
    } catch(e){if(current===version.current)setError((e as Error).message||'이미지 정리에 실패했어요. 원본으로 등록할 수 있어요.');}
    finally{if(current===version.current)setLoading(false);}
  }
  useEffect(()=>{if(image && ownership && autoStarted.current!==image){autoStarted.current=image;void extract();}},[image,ownership]);
  useEffect(()=>()=>{version.current++;},[]);
  useEffect(()=>{dialog.current?.focus();const paste=(e:ClipboardEvent)=>{const file=Array.from(e.clipboardData?.items||[]).find(x=>x.type.startsWith('image/'))?.getAsFile();if(file){e.preventDefault();void receive(file);}};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();onClose();}};window.addEventListener('paste',paste);window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('paste',paste);window.removeEventListener('keydown',key,true);};},[onClose]);
  const toggle=(v:string)=>setStyle(current=>current.includes(v)?current.filter(x=>x!==v):[...current,v]);
  const chip=(active:boolean)=>`border px-3 py-2 text-sm ${active?'border-[#171717] bg-[#171717] text-white':'border-stone-300 hover:border-black'}`;
  const submit=async()=>{if(!image||!ownership||!category||loading)return;setLoading(true);setError('');try{const original=await compactImage(image,900,false);const result=extracted?await compactImage(extracted,900,true):undefined;onSave({id:crypto.randomUUID(),image:result||original,originalImage:original,extractedImage:result,transparentVersion:result?1:undefined,ownership,category,name:name.trim()||`새 ${categories.find(c=>c[0]===category)?.[1]||'아이템'}`,color:color.trim(),styleTags:style,createdAt:new Date().toISOString()});}catch{setError('저장 공간이 부족하거나 사용할 수 없어요. 브라우저 저장 공간을 확인해 주세요.');}finally{setLoading(false);}};

  return <div className="fixed inset-0 z-[100]" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="add-title" className="absolute bottom-0 right-0 flex h-[88dvh] w-full flex-col overflow-hidden rounded-t-[20px] border border-[#171717] bg-[#FBFBF9] shadow-[0_12px_48px_rgba(0,0,0,0.12)] outline-none motion-safe:animate-[drawer-in_280ms_ease-out_both] md:bottom-auto md:right-5 md:top-[max(80px,9dvh)] md:h-[min(86dvh,calc(100dvh-100px))] md:w-[400px] md:rounded-[20px]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-black/15 px-6"><h2 id="add-title" className="text-lg font-medium">내 아이템 추가</h2><button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 inline-flex h-11 w-11 items-center justify-center text-2xl">×</button></header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
        <section><h3 className="mb-2 text-sm font-medium">이미지 등록</h3>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={e=>{void receive(e.target.files?.[0]);e.target.value='';}} />
          {!image ? <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void receive(e.dataTransfer.files[0]);}} className="border border-dashed border-stone-400 px-4 py-8 text-center"><p className="text-sm leading-relaxed">이미지를 끌어 놓거나<br/>캡처 후 붙여넣기</p><button type="button" className="mt-3 min-h-9 text-sm underline underline-offset-4" onClick={()=>input.current?.click()}>이미지 선택</button></div> : <>
            <div className="grid grid-cols-2 gap-3 text-sm"><div><div className="mb-2 flex items-center justify-between"><p>원본 이미지</p><button type="button" className="text-xs text-stone-600 underline underline-offset-2" onClick={clearImage}>삭제</button></div><div className="flex h-40 items-center justify-center bg-white/50"><img src={image} alt="원본 이미지" className="h-full w-full object-contain" /></div></div><div><p className="mb-2">정리된 아이템</p><div className="flex h-40 items-center justify-center rounded bg-[#e9e9e6] p-2 text-center">{loading?<p role="status" className="text-stone-600">AI가 이미지를 정리하고 있어요…</p>:extracted?<img src={extracted} alt="정리된 아이템" className="h-full w-full object-contain"/>:<p className="text-xs leading-relaxed text-stone-600">정리 후 이미지가 표시됩니다</p>}</div></div></div>
            {error && !loading && <button type="button" onClick={()=>void extract()} className="mt-2 text-sm underline underline-offset-4">다시 시도</button>}
          </>}
          {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </section>
        <section><h3 className="mb-2 text-sm font-medium">아이템 구분 · 필수</h3><div className="flex gap-2">{([['owned','구매한 옷'],['wishlist','위시 아이템']] as const).map(([v,l])=><button type="button" key={v} aria-pressed={ownership===v} onClick={()=>setOwnership(v)} className={chip(ownership===v)}>{l}</button>)}</div></section>
        <fieldset disabled={loading}><legend className="mb-2 text-sm font-medium">카테고리</legend><label className="sr-only" htmlFor="item-category">카테고리</label><select id="item-category" value={category} onChange={e=>{const next=e.target.value;if(category!==next){version.current++;setCategory(next);setExtracted('');setError('');if(image && ownership && next)void extract(false,next);}}} className="min-h-10 w-full border-b border-stone-300 bg-transparent py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#171717]"><option value="">AI가 자동 선택</option>{categories.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></fieldset>
        <fieldset disabled={loading} className="space-y-4"><legend className="text-sm font-medium">아이템 정보</legend><label className="block text-sm">이름<input value={name} onChange={e=>setName(e.target.value)} placeholder="예: 화이트 셔츠" className="mt-1 w-full border border-stone-300 bg-transparent p-2" /></label><label className="block text-sm">색상<input value={color} onChange={e=>setColor(e.target.value)} placeholder="직접 입력" className="mt-1 w-full border border-stone-300 bg-transparent p-2" /></label><div><p className="mb-2 text-sm">스타일</p><div className="flex flex-wrap gap-2">{styles.map(([v,l])=><button type="button" key={v} aria-pressed={style.includes(v)} onClick={()=>toggle(v)} className={chip(style.includes(v))}>{l}</button>)}</div></div></fieldset>
        {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="button" disabled={!image||!ownership||!category||loading} onClick={()=>void submit()} className="min-h-11 w-full bg-[#171717] p-3 text-sm text-white disabled:cursor-not-allowed disabled:opacity-30">{loading?'처리 중…':'등록하기'}</button>
      </div>
    </div>
  </div>;
}
