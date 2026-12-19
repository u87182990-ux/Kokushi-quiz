const assert=require('assert');
global.window=globalThis;
require('../game/enemy-dex-data.js');
const Dex=require('../game/enemy-dex.js');
assert.strictEqual(Dex.data.length,352);
assert.strictEqual(Dex.data.filter(e=>e.kind==='boss').length,6);
assert.strictEqual(Dex.data.filter(e=>e.source==='core'&&e.kind==='mob').length,36);
assert.strictEqual(Dex.data.filter(e=>e.source==='material').length,200);
assert.strictEqual(Dex.data.filter(e=>e.source==='mokemo').length,110);
assert.strictEqual(new Set(Dex.data.map(e=>e.id)).size,352);
assert.strictEqual(new Set(Dex.data.map(e=>e.name)).size,352);
for(const e of Dex.data){
  assert.ok(e.name&&e.title&&e.subject&&e.origin.length>=20&&e.now.length>=10&&e.weakpoint.length>=5,e.id);
  assert.ok(!/undefined|NaN|\{/.test(e.origin+e.now+e.weakpoint),e.id);
}
assert.strictEqual(Dex.lookup('boss-magnet-dragon').subject,'MRI');
assert.strictEqual(Dex.lookupByIndex('mokemo',110).id,'mokemo-110');
assert.strictEqual(Dex.lookupByIndex('material',200).id,'material-200');
assert.strictEqual(Dex.lookupByIndex('boss',6).id,'boss-radiation-demon');
assert.ok(Dex.lookup('unknown-9999').origin.length>20); // 無限塔でも空欄にならない
assert.ok(Dex.detailHTML('boss-crown-slime',{floor:30}).includes('どうしてこうなった'));
assert.ok(Dex.detailHTML('boss-crown-slime',{defeated:false}).includes('？？？'));
console.log('enemy-dex.test.js: all passed (352 entries)');
