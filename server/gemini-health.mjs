const messages = {
  missing_key: 'GEMINI_API_KEY 환경변수 없음',
  auth_error: 'Gemini API 인증 실패',
  model_unavailable: '선택한 Gemini 모델 접근 불가',
  quota: 'Gemini API 사용량 또는 요청 한도 초과',
  network: '네트워크 오류',
  upstream: 'Gemini API 응답 오류',
  success: 'Gemini 서버 연결 완료',
};
const send = (res, status, code, detail) => {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify({code, message:messages[code], ...(detail ? {detail} : {})}));
};
export async function geminiHealth(req, res, fetcher = fetch, env = process.env) {
  if (req.method !== 'POST') { res.setHeader('Allow','POST'); return send(res,405,'upstream'); }
  if (req.headers.origin) { try { if (new URL(req.headers.origin).host !== req.headers.host) return send(res,403,'upstream'); } catch { return send(res,403,'upstream'); } }
  const key = env.GEMINI_API_KEY;
  if (!key) return send(res,503,'missing_key');
  try { new Headers({'x-goog-api-key':key}); } catch { return send(res,401,'auth_error'); }
  try {
    const model = env.GEMINI_HEALTH_MODEL || 'gemini-3.5-flash-lite';
    if (!/^[a-z0-9.-]+$/i.test(model)) return send(res,503,'model_unavailable');
    const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{parts:[{text:'Reply only with GEMINI_API_CONNECTED'}]}],generationConfig:{maxOutputTokens:64}}),
      signal:AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      if (response.status === 400) {
        try { const data = await response.json(); const reasons = (data.error?.details || []).map(d => d.reason || ''); if (reasons.includes('API_KEY_INVALID')) return send(res,401,'auth_error','API_KEY_INVALID'); if (reasons.includes('API_KEY_SERVICE_BLOCKED')) return send(res,403,'auth_error','API_KEY_SERVICE_BLOCKED'); } catch {}
        return send(res,502,'upstream','HTTP_400');
      }
      if (response.status === 401) return send(res,401,'auth_error');
      if (response.status === 403) {
        let reason=''; try { const data=await response.json(); reason=(data.error?.details || []).map(d=>d.reason || '').join(' '); } catch {}
        return send(res,403,/API_KEY|AUTH|CREDENTIAL/i.test(reason)?'auth_error':'model_unavailable');
      }
      if (response.status === 404) return send(res,404,'model_unavailable');
      if (response.status === 429) return send(res,429,'quota');
      return send(res,502,'upstream', Number.isInteger(response.status) ? `HTTP_${response.status}` : 'UNKNOWN_STATUS');
    }
    let data; try { data = await response.json(); } catch { return send(res,502,'upstream'); }
    const text = data.candidates?.flatMap(candidate => candidate.content?.parts || []).map(part => part.text || '').join('') || '';
    if (!text.trim()) return send(res,502,'upstream','EMPTY_RESPONSE');
    return send(res,200,'success');
  } catch (error) {
    const code = error?.cause?.code || error?.cause?.errors?.[0]?.code || error?.code;
    const safeCode = typeof code === 'string' && /^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|UND_ERR_CONNECT_TIMEOUT|UND_ERR_INVALID_ARG|ERR_INVALID_CHAR|ERR_HTTP_INVALID_HEADER_VALUE|CERT_HAS_EXPIRED|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE)$/.test(code) ? code : error?.name === 'TimeoutError' ? 'TIMEOUT' : /invalid.*header|invalid character|non-ascii|bytestring/i.test(String(error?.message || '')) ? 'HEADER_INVALID' : /fetch failed/i.test(String(error?.message || '')) ? 'FETCH_FAILED' : error?.name === 'TypeError' ? 'TYPE_ERROR' : 'UNKNOWN';
    return send(res,502,'network',safeCode);
  }
}
