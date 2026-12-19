/* node test/nest.test.js で実行（依存なし） */
"use strict";
const assert = require("assert");
const N = require("../game/nest.js");

// 108点そろっている・ID重複なし・空スロットなし
assert.strictEqual(Object.keys(N.ITEM).length, 108);
N.THEMES.forEach(t => N.SLOTS.forEach(s => assert.ok(N.ITEM[t.id + "_" + s], t.id + "_" + s)));
// 値段階段
assert.ok(N.ITEM.white_wallpaper.price <= 200 && N.ITEM.star_bed.price >= 800);
assert.strictEqual(N.ITEM.star_bed.unlock, 100);

// 壊れた保存でも起動できる
let st = N.sanitize({ coins: -500, ownedItemIds: ["nope", "cafe_desk"],
  equipped: { desk: "cafe_bed", bed: "ghost_bed" }, displayedTrophyFloors: [10, 10, 999] });
assert.strictEqual(st.coins, 0);
assert.strictEqual(st.equipped.desk, "white_desk"); // スロット不一致→初期へ
assert.strictEqual(st.equipped.bed, "white_bed");
assert.deepStrictEqual(st.displayedTrophyFloors, []); // 未所有トロフィーは飾れない
assert.strictEqual(N.sanitize(null).equipped.bed, "white_bed");
assert.strictEqual(N.sanitize("junk").coins, 0);

// 購入：残高不足・連打・所持済み・未解禁
N._setMemState(N.initialState());
assert.strictEqual(N.buy("cafe_desk").reason, "short");
N.grantQuestReward("q1", 1000);
assert.strictEqual(N.grantQuestReward("q1", 1000).reason, "claimed"); // 二重取得防止
assert.strictEqual(N.coinsOf(N.load()), 1000);
assert.ok(N.buy("cafe_desk").ok);
assert.strictEqual(N.load().equipped.desk, "cafe_desk");
assert.strictEqual(N.buy("cafe_desk").reason, "owned");
assert.strictEqual(N.coinsOf(N.load()), 1000 - N.ITEM.cafe_desk.price);
assert.strictEqual(N.buy("star_bed").reason, "locked"); // 100階未満

// ボス報酬：一度だけ＋トロフィー
assert.ok(N.grantBossReward(10).ok);
assert.strictEqual(N.grantBossReward(10).reason, "claimed");
assert.strictEqual(N.grantBossReward(15).reason, "not-boss");
assert.deepStrictEqual(N.load().displayedTrophyFloors, [10]);
assert.strictEqual(N.trophyMaterial(10), "wood");
assert.strictEqual(N.trophyMaterial(50), "silver");
assert.strictEqual(N.trophyMaterial(100), "gold");
assert.strictEqual(N.trophyMaterial(200), "gem");

// テーマでそろえる：持っている分だけ・勝手に買わない
const before = N.coinsOf(N.load());
const r = N.equipTheme("cafe");
assert.strictEqual(r.placed, 1);
assert.strictEqual(r.missing.length, 8);
assert.strictEqual(N.coinsOf(N.load()), before);

// 2台マージ：所有・台帳は和集合、配置は新しい方、コイン増殖なし
const a = N.sanitize(N.load());
const b = N.sanitize(null);
b.txs.push({ id: "boss-20", delta: 100, at: 5 });
b.claimedBossRewardFloors = [20];
b.ownedItemIds.push("snow_desk");
b.equipped.desk = "snow_desk"; b.equippedAt.desk = Date.now() + 100000;
const m = N.mergeNest(a, b);
assert.ok(m.ownedItemIds.includes("cafe_desk") && m.ownedItemIds.includes("snow_desk"));
assert.strictEqual(m.equipped.desk, "snow_desk");
assert.strictEqual(N.coinsOf(m), N.coinsOf(a) + 100);
assert.deepStrictEqual(N.mergeNest(m, m).txs.length, m.txs.length); // 自分と混ぜても増えない

// ランダム組み合わせが全スロット有効ID
for (let i = 0; i < 50; i++) {
  const eq = N.randomEquipped();
  N.SLOTS.forEach(s => assert.strictEqual(N.ITEM[eq[s]].slot, s));
}
// 座標（fix4 真アイソメ・方向統一）：接地ライン。机＝椅子、奥の家具ほど底辺が上
const base = s => N.SLOT_BOX[s].y + N.SLOT_BOX[s].h;
assert.strictEqual(base("desk"), base("chair"));
assert.ok(base("fireplace") < base("lamp") && base("lamp") < base("bed"));
assert.ok(base("bed") < base("desk"));
// 窓（左壁）と棚（右壁）は重ならない。パーティは机・椅子の底辺より下
assert.ok(N.SLOT_BOX.window.x + N.SLOT_BOX.window.w < N.SLOT_BOX.shelf.x);
N.PARTY_BOX.forEach(b => assert.ok(b.y >= base("desk")));
// トロフィーは棚板の上：底辺が右下がりの棚板上面に沿い、x範囲は棚の内側
N.TROPHY_BOX.forEach((b, i) => {
  assert.ok(b.x >= N.SLOT_BOX.shelf.x && b.x + b.w <= N.SLOT_BOX.shelf.x + N.SLOT_BOX.shelf.w + 0.01);
  assert.ok(Math.abs((b.y + b.h) - (25 + i * 1.0)) < 0.01, "trophy base on shelf top");
  assert.ok(b.y + b.h > N.SLOT_BOX.shelf.y && b.y + b.h < N.SLOT_BOX.shelf.y + 17); // 棚上面付近
});
console.log("all nest tests passed");
