import { createHash } from 'node:crypto';
const categories={top:'top or shirt',bottom:'trousers or bottoms',outer:'outerwear',dress:'dress',skirt:'skirt',shoes:'shoes',bag:'bag',accessory:'accessory',other:'the main single item'};
const allowedStyles=new Set(['minimal','casual','romantic','street','classic','sporty','statement']);
const cache=new Map(), pending=new Map();
const reply=(res,status,data)=>{console.info(`[Fitzzle] POST /api/extract-garment → ${status}`);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
const prompt=category=>`Use the uploaded image as the visual reference. Extract only the selected item category: ${categories[category]}. Remove the person, face, skin, hands, other clothing items, accessories, background, text, and surroundings. Preserve the selected item's exact color, material, silhouette, proportions, pattern, neckline, sleeves, and visible details as closely as possible. Present the complete item centered, straight and neatly arranged in a balanced, natural e-commerce product photograph, with comfortable space around it. Do not twist, crop or scatter the item. ${category === 'shoes' ? 'Show one matching pair of shoes neatly side by side at a consistent natural angle and scale, with toes pointing in the same direction. Keep both shoes fully visible; preserve the original heel and toe shape.' : ['top','bottom','outer','dress','skirt'].includes(category) ? 'Lay the garment flat and neatly aligned, preserving its natural shape.' : 'Arrange the item neatly in a natural product-view position, preserving its original shape.'} Create a clean e-commerce product cutout on a completely uniform solid pure magenta #FF00FF background, with no gradient, texture, shadow or other background colors. Keep the entire item clearly distinct from the background, preserving all white and light-colored fabric, folds and edges. Do not use magenta on the item unless it is present in the reference. Do not add logos, text, or new design details.`;
const namingGuide='Write a natural, concise Korean wardrobe name: color + clearly visible fit, material or detail + item type. For pants distinguish 부츠컷 팬츠, 와이드 팬츠, 스트레이트 팬츠, 슬림 팬츠 or 조거 팬츠 when the leg silhouette is clearly visible; use 팬츠 or 데님 when uncertain. Use the standard terms 스틸레토 힐, 펌프스, 플랫 슈즈, 로퍼 or 스니커즈 when visibly appropriate; do not invent Korean words. Check spelling before returning. Examples: "블랙 부츠컷 팬츠", "아이보리 와이드 팬츠", "블랙 스틸레토 힐", "아이보리 플리스 재킷", "그레이 브이넥 니트". Only infer material, fit and details that are visually clear; otherwise use a general name. Do not infer brand names, logos, or unobserved details. Name only the selected item.';
function normalizeSuggestedName(value, category) {
 if (typeof value !== 'string') return '';
 let name=value.replace(/\s+/g,' ').trim();
 if (category === 'shoes') name=name.replace(/스레토|스틸레또|스틸래토/g,'스틸레토');
 return name.slice(0,80);
}
async function gemini(model,body,key,fetcher) { const r=await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body),signal:AbortSignal.timeout(120000)}); console.info(`[Fitzzle] Gemini 응답 상태: ${r.status}`); if(!r.ok) {const e=new Error('upstream');e.status=r.status;try {const data=await r.json();const reasons=(data.error?.details || []).map(detail=>detail.reason || '');if(reasons.includes('API_KEY_INVALID') || reasons.includes('API_KEY_SERVICE_BLOCKED')) e.status=401;} catch {} throw e;} return r.json(); }
async function generate(data,mime,category,key,fetcher,env) {
 const part={inlineData:{mimeType:mime,data}};
 let detection=null;
 if(!category) {
  detection=await gemini(env.GEMINI_VISION_MODEL || 'gemini-3.5-flash-lite',{contents:[{parts:[{text:`Identify the single most prominent clothing item or accessory in this image for a wardrobe. ${namingGuide} Return only JSON: {"category":"top|bottom|outer|dress|skirt|shoes|bag|accessory|other", "name":"Korean item name", "color":"Korean primary color", "styleTags":["minimal", "casual", "romantic", "street", "classic", "sporty", "statement"]}. Choose one exact category from the list; use other if unclear. Choose at most three relevant style tags.`},part]}],generationConfig:{responseMimeType:'application/json',temperature:0}},key,fetcher);
  try { const obj=JSON.parse(detection?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('') || '{}'); if(typeof obj.category!=='string'||!Object.hasOwn(categories,obj.category))throw new Error('invalid'); category=obj.category; } catch { throw new Error('category_unavailable'); }
 }
 const image=gemini(env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image',{contents:[{parts:[{text:prompt(category)},part]}],generationConfig:{responseModalities:['TEXT','IMAGE']}},key,fetcher);
 const tags=detection ? Promise.resolve(detection) : gemini(env.GEMINI_VISION_MODEL || 'gemini-3.5-flash-lite',{contents:[{parts:[{text:`Describe only the selected category ${categories[category]} from this image. ${namingGuide} Return JSON only: {"name": "Korean item name", "color": "Korean primary color", "styleTags": ["minimal", "casual", "romantic", "street", "classic", "sporty", "statement"]}. Pick at most 3 applicable style tags from this exact list. Do not infer another category.`},part]}],generationConfig:{responseMimeType:'application/json',temperature:0}},key,fetcher).catch(()=>null);
 const [result,metadata]=await Promise.all([image,tags]);
 const parts=result.candidates?.flatMap(c=>c.content?.parts || []) || [];
 const pic=parts.find(p=>p.inlineData?.data && /^image\/(png|webp|jpeg)$/.test(p.inlineData.mimeType))?.inlineData;
 if(!pic) throw new Error('no image');
 let suggested={name:'',color:'',styleTags:[]};
 try {const obj=JSON.parse(metadata?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('') || '{}'); suggested={name:normalizeSuggestedName(obj.name,category),color:typeof obj.color==='string'?obj.color.slice(0,40):'',styleTags:Array.isArray(obj.styleTags)?obj.styleTags.filter(x=>allowedStyles.has(x)).slice(0,3):[]};} catch {}
 return {image:`data:${pic.mimeType};base64,${pic.data}`,category,suggestions:suggested,background:'magenta'};
}
export async function extractHandler(req,res,fetcher=fetch,env=process.env) {
 if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(res,405,{error:'POST 요청만 지원합니다.'});}
 if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)return reply(res,403,{error:'허용되지 않은 요청입니다.'});}catch{return reply(res,403,{error:'허용되지 않은 요청입니다.'});}}
 const key=env.GEMINI_API_KEY;
 console.info(`[Fitzzle] Gemini API 키 설정: ${key ? '있음' : '없음'}`);
 if(!key)return reply(res,503,{error:'AI 이미지 정리 기능을 설정 중입니다. 원본으로 등록할 수 있어요.'});
 try {
  let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>14*1024*1024)return reply(res,413,{error:'이미지가 너무 커요. 10MB 이하 이미지를 사용해 주세요.'});chunks.push(chunk);}
  const {image,category,regenerate}=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(typeof image!=='string'||(category && !Object.hasOwn(categories,category)))return reply(res,400,{error:'이미지와 카테고리를 확인해 주세요.'});
  const m=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(image);
  if(!m)return reply(res,400,{error:'PNG, JPEG 또는 WebP 이미지를 사용해 주세요.'});
  const bytes=Buffer.from(m[2],'base64');if(!bytes.length||bytes.length>10*1024*1024)return reply(res,413,{error:'이미지는 10MB 이하로 선택해 주세요.'});
  const id=createHash('sha256').update('garment-neat-names-v2').update(category || 'auto').update(m[1]).update(bytes).digest('hex');
  if(!regenerate && cache.has(id))return reply(res,200,{...cache.get(id),cached:true});
  let task=!regenerate && pending.get(id);
  if(!task){task=generate(m[2],m[1],category,key,fetcher,env); if(!regenerate)pending.set(id,task);}
  try{const result=await task;cache.delete(id);cache.set(id,result);while(cache.size>12)cache.delete(cache.keys().next().value);return reply(res,200,{...result,cached:false});}finally{if(pending.get(id)===task)pending.delete(id);}
 } catch(e){const status=e?.status; if(e?.message==='category_unavailable')return reply(res,422,{error:'아이템 종류를 확인하지 못했어요. 카테고리를 직접 선택해 주세요.'}); if(status===401 || status===403)return reply(res,401,{error:'Gemini API 키 인증에 실패했어요. 서버의 API 키와 사용 권한을 확인해 주세요.'}); if(status===429)return reply(res,429,{error:'요청 한도에 도달했어요. 잠시 후 다시 시도하거나 원본으로 등록해 주세요.'}); if(status===404)return reply(res,502,{error:'Gemini 이미지 모델을 사용할 수 없어요. 서버의 모델 설정을 확인해 주세요.'}); return reply(res,502,{error:'이미지 정리를 완료하지 못했어요. 다시 시도하거나 원본으로 등록해 주세요.'});}
}

