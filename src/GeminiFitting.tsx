import { useEffect, useState } from 'react';
import { transparentBackground } from './transparentBackground';

type Garment = { id: string; image: string; name: string; category: string };
const memory = new Map<string, string>();

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('fitzzle-fitting-cache', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('images');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function cacheGet(key: string): Promise<string | undefined> {
  if (memory.has(key)) return memory.get(key);
  try {
    const db = await database();
    return await new Promise((resolve, reject) => { const tx=db.transaction('images','readonly'); const request=tx.objectStore('images').get(key); request.onsuccess=()=>resolve(typeof request.result === 'string' ? request.result : undefined); request.onerror=()=>reject(request.error); tx.oncomplete=()=>db.close(); });
  } catch { return undefined; }
}
async function cachePut(key: string, value: string) {
  memory.set(key, value);
  try { const db=await database(); await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').put(value,key);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};}); } catch { /* The image remains usable for this session. */ }
}

async function imageReference(src: string): Promise<string> {
  if (!src.startsWith('data:image/') && !src.startsWith('/images/')) throw new Error('아이템 이미지를 불러올 수 없어요.');
  const response = await fetch(src);
  if (!response.ok) throw new Error('아이템 이미지를 불러올 수 없어요.');
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
    const canvas=document.createElement('canvas'); canvas.width=Math.max(1,Math.round(bitmap.width*scale)); canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d'); if (!ctx) throw new Error('아이템 이미지를 처리하지 못했어요.');
    ctx.fillStyle='#FAF8F1';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.9);
  } finally { bitmap.close(); }
}

export default function GeminiFitting({items,selectedName,mood}:{items:Garment[];selectedName:string;mood:string}) {
  const signature=JSON.stringify([mood,items.map(item=>[item.id,item.category,item.image]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
  const [result,setResult]=useState<{signature:string;image:string}|null>(null);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController(); let active=true;
    setError(''); setResult(null);
    const timer=window.setTimeout(()=>{void (async()=>{
      try {
        const sorted=[...items].sort((a,b)=>a.id.localeCompare(b.id));
        const references=await Promise.all(sorted.map(async item=>({category:item.category,image:await imageReference(item.image)})));
        const encoded=new TextEncoder().encode(JSON.stringify(['fitzzle-look-v5-verified',mood,references]));
        const digest=await crypto.subtle.digest('SHA-256',encoded);
        const key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
        const transparentKey=`${key}:transparent-v2`;
        const saved=await cacheGet(transparentKey);
        if (!active) return;
        if(saved){setResult({signature,image:saved});return;}
        const original=await cacheGet(key);
        if (!active) return;
        if(original){const image=await transparentBackground(original,true); await cachePut(transparentKey,image); if(active)setResult({signature,image});return;}
        const response=await fetch('/api/fitting-room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:references,mood}),signal:controller.signal});
        const data=await response.json().catch(()=>({}));
        if(!response.ok || typeof data.image!=='string') throw new Error(data.error || '착장 이미지를 생성하지 못했어요.');
        void cachePut(key,data.image);
        const image=await transparentBackground(data.image,true);
        void cachePut(transparentKey,image);
        if(active)setResult({signature,image});
      } catch(e) { if(active && (e as Error).name!=='AbortError')setError((e as Error).message || '착장 이미지를 생성하지 못했어요.'); }
    })();},500);
    return ()=>{active=false;window.clearTimeout(timer);controller.abort();};
  },[signature,retry]);
  const image=result?.signature===signature ? result.image : '';
  return <div data-dynamic-fitting={items.map(item=>item.id).join(',')} aria-busy={!image && !error}>
    <div className="mx-auto flex h-[clamp(180px,calc(86dvh-240px),460px)] max-w-[360px] items-center justify-center">
      {image ? <img src={image} alt={`${selectedName} 포함 AI 착장 이미지`} className="h-full w-full object-contain" /> :
        <div role="status" className="px-4 text-center text-sm text-stone-500">{error ? <>{error}<button type="button" onClick={()=>setRetry(value=>value+1)} className="block min-h-11 mx-auto underline">다시 시도</button></> : 'AI가 코디를 입히고 있어요…'}</div>}
    </div>
    {image && <p className="mt-1 text-center text-xs text-stone-500">AI 착장 이미지</p>}
  </div>;
}
