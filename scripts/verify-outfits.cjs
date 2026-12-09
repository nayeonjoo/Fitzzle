const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const source = fs.readFileSync('src/App.tsx', 'utf8');
const domain = source.slice(source.indexOf('type Category'), source.indexOf('function Cutout'));
const context = { exports: {} };
vm.runInNewContext(ts.transpileModule(domain + '\nexports.api = {recommend, wardrobe, completeLookCatalog, position, removedItems};', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context);
const { recommend, wardrobe, completeLookCatalog, position, removedItems } = context.exports.api;
let checked = 0;
for (const mood of ['미니멀', '포인트', '캐주얼']) {
  wardrobe.forEach((item, selected) => {
    if (removedItems.has(selected)) return;
    const outfits = recommend(selected, { date: '2026-11-26', plan: '출근', mood, weather: 'mild', prompt: '' });
    assert.equal(outfits.length, 3, item.name);
    assert.equal(new Set(outfits.map(o => o.key)).size, outfits.length);
    for (const outfit of outfits) {
      assert.ok(outfit.items.includes(selected), item.name);
      assert.ok(outfit.items.every(i => !removedItems.has(i)));
      if (outfit.visual) {
        const visual = completeLookCatalog.find(v => v.visual === outfit.visual);
        assert.ok(visual, outfit.visual);
        assert.equal([...visual.items].sort().join(), [...outfit.items].sort().join());
        assert.ok(fs.existsSync(`public/images/model/${outfit.visual}-front.png`));
      }
      for (const i of outfit.items) assert.ok(Number.isFinite(position(i, 'orbit').x));
      checked++;
    }
  });
}
console.log(`Verified ${checked} outfits: selected item, unique combinations, exact photo membership, asset existence and positions.`);
console.log('Dress recommendations:', recommend(13, {date:'2026-11-26',plan:'출근',mood:'미니멀',weather:'mild',prompt:''}).map(o=>({items:o.items,visual:o.visual})));
