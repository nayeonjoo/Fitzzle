import { extractHandler } from './extract-garment.mjs';
import { fittingHandler } from './fitting-room.mjs';
import { geminiHealth } from './gemini-health.mjs';

const routes = { '/api/extract-garment': extractHandler, '/api/fitting-room': fittingHandler, '/api/gemini-health': geminiHealth };

// Keep the local Node handlers as the single source of truth for both runtimes.
async function invoke(handler, request, env) {
  const headers = Object.fromEntries(request.headers);
  headers.host = new URL(request.url).host;
  const req = {
    method: request.method, headers,
    async *[Symbol.asyncIterator]() {
      if (!request.body) return;
      const reader = request.body.getReader();
      try { while (true) { const { done, value } = await reader.read(); if (done) break; yield value; } }
      finally { reader.releaseLock(); }
    },
  };
  let status = 200, body = '', responseHeaders = new Headers();
  const res = {
    setHeader(name, value) { responseHeaders.set(name, value); },
    writeHead(code, values = {}) { status = code; for (const [name, value] of Object.entries(values)) responseHeaders.set(name, value); },
    end(value = '') { body = value; },
  };
  const getModelData = async () => {
    const url = new URL('/images/fitting-samples/model.png', request.url);
    const response = await env.ASSETS.fetch(new Request(url));
    if (!response.ok) throw new Error('model image unavailable');
    return Buffer.from(await response.arrayBuffer()).toString('base64');
  };
  await handler(req, res, fetch, env, getModelData);
  return new Response(body, { status, headers: responseHeaders });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const handler = routes[path];
    if (!handler) return path.startsWith('/api/') ? Response.json({ error: '요청한 기능을 찾을 수 없어요.' }, { status: 404 }) : env.ASSETS.fetch(request);
    if (request.method === 'POST') {
      // This limits bursts per visitor and location, not total spending.
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const { success } = await env.AI_RATE_LIMIT.limit({ key: ip });
      if (!success) return Response.json({ error: '요청이 많아요. 잠시 후 다시 시도해 주세요.' }, { status: 429 });
    }
    return invoke(handler, request, env);
  },
};
