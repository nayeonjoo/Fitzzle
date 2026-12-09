import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { extractHandler } from './extract-garment.mjs';
import { geminiHealth } from './gemini-health.mjs';
import { fittingHandler } from './fitting-room.mjs';
import { initializeGeminiKey } from './user-gemini-key.mjs';
const root=path.resolve('dist');const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;if(['/api/extract-garment','/api/gemini-health','/api/fitting-room'].includes(pathname))initializeGeminiKey();if(pathname==='/api/extract-garment')return extractHandler(req,res);if(pathname==='/api/gemini-health')return geminiHealth(req,res);if(pathname==='/api/fitting-room')return fittingHandler(req,res);if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}try{const target=path.resolve(root,'.'+decodeURIComponent(pathname));if(target!==root&&!target.startsWith(root+path.sep))throw new Error();let file=target;try{if((await stat(file)).isDirectory())file=path.join(file,'index.html');}catch{if(path.extname(file))throw new Error();file=path.join(root,'index.html');}const data=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404);res.end('Not found');}}).listen(Number(process.env.PORT)||8444,'127.0.0.1',()=>console.log(`Fitzzle http://127.0.0.1:${process.env.PORT||8444}`));
