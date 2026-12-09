import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const categories = { top:'top', bottom:'bottoms', outer:'outerwear', dress:'dress', shoes:'shoes', bag:'bag', accessory:'accessory' };
const hairstyles = [
  'long softly layered hair worn loose with a natural center part',
  'long loose waves with airy see-through bangs',
  'long straight hair with soft curtain bangs framing the face',
  'long soft waves with side-swept bangs',
  'a relaxed low ponytail with curtain bangs and loose face-framing strands',
  'a casual mid-height ponytail with wispy bangs and natural volume',
  'a loose high ponytail with soft face-framing strands, never tightly slicked back',
  'a softly tousled high bun made from long hair with airy bangs',
  'a relaxed low bun made from long hair with loose face-framing strands',
  'a half-up hairstyle with long flowing hair and curtain bangs',
  'long hair loosely held back with a claw clip and soft face-framing strands',
  'a loose long braid over one shoulder with wispy bangs',
];
const moodHair = { '미니멀':[0,2,4,8,9,10], '캐주얼':[0,1,4,5,9,10,11], '포인트':[1,2,3,6,7,9], '편안함':[0,4,5,7,8,10,11], '로맨틱':[1,2,3,7,8,9,11], '클래식':[0,2,3,4,8,9], '스트리트':[2,5,6,7,10,11], '스포티':[0,4,5,6,7,11] };
const cache = new Map(), pending = new Map();
function send(res, status, body) { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(body)); }

export async function fittingHandler(req, res, fetcher = fetch, env = process.env, getModelData = async () => (await readFile(fileURLToPath(new URL('../public/images/fitting-samples/model.png', import.meta.url)))).toString('base64')) {
  if (req.method !== 'POST') return send(res, 405, {error:'POST 요청만 지원합니다.'});
  if (req.headers.origin) { try { if (new URL(req.headers.origin).host !== req.headers.host) return send(res,403,{error:'허용되지 않은 요청입니다.'}); } catch { return send(res,403,{error:'허용되지 않은 요청입니다.'}); } }
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) return send(res,503,{error:'Gemini API 키가 설정되지 않았어요.'});
  try {
    let bytes = 0; const chunks = [];
    for await (const chunk of req) { bytes += chunk.length; if (bytes > 16*1024*1024) return send(res,413,{error:'이미지가 너무 커요.'}); chunks.push(chunk); }
    const {items, mood} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const hairChoices = Object.hasOwn(moodHair, mood) ? moodHair[mood] : hairstyles.map((_,index)=>index);
    if (!Array.isArray(items) || !items.length || items.length > 7) return send(res,400,{error:'코디 아이템을 확인해 주세요.'});
    const references = items.map(item => {
      if (!item || !Object.hasOwn(categories,item.category) || typeof item.image !== 'string') throw new Error('invalid');
      const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(item.image);
      if (!match || match[2].length > 4*1024*1024) throw new Error('invalid');
      return {category:item.category, mime:match[1], data:match[2]};
    });
    const model = env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image';
    if (!/^[a-z0-9.-]+$/i.test(model)) return send(res,503,{error:'이미지 모델 설정을 확인해 주세요.'});
    const signature = createHash('sha256').update(JSON.stringify([model,'fitting-v5-verified',mood,references])).digest('hex');
    if (cache.has(signature)) return send(res,200,{image:cache.get(signature),cached:true});
    let task = pending.get(signature);
    if (!task) {
      task = (async () => {
        const modelData = await getModelData();
        const hair = hairstyles[hairChoices[parseInt(signature.slice(0,8),16) % hairChoices.length]];
        const prompt = `Create one photorealistic full-length fashion lookbook photograph. Use the first image as the identity reference for the adult female model: preserve her recognizable face and body proportions. Dress her in all the referenced garments, naturally worn on her body, never pasted on. Preserve garment color, pattern, silhouette and fabric. Preserve the exact visible length of every garment in its reference: a long or midi dress, skirt or coat must never become a mini length, and full-length trousers must reach the ankles. Do not add unreferenced tights or layers. If a coat is present, wear it open so the outfit is visible. If a bag is present, carry it naturally. Hair: ${hair}; always retain long hair, never short hair or a bob. Full body, straight-on front view, standing at attention with legs close together and feet next to each other, parallel and pointing forward. Relaxed shoulders and arms, natural pose, body anatomically correct, head and feet fully in frame. Use a perfectly uniform solid vivid magenta #FF00FF chroma-key backdrop without gradient, shadow, or floor. Ensure the vivid magenta appears only in the backdrop, not in the model, clothing or skin. Soft light, no text, no unreferenced clothing or accessories. One person only.`;
        const parts = [{text:prompt},{text:'Identity reference for the same model:'},{inlineData:{mimeType:'image/png',data:modelData}}, ...references.flatMap(item => [{text:`Wear this exact ${categories[item.category]}:`},{inlineData:{mimeType:item.mime,data:item.data}}])];
        const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts}],generationConfig:{responseModalities:['TEXT','IMAGE'],imageConfig:{aspectRatio:'2:3'}}}),signal:AbortSignal.timeout(120000)});
        if (!response.ok) { const e = new Error('upstream'); e.status = response.status; throw e; }
        const data = await response.json(); const part = data.candidates?.flatMap(c=>c.content?.parts||[]).find(p=>p.inlineData?.data && /^image\/(png|jpeg|webp)$/.test(p.inlineData.mimeType))?.inlineData;
        if (!part) throw new Error('no image');
        const verificationParts = [{text:'Inspect the first image of the model wearing an outfit. Compare it to every numbered reference item. Each item must be visibly worn or carried, with matching category, color and garment length. Treat a long or midi dress, skirt or coat rendered as a mini or a full-length pant rendered as shorts as missing. A coat must be visibly worn on top of the other clothing, not omitted. Return JSON only: {"allPresent":true or false,"missing":["item category", ...]}. Be strict if an item is obscured or missing.'},{inlineData:{mimeType:part.mimeType,data:part.data}},...references.flatMap(item=>[{text:`Required ${categories[item.category]} reference:`},{inlineData:{mimeType:item.mime,data:item.data}}])];
        const verifyResponse = await fetcher('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts:verificationParts}],generationConfig:{responseMimeType:'application/json',temperature:0}}),signal:AbortSignal.timeout(60000)});
        if (!verifyResponse.ok) throw new Error('verification');
        const verification = await verifyResponse.json();
        const verdictText = verification.candidates?.flatMap(c=>c.content?.parts||[]).find(p=>typeof p.text==='string')?.text;
        let verdict; try { verdict=JSON.parse(verdictText); } catch { throw new Error('verification'); }
        if (verdict?.allPresent !== true || !Array.isArray(verdict.missing) || verdict.missing.length) throw new Error('missing item');
        return `data:${part.mimeType};base64,${part.data}`;
      })();
      pending.set(signature, task);
    }
    try { const image = await task; cache.set(signature,image); while(cache.size>20) cache.delete(cache.keys().next().value); return send(res,200,{image,cached:false}); }
    finally { if (pending.get(signature) === task) pending.delete(signature); }
  } catch (error) {
    if (error?.message === 'missing item') return send(res,422,{error:'생성된 착장에 일부 아이템이 빠져 이미지를 표시하지 않았어요. 다시 시도해 주세요.'});
    if (error?.message === 'verification') return send(res,502,{error:'착장 아이템을 확인하지 못해 이미지를 표시하지 않았어요. 다시 시도해 주세요.'});
    if (error?.message === 'invalid' || error instanceof SyntaxError) return send(res,400,{error:'코디 이미지 형식을 확인해 주세요.'});
    if (error?.status === 429) return send(res,429,{error:'Gemini 사용량 한도에 도달했어요. 잠시 후 다시 시도해 주세요.'});
    if (error?.status === 401 || error?.status === 403) return send(res,401,{error:'Gemini API 키 또는 모델 사용 권한을 확인해 주세요.'});
    if (error?.status === 404) return send(res,502,{error:'이미지 생성 모델을 사용할 수 없어요.'});
    return send(res,502,{error:'착장 이미지를 생성하지 못했어요. 다시 시도해 주세요.'});
  }
}
