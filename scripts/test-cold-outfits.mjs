import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import ts from 'typescript';

const source = await readFile(new URL('../src/coldOutfits.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
const { coldTraits, isColdSuitable } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const item = (name,category,id='custom') => ({name,category,id});
const top=item('차콜 니트','top'), outer=item('아이보리 뽀글이 재킷','outer'), shoes=item('브라운 로퍼','shoes');
assert.equal(isColdSuitable(top,item('블랙 롱 스커트','bottom'),outer,shoes),true);
assert.equal(isColdSuitable(top,item('블랙 와이드 팬츠','bottom'),outer,shoes),true);
for (const short of ['미니스커트','짧은 치마','아이보리 테일러드 쇼츠','숏팬츠']) assert.equal(isColdSuitable(top,item(short,'bottom'),outer,shoes),false,short);
assert.equal(coldTraits(item('오렌지 미니백','bag')).fullBottom,false);
assert.equal(isColdSuitable(item('민소매 니트','top'),item('롱 스커트','bottom'),outer,shoes),false);
assert.equal(isColdSuitable(top,item('롱 스커트','bottom'),item('샌드 트렌치','outer'),shoes),false);
assert.equal(isColdSuitable(top,item('롱 스커트','bottom'),outer,item('샌들','shoes')),false);
assert.equal(coldTraits(item('카고 스커트','bottom')).fullBottom,false);
console.log('Cold outfit length and layer checks passed.');
