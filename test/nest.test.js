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
// 座標（fix7 配置統一）：全テーマ同じ座標。スロット箱の縦横比＝素材の縦横比
// （contain で縮んで配置がずれない）。接地ライン：机＝椅子、奥の家具ほど底辺が上
const ASPECT = { window: 240/288, fireplace: 336/324, shelf: 304/480, bed: 480/324,
  lamp: 176/276, chair: 192/204, desk: 336/240 };
Object.keys(ASPECT).forEach(sl => {
  const b = N.SLOT_BOX[sl];
  assert.ok(Math.abs(b.w / b.h - ASPECT[sl]) < 0.01, sl + " box aspect = asset aspect");
});
const base = s => N.SLOT_BOX[s].y + N.SLOT_BOX[s].h;
assert.strictEqual(base("desk"), base("chair"));
assert.ok(base("fireplace") < base("lamp") && base("lamp") < base("bed"));
assert.ok(base("bed") < base("desk"));
// 床菱形 奥(50,40)・左(5,66)・手前(50,97)・右(95,66) の内側判定
function floorRangeAt(y) {
  if (y <= 66) { const t = (y - 40) / 26; return [50 - 45 * t, 50 + 45 * t]; }
  const t = (y - 66) / 31; return [5 + 45 * t, 95 - 45 * t];
}
function insideFloor(x, y) { const [l, r] = floorRangeAt(y); return x >= l && x <= r; }
// 棚は右壁の内側で浮かない（右端<壁の右端95、手前に床が見える底辺）
assert.ok(N.SLOT_BOX.shelf.x + N.SLOT_BOX.shelf.w <= 92);
assert.ok(base("shelf") <= 62.5 && insideFloor(N.SLOT_BOX.shelf.x + 2, base("shelf")));
// 机・ベッド・椅子の底辺中央が床の内側
["desk", "bed", "chair", "lamp"].forEach(sl => {
  const b = N.SLOT_BOX[sl];
  assert.ok(insideFloor(b.x + b.w / 2, base(sl)), sl + " base inside floor");
});
// 窓（左壁）と棚（右壁）は重ならない
assert.ok(N.SLOT_BOX.window.x + N.SLOT_BOX.window.w < N.SLOT_BOX.shelf.x);
// パーティ（fix9 スポット制）：合成表示の既定スポットは床菱形の内側、一式は12テーマ×3スポット・部屋の中
N.PET_SPOTS_DEFAULT.forEach(b => {
  assert.ok(insideFloor(b.cx, b.by), "default pet spot inside floor");
});
N.THEMES.forEach(t => {
  const sp = N.PET_SPOTS[t.id];
  assert.ok(Array.isArray(sp) && sp.length === 3, t.id + " has 3 pet spots");
  sp.forEach(b => { assert.ok(b.cx - b.w / 2 >= 0 && b.cx + b.w / 2 <= 100 && b.by > 40 && b.by <= 92, t.id + " pet spot inside room"); });
});
// トロフィー：棚天面に直接・個数別レイアウト・素材画像（木/銀/金/宝石×2形状）
assert.strictEqual(N.trophyImg(10), "nest-img/trophy_wood_a.webp");
assert.strictEqual(N.trophyImg(20), "nest-img/trophy_wood_b.webp");
assert.strictEqual(N.trophyImg(200), "nest-img/trophy_gem_b.webp");
[1,2,3,4].forEach(n => {
  assert.strictEqual(N.TROPHY_LAYOUTS[n].length, n);
  N.TROPHY_LAYOUTS[n].forEach(b => {
    assert.ok(b.x >= N.SLOT_BOX.shelf.x && b.x + b.w <= N.SLOT_BOX.shelf.x + N.SLOT_BOX.shelf.w);
    assert.ok(b.y + b.h >= 31 && b.y + b.h <= 32.5, "trophy base on shelf top");
    assert.ok(b.h <= 9.2, "trophy not oversized");
  });
});
// 部屋HTML：壁飾り・生活小物・光・トロフィー画像が出る（棚板は出ない）
const mixed = Object.assign({}, N.load().equipped, { bed: "cafe_bed" });
const html = N.roomHTML(mixed, { trophies: [10, 50, 100, 200] });
["nest-decor-frame","nest-decor-garland","nest-decor-clock","nest-prop-desk","nest-prop-cushion",
 "nest-prop-floor","nest-prop-bin","cafe_bin.webp","nest-light","trophy_wood_a.webp","trophy_gem_b.webp"]
  .forEach(c => assert.ok(html.includes(c), c));
assert.ok(!html.includes("nest-trophy-plank"));
assert.ok(!html.includes("nest-mock-img"), "mixed themes use composite");
// プレースホルダは画像が読めたら隠れる（透明部から透けない）
assert.ok(html.includes("onload=") && html.includes("nextElementSibling"));
// テーマ一式＝モック画像まんま（読めなければ下の合成が見える）
const whiteSet = {}; N.SLOTS.forEach(sl => whiteSet[sl] = "white_" + sl);
const setHtml = N.roomHTML(whiteSet, { trophies: [10] });
assert.ok(setHtml.includes("nest-mock-img") && setHtml.includes("room_white.webp"));
const snowSet = {}; N.SLOTS.forEach(sl => snowSet[sl] = "snow_" + sl);
assert.ok(N.roomHTML(snowSet, {}).includes("room_snow.webp"));
assert.ok(N.roomHTML(snowSet, {}).includes("aspect-ratio:4/3"), "fix6 mock aspect kept");
// 一式の絵はトロフィーなし版。たおした階の分だけ棚に置く（最初は何もなし）
assert.ok(!N.roomHTML(snowSet, { claimed: [] }).includes("nest-mock-trophy"), "set mock: no trophy before boss");
assert.strictEqual((N.roomHTML(snowSet, { claimed: [10, 20] }).match(/nest-mock-trophy/g) || []).length, 2);
const many = N.roomHTML(whiteSet, { claimed: [10, 20, 30, 40, 50, 100, 200] });
assert.strictEqual((many.match(/nest-mock-trophy/g) || []).length, 4, "max 4 on shelf");
assert.ok(many.includes("trophy_gem_") && many.includes("trophy_gold_") && !many.includes("\"10階トロフィー"), "highest 4 shown");
assert.ok(!many.includes("nest-mock-ghost"));
assert.ok(!N.roomHTML(snowSet, { mockSet: false }).includes("nest-mock-img"));
console.log("all nest tests passed");

// fix8: 窓の景色は高さで変わる／一式購入でコインが減ってセットされる
assert.strictEqual(N.skyForFloor(1), "day");
assert.strictEqual(N.skyForFloor(50), "eve");
assert.strictEqual(N.skyForFloor(100), "night");
assert.strictEqual(N.skyForFloor(200), "space");
assert.ok(N.roomHTML(mixed, { floor: 120 }).includes("nest-sky-night"));
assert.ok(N.SLOT_BOX.fireplace.x + N.SLOT_BOX.fireplace.w < N.SLOT_BOX.shelf.x, "fireplace/shelf gap");
N._setMemState(N.initialState());
const setPrice = N.themeSetPrice("cafe");
assert.ok(setPrice > 0);
assert.strictEqual(N.buyThemeSet("cafe").reason, "short");
N.grantQuestReward("set-test", setPrice);
assert.ok(N.buyThemeSet("cafe").ok);
assert.strictEqual(N.coinsOf(N.load()), 0);
N.SLOTS.forEach(sl => assert.strictEqual(N.load().equipped[sl], "cafe_" + sl));
assert.strictEqual(N.themeSetPrice("cafe"), 0);
