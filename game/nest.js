/* 巣（部屋）— 育成＋塔ゲーム追加モジュール（Muse作・2026-12-19）
 * 使い方（game/index.html など）:
 *   <link rel="stylesheet" href="nest.css">
 *   <script src="../shared/game.js"></script>  ← 先に読む（なくても単体で動く）
 *   <script src="nest.js"></script>
 *   KQNest.mount(document.getElementById("nest"), { party: [...] });
 *
 * 設計の約束（SPEC.md / MIX-TEST.md 準拠）:
 * ・スロット位置・大きさ・z-index は SLOT_BOX の数値が正。全12テーマ×9スロット=108点、
 *   テーマバラバラ配置でも破綻しない（素材は同じ箱に収めること）。
 * ・素材は game/nest-img/<theme>_<slot>.webp（透明背景）。無ければプレースホルダ描画で動く。
 * ・保存はゲーム状態 S.nest に入れる（xsync の mergeGame に mergeNest を足すこと。
 *   patches/xsync-merge-nest.md 参照）。KQGame が無いページでは localStorage 単体保存。
 * ・試着プレビューは保存データと分離。閉じる／カテゴリ変更で破棄。
 * ・購入は連打防止＋原子的に。ボス／クエスト報酬はIDで一度だけ。
 * ・競争・負け・罰なし。解いている画面には出さない（mount した場所にだけ出る）。
 */
(function (global) {
"use strict";

/* ---------- スロット定義（座標表が正。単位は部屋ボックスに対する%） ---------- */
// x,y = 左上 / w,h = 占有範囲 / z = 重なり順 / anchor = 接地アンカー（底辺中央が基準）
// 2026-12-19 fix6（モックまんま寄せ）：部屋は正方形で、モックと同じ角度。
// 床は菱形：奥(50,40)・左(5,66)・手前(50,97)・右(95,66)（辺の傾き約30度）。
// 左壁(5,66)-(50,40)-(50,4)-(5,30)・右壁(50,40)-(95,66)-(95,30)-(50,4)。
// fix8（島田決定）：テーマ一式は fix6 のモック部屋 room_<theme>.webp を
// まるまる使う（配置統一した合成図ではない）。家具の個別選択・混在と
// コイン／購入は将来用に残すが、今はテーマ一式セットを優先する。
// 方向の約束（全テーマ共通）：椅子は右上（机）を向く・背もたれ左下。
// 棚/暖炉は右壁向き（前面の上辺が右下がり・左端キャップのみ）。
// 窓は左壁向き（上辺が右上がり）。ベッドは頭が左上・長辺が右下がり。
// 机は長辺が右上がり。家具はモック寄せで大きめに配置。
// fix6：棚は右壁の内側（右端91<壁95）で底辺62、手前に床が見えて接地する。
// fix7：スロット箱の縦横比を素材の縦横比と一致させた（object-fit:contain で
// 縮んで浮く／プレビューとブラウザで位置がずれる問題を解消）。
// 接地ライン：机＝椅子76 / ベッド71 / ランプ64 / 棚62 / 暖炉51（奥ほど上）。
var SLOT_BOX = {
  wallpaper: { x: 0,    y: 0,    w: 100, h: 100,  z: 0 },
  floor:     { x: 0,    y: 0,    w: 100, h: 100,  z: 1 },
  window:    { x: 11,   y: 17.5, w: 20,  h: 24,   z: 2 },   // 左壁。枠のみ素材＋景色レイヤー
  fireplace: { x: 48,   y: 31,   w: 20.5,h: 19.8, z: 3 },   // 右壁奥。底辺50.8%・右端68.5（棚と3%空ける）
  shelf:     { x: 71.5, y: 29.8, w: 20.5,h: 32.4, z: 4 },   // 右壁の内側・底辺62.2%。上面にトロフィー
  bed:       { x: 7.5,  y: 48.5, w: 33,  h: 22.3, z: 5 },   // 左壁沿い。底辺70.8%
  lamp:      { x: 36,   y: 45,   w: 11.5,h: 18,   z: 8 },   // ベッド脇・ラグの奥。底辺63%
  chair:     { x: 42,   y: 60.5, w: 14.5,h: 15.4, z: 7 },   // 右上の机を向く。底辺75.9%
  desk:      { x: 56,   y: 59.5, w: 23,  h: 16.4, z: 6 }    // ラグ右手前。底辺75.9%・炉前余白あり
};
// モック部屋 room_<theme>.webp は fix6 の図そのまま（cafe/snow/japanese は4:3、他は正方形）
var MOCK_ASPECT = { cafe: "4/3", snow: "4/3", japanese: "4/3" };
var SLOTS = ["wallpaper", "floor", "desk", "chair", "bed", "lamp", "shelf", "window", "fireplace"];
var SLOT_NAME = { wallpaper: "壁紙", floor: "床", desk: "机", chair: "椅子", bed: "ベッド",
                  lamp: "ランプ", shelf: "棚", window: "窓飾り", fireplace: "暖炉" };
// トロフィー（fix5 自然化）：棚板を撤去し、棚の天面そのものに小さく置く。
// 一列に押し込まず、個数ごとに余白のある群れ配置（奥は小さく・手前は大きく）。
// 素材は trophy_<material>_<a|b>.webp（木/銀/金/宝石×2形状）。番号は台座プレートに刻む。
var TROPHY_LAYOUTS = {
  1: [{ x: 79.4, y: 24.6,  w: 4.8, h: 7.2,  z: 10 }],
  2: [{ x: 75.2, y: 24.7,  w: 4.5, h: 6.8,  z: 9 },
      { x: 82.6, y: 25.1,  w: 4.6, h: 6.9,  z: 10 }],
  3: [{ x: 73.4, y: 24.9,  w: 4.3, h: 6.5,  z: 9 },
      { x: 79.0, y: 25.0,  w: 4.4, h: 6.6,  z: 9 },
      { x: 84.6, y: 25.5,  w: 4.4, h: 6.6,  z: 10 }],
  4: [{ x: 72.2, y: 25.0,  w: 4.2, h: 6.3,  z: 9 },
      { x: 77.1, y: 25.2,  w: 4.3, h: 6.45, z: 9 },
      { x: 82.0, y: 25.6,  w: 4.3, h: 6.45, z: 10 },
      { x: 86.9, y: 25.9,  w: 4.3, h: 6.45, z: 10 }]
};
var TROPHY_BOX = TROPHY_LAYOUTS[4]; // 互換用（4個配置）
// パーティ配置（fix9・島田相談「ベッドの上にちょこんといるとか配置こだわって」）：
// 手前ラグ上の横並び固定をやめ、家具に接地するスポット制にする。
// 順番の約束：1体目=ベッド（和風は奥座布団）にちょこん／2体目=ラグ・手前座布団／
// 3体目=椅子・肘掛け椅子・オットマン。1体だけでもベッド上で成立し、
// 3体でも横並びにならず「部屋で暮らしてる」配置になる。
// cx=底辺中央x% / by=底辺y% / w=幅%（奥のスポットほど小さく＝遠近）/ kind=影の種類
// 2026-12-19 りょうさん「なおしてもらっていい？」→ 海辺・森・図書館・実験室・病院・クリスマスを Claude が座面に合わせて調整
var PET_SPOTS = {
  cafe:      [{kind:"bed",cx:25,by:66,w:12},{kind:"rug",cx:40,by:70,w:11},{kind:"chair",cx:50,by:83,w:11}],
  snow:      [{kind:"bed",cx:32,by:61,w:11},{kind:"zabuton",cx:62,by:87,w:12},{kind:"ottoman",cx:75,by:73,w:11}],
  star:      [{kind:"bed",cx:35,by:67,w:12},{kind:"rug",cx:47,by:80,w:12},{kind:"armchair",cx:69,by:79,w:11}],
  japanese:  [{kind:"zabuton",cx:38,by:67,w:12},{kind:"zabuton",cx:44,by:85,w:13},{kind:"zabuton",cx:65,by:85,w:13}],
  beach:     [{kind:"bed",cx:23,by:60,w:11},{kind:"rug",cx:38,by:78,w:12},{kind:"chair",cx:52,by:76,w:10}],
  forest:    [{kind:"bed",cx:27,by:65,w:11},{kind:"rug",cx:49,by:67,w:11},{kind:"chair",cx:50,by:73,w:10}],
  library:   [{kind:"bed",cx:32,by:65,w:11},{kind:"rug",cx:29,by:78,w:12},{kind:"armchair",cx:67,by:74,w:11}],
  lab:       [{kind:"bed",cx:32,by:65,w:11},{kind:"rug",cx:52,by:79,w:13},{kind:"stool",cx:58,by:57,w:9}],
  hospital:  [{kind:"bed",cx:26,by:57,w:10},{kind:"rug",cx:52,by:76,w:13},{kind:"chair",cx:31,by:67,w:10}],
  christmas: [{kind:"bed",cx:22,by:63,w:11},{kind:"rug",cx:50,by:80,w:13},{kind:"chair",cx:50,by:55,w:9}],
  white:     [{kind:"bed",cx:28,by:65,w:12},{kind:"rug",cx:51,by:85,w:13},{kind:"chair",cx:71,by:66,w:10}],
  nordic:    [{kind:"bed",cx:28,by:69,w:12},{kind:"rug",cx:51,by:85,w:13},{kind:"chair",cx:62,by:62,w:10}]
};
// 一式の絵（トロフィーなし版・Muse 2026-12-20）の棚の天面に置くトロフィーの場所
// [cx, by, w]（%：中心x・底y・幅。高さは絵の縦横比から）。4か所。たおした階の分だけ置く
// （2026-12-20 島田さん「最初はなし、ボスを突破したら棚に置かれる」）
var MOCK_TROPHY = {
  white: [[70,30.5,4.6], [76,33.3,4.6], [82,36.1,4.6], [88,38.9,4.6]],
  cafe: [[58,19,3.8], [63,21.6,3.8], [68,24.2,3.8], [73,26.8,3.8]],
  snow: [[59,19.5,3.2], [62.5,21,3.2], [65.5,22.5,3.2], [75,27,3]],
  star: [[34.5,23,2.9], [37.5,21.6,2.9], [40.5,20.2,2.9], [43,19,2.6]],
  japanese: [[59,16,4], [63.5,18,4], [73,22,4], [77.5,24,4]],
  beach: [[64,23.3,4.6], [70,25.9,4.6], [76,28.5,4.6], [82,31.1,4.6]],
  forest: [[66,26.8,4.6], [71.5,29.1,4.6], [77,31.4,4.6], [82.5,33.7,4.6]],
  library: [[56,20.6,4.4], [62,23.2,4.4], [68,25.8,4.4], [74,28.4,4.4]],
  lab: [[74,28,4.4], [79.5,30.7,4.4], [85,33.5,4.4], [90.5,36.2,4.4]],
  hospital: [[60,22.6,4.6], [66,25.1,4.6], [72,27.6,4.6], [78,30.1,4.6]],
  christmas: [[76,25.7,4.4], [81.5,28.1,4.4], [87,30.5,4.4], [92.5,32.9,4.4]],
  nordic: [[79.5,28,3.2], [83,29.3,3.2], [86.5,30.6,3.2], [89.5,31.8,3]]
};
// ペットのポーズ（Muse パイロット 2026-12-21：wpe1×9ポーズ、透過240×240・接地点は下端中央）。
// ポーズ絵がある子（POSE_HAVE）だけ、ベッド/ラグ/いすで座り絵を使い、さらに棚・窓・机・トロフィーにも行ける。
// 絵がない子は今まで通り立ち絵で PET_SPOTS。ベッド/ラグ/いすの座標は PET_SPOTS のまま。
// 追加スポット [cx, by, w]%（Claude が透過絵を部屋絵に重ねて合わせた）。v＝その部屋で使う変種ポーズ。
// 2026-12-22 Muse：全14系統×形態1〜5（卵は立ち絵のまま）。ポーズ絵はオフライン一覧に入れず、巣を開いたときに読む。
// 読めないとき（オフラインで未保存など）は立ち絵にもどす。
var POSE_HAVE = {};
"fck fdr fhh fmk fpg rab gbs ggk glz gtu wam wcr wpe wtu".split(" ").forEach(function (l) {
  for (var g = 1; g <= 5; g++) POSE_HAVE[l + g] = 1;
});
var POSE_SPOTS = {
  white: {shelf:[59,44,9], desk:[84,64,10], v:{chair: "chair-office"}},
  cafe: {desk:[74,74,10], trophy:[66,58,9]},
  forest: {shelf:[57,31,8], window:[38,52,9], desk:[77,78,10], trophy:[64,52,8]},
  beach: {desk:[74,79,10], trophy:[73,58,10]},
  library: {desk:[52,80,10], trophy:[70,52,8], v:{chair: "chair-office"}},
  japanese: {window:[28,72,10], desk:[56,76,11], trophy:[70,60,9], v:{rug: "floor-sit", chair: "floor-sit"}},
  nordic: {shelf:[78,35,7], desk:[75,62,9], v:{chair: "chair-office"}},
  snow: {desk:[37,77,11], trophy:[66,64,10], v:{rug: "floor-sit", chair: "floor-sit"}},
  lab: {shelf:[86,50,8], desk:[71,64,10], trophy:[80,70,9]},
  hospital: {shelf:[66,46,8], desk:[58,58,10], trophy:[73,62,10]},
  star: {window:[78,60,10], desk:[57,57,9], trophy:[50,50,8], v:{chair: "chair-office"}},
  christmas: {shelf:[72,47,8], desk:[42,55,10], trophy:[80,74,10], v:{chair: "chair-office"}}
};
var POSE_PICK = {}; // 1回の訪問中は場所を固定（テーマ＋並び → 選んだ場所）
// 合成表示（家具混在・将来の個別選択）用：SLOT_BOX のベッド/椅子座標に合わせた既定スポット
var PET_SPOTS_DEFAULT = [{kind:"bed",cx:24,by:63,w:11},{kind:"rug",cx:47,by:86,w:13},{kind:"chair",cx:49,by:71,w:10}];
var PARTY_BOX = PET_SPOTS_DEFAULT; // 互換用

/* ---------- テーマ×家具データ（108点。名前はSPEC.mdどおり） ---------- */
// price帯: 壁紙・床100-200 / 窓飾り・ランプ200-300 / 机・椅子300-400 / ベッド・棚400-800 / 暖炉300-500
var SLOT_PRICE = { wallpaper: 100, floor: 120, window: 200, lamp: 250, desk: 300,
                   chair: 300, fireplace: 350, bed: 450, shelf: 450 };
var THEMES = [
  { id: "cafe",      name: "カフェ風",     color: "#b5763f", sub: "#f3e2c7", mul: 1.0, unlock: 0,
    items: { wallpaper: "レンガ壁", floor: "カフェ板張り", desk: "まるカフェテーブル", chair: "まる椅子",
             bed: "チェック毛布ベッド", lamp: "ペンダント風スタンド", shelf: "カップ棚",
             window: "カフェカーテン", fireplace: "レンガ暖炉" } },
  { id: "snow",      name: "雪国風",       color: "#7fb8d8", sub: "#ffffff", mul: 1.0, unlock: 0,
    items: { wallpaper: "雪の結晶壁", floor: "雪見板張り", desk: "こたつ", chair: "座布団（雪）",
             bed: "毛布ベッド", lamp: "雪だるまランプ", shelf: "雪国棚",
             window: "シマエナガ飾り", fireplace: "石の暖炉" } },
  { id: "star",      name: "星空風",       color: "#2b2a6b", sub: "#ffcf4a", mul: 1.8, unlock: 100,
    items: { wallpaper: "星空壁", floor: "夜空床", desk: "月の机", chair: "星クッション椅子",
             bed: "三日月ベッド", lamp: "星のスタンド", shelf: "天文棚",
             window: "流れ星カーテン", fireplace: "星屑暖炉" } },
  { id: "japanese",  name: "和風",         color: "#31517d", sub: "#f0e6d2", mul: 1.0, unlock: 0,
    items: { wallpaper: "障子壁", floor: "畳", desk: "ちゃぶ台", chair: "座布団（和）",
             bed: "布団", lamp: "行灯", shelf: "和棚",
             window: "暖簾", fireplace: "囲炉裏" } },
  { id: "beach",     name: "海辺風",       color: "#3fa7c4", sub: "#f6e7c8", mul: 1.0, unlock: 0,
    items: { wallpaper: "波模様壁", floor: "砂浜床", desk: "流木机", chair: "貝殻椅子",
             bed: "ボーダーベッド", lamp: "灯台ランプ", shelf: "貝殻棚",
             window: "風鈴と貝殻", fireplace: "珊瑚暖炉" } },
  { id: "forest",    name: "森風",         color: "#4a7c3a", sub: "#e8f0d8", mul: 1.0, unlock: 0,
    items: { wallpaper: "葉っぱ壁", floor: "苔床", desk: "切り株机", chair: "キノコ椅子",
             bed: "葉っぱベッド", lamp: "木の実ランプ", shelf: "木の棚",
             window: "蔦カーテン", fireplace: "木の根暖炉" } },
  { id: "library",   name: "図書館風",     color: "#5a3d2b", sub: "#2e4a3a", mul: 1.2, unlock: 0,
    items: { wallpaper: "本棚壁", floor: "図書館床", desk: "重厚な机", chair: "革張り椅子",
             bed: "読書ベッド", lamp: "読書スタンド", shelf: "本棚びっしり",
             window: "重いカーテン", fireplace: "大理石暖炉" } },
  { id: "lab",       name: "実験室風",     color: "#8fb8c8", sub: "#ffffff", mul: 1.1, unlock: 0,
    items: { wallpaper: "タイル壁", floor: "実験室床", desk: "実験台", chair: "スツール",
             bed: "仮眠ベッド", lamp: "実験灯", shelf: "フラスコ棚",
             window: "ブラインド", fireplace: "バーナー炉" } },
  { id: "hospital",  name: "病院風",       color: "#a8c8b8", sub: "#ffffff", mul: 1.1, unlock: 0,
    items: { wallpaper: "病院壁", floor: "病院床", desk: "診察台", chair: "丸椅子（病院）",
             bed: "病院ベッド", lamp: "診察灯", shelf: "薬棚",
             window: "聴診器飾り", fireplace: "白い暖炉" } },
  { id: "christmas", name: "クリスマス風", color: "#b03030", sub: "#2e6b3a", mul: 1.2, unlock: 0,
    items: { wallpaper: "クリスマス壁", floor: "クリスマス床", desk: "クリスマス机", chair: "リボン椅子",
             bed: "クリスマスベッド", lamp: "星ツリーランプ", shelf: "プレゼント棚",
             window: "リース", fireplace: "靴下暖炉" } },
  { id: "white",     name: "白基調",       color: "#d8d8d8", sub: "#ffffff", mul: 0.8, unlock: 0,
    items: { wallpaper: "白壁", floor: "明るい床", desk: "白い机", chair: "白い椅子",
             bed: "白ベッド", lamp: "白ランプ", shelf: "白棚",
             window: "白カーテン", fireplace: "白暖炉" } },
  { id: "nordic",    name: "北欧風",       color: "#c8bfa8", sub: "#f2e8c8", mul: 0.9, unlock: 0,
    items: { wallpaper: "淡灰壁", floor: "北欧床", desk: "北欧机", chair: "北欧椅子",
             bed: "北欧ベッド", lamp: "丸ランプ", shelf: "北欧棚",
             window: "北欧カーテン", fireplace: "北欧暖炉" } }
];
var THEME = {}, ITEM = {};
THEMES.forEach(function (t) {
  THEME[t.id] = t;
  SLOTS.forEach(function (slot) {
    var id = t.id + "_" + slot;
    ITEM[id] = { id: id, theme: t.id, slot: slot, name: t.items[slot],
                 price: Math.round(SLOT_PRICE[slot] * t.mul / 10) * 10,
                 unlock: t.unlock, img: "nest-img/" + id + ".webp" };
  });
});
var INITIAL_THEME = "white"; // 無料初期セット（所有・配置済み。空スロットを作らない）

/* ---------- 保存スキーマと防御 ---------- */
// { version, coins, ownedItemIds[], equipped{slot:id}, equippedAt{slot:時刻},
//   displayedTrophyFloors[], displayedAt, claimedBossRewardFloors[],
//   claimedQuestRewardIds[], txs[{id,delta,at}], revision, updatedAt }
// coins は txs（取引台帳）の合計と常に一致させる。2台マージは txs の和集合→
// 二重取得・増殖・巻き戻りが起きない。coins フィールドは表示用キャッシュ。
var VERSION = 1, MAX_COINS = 999999;
function initialState() {
  var owned = SLOTS.map(function (s) { return INITIAL_THEME + "_" + s; });
  var equipped = {}, equippedAt = {};
  SLOTS.forEach(function (s) { equipped[s] = INITIAL_THEME + "_" + s; equippedAt[s] = 0; });
  return { version: VERSION, coins: 0, ownedItemIds: owned, equipped: equipped,
           equippedAt: equippedAt, displayedTrophyFloors: [], displayedAt: 0,
           claimedBossRewardFloors: [], claimedQuestRewardIds: [], txs: [],
           revision: 0, updatedAt: 0 };
}
function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
function uniq(a) { var s = {}, o = []; (a || []).forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o; }
function coinsOf(st) {
  var sum = (st.txs || []).reduce(function (a, t) { return a + (Math.round(+t.delta) || 0); }, 0);
  return Math.max(0, Math.min(MAX_COINS, sum));
}
// 壊れた値・未知ID・スロット不一致・負の通貨でも必ず起動できる形に直す
function sanitize(raw) {
  var st = initialState();
  if (!isObj(raw)) return st;
  if ((+raw.version || 0) > VERSION) st._future = true; // 新しい版のデータは上書き注意（呼び出し側で確認）
  st.txs = (Array.isArray(raw.txs) ? raw.txs : []).filter(function (t) {
    return isObj(t) && typeof t.id === "string" && isFinite(+t.delta);
  }).map(function (t) { return { id: t.id, delta: Math.round(+t.delta), at: +t.at || 0 }; });
  // 台帳が無い古い形：coins を初期取引として取り込む（負数は0に補正）
  if (!st.txs.length && isFinite(+raw.coins) && +raw.coins > 0) {
    st.txs.push({ id: "legacy-coins", delta: Math.min(MAX_COINS, Math.round(+raw.coins)), at: 0 });
  }
  st.coins = coinsOf(st);
  var owned = uniq((Array.isArray(raw.ownedItemIds) ? raw.ownedItemIds : [])
    .filter(function (id) { return ITEM[id]; }));
  SLOTS.forEach(function (s) { // 初期セットは常に所有（外せない・空にしない）
    var id = INITIAL_THEME + "_" + s; if (owned.indexOf(id) < 0) owned.push(id);
  });
  st.ownedItemIds = owned;
  if (isObj(raw.equipped)) SLOTS.forEach(function (s) {
    var id = raw.equipped[s];
    if (ITEM[id] && ITEM[id].slot === s && owned.indexOf(id) >= 0) st.equipped[s] = id;
    if (isObj(raw.equippedAt) && isFinite(+raw.equippedAt[s])) st.equippedAt[s] = +raw.equippedAt[s];
  });
  st.claimedBossRewardFloors = uniq((Array.isArray(raw.claimedBossRewardFloors) ? raw.claimedBossRewardFloors : [])
    .map(function (f) { return Math.round(+f); })
    .filter(function (f) { return f >= 10 && f % 10 === 0; })).sort(function (a, b) { return a - b; });
  st.claimedQuestRewardIds = uniq((Array.isArray(raw.claimedQuestRewardIds) ? raw.claimedQuestRewardIds : [])
    .filter(function (x) { return typeof x === "string"; }));
  var ownedTrophy = {};
  st.claimedBossRewardFloors.forEach(function (f) { ownedTrophy[f] = 1; });
  st.displayedTrophyFloors = uniq((Array.isArray(raw.displayedTrophyFloors) ? raw.displayedTrophyFloors : [])
    .map(function (f) { return Math.round(+f); })
    .filter(function (f) { return ownedTrophy[f]; })).slice(0, 4);
  st.displayedAt = +raw.displayedAt || 0;
  st.revision = Math.max(0, Math.round(+raw.revision) || 0);
  st.updatedAt = +raw.updatedAt || 0;
  return st;
}
// 2台マージ（xsync mergeGame から呼ぶ）。所有・報酬・台帳は和集合、配置はスロットごとに新しい方
function mergeNest(a, b) {
  var A = sanitize(a), B = sanitize(b), out = initialState();
  var tx = {};
  A.txs.concat(B.txs).forEach(function (t) { if (!tx[t.id]) tx[t.id] = t; });
  out.txs = Object.keys(tx).map(function (k) { return tx[k]; });
  out.coins = coinsOf(out);
  out.ownedItemIds = uniq(A.ownedItemIds.concat(B.ownedItemIds));
  SLOTS.forEach(function (s) {
    var src = (B.equippedAt[s] || 0) > (A.equippedAt[s] || 0) ? B : A;
    out.equipped[s] = src.equipped[s];
    out.equippedAt[s] = Math.max(A.equippedAt[s] || 0, B.equippedAt[s] || 0);
    if (out.ownedItemIds.indexOf(out.equipped[s]) < 0) out.equipped[s] = INITIAL_THEME + "_" + s;
  });
  out.claimedBossRewardFloors = uniq(A.claimedBossRewardFloors.concat(B.claimedBossRewardFloors))
    .sort(function (x, y) { return x - y; });
  out.claimedQuestRewardIds = uniq(A.claimedQuestRewardIds.concat(B.claimedQuestRewardIds));
  var disp = B.displayedAt > A.displayedAt ? B : A;
  var ownedT = {}; out.claimedBossRewardFloors.forEach(function (f) { ownedT[f] = 1; });
  out.displayedTrophyFloors = disp.displayedTrophyFloors.filter(function (f) { return ownedT[f]; }).slice(0, 4);
  out.displayedAt = Math.max(A.displayedAt, B.displayedAt);
  out.revision = Math.max(A.revision, B.revision);
  out.updatedAt = Math.max(A.updatedAt, B.updatedAt);
  return out;
}
function trophyMaterial(floor) { // 10-40木 / 50-90銀 / 100-金 / 200-宝石
  return floor >= 200 ? "gem" : floor >= 100 ? "gold" : floor >= 50 ? "silver" : "wood";
}
function trophyImg(floor) { // 形状は階で交互（同じ素材でも単調にならない）
  return "nest-img/trophy_" + trophyMaterial(floor) + "_" +
    ((Math.floor(floor / 10) % 2) ? "a" : "b") + ".webp";
}

/* ---------- ストア（保存先：S.nest 優先、なければ localStorage 単体） ---------- */
var listeners = [], busy = false; // busy = 購入連打防止
function sfx() {
  try { var s = global.KQ && KQ.session(); return s && KQ.ready() ? "@" + s.nick.toLowerCase() : ""; }
  catch (e) { return ""; }
}
function gameState() { try { return global.KQGame && KQGame.state; } catch (e) { return null; } }
var memState = null; // 単体保存時のキャッシュ（デモ用に差し替え可）
function load() {
  var S = gameState();
  if (S) {
    if (!S.nest) S.nest = sanitize(null); else S.nest = sanitize(S.nest);
    // xsync が nest.js を読む前にまぜた分（shared/xsync.js の nestPend）をここでまぜる（Claude 統合時）
    if (Array.isArray(S.nestPend)) { S.nestPend.forEach(function (x) { S.nest = mergeNest(S.nest, x); }); delete S.nestPend; }
    return S.nest;
  }
  if (memState) return memState;
  try { memState = sanitize(JSON.parse(global.localStorage.getItem("kq-nest-v1" + sfx()) || "null")); }
  catch (e) { memState = sanitize(null); }
  return memState;
}
function persist(st) {
  st.revision++; st.updatedAt = Date.now(); st.coins = coinsOf(st);
  var S = gameState();
  if (S) {
    S.nest = st;
    // game.js の save() は非公開のため、同じキーへ直接書いて xsync に拾わせる
    try { global.localStorage.setItem("kq-game-v1" + sfx(), JSON.stringify(S)); } catch (e) {}
    try { global.dispatchEvent(new Event("kq-game")); } catch (e) {}
  } else {
    memState = st;
    try { global.localStorage.setItem("kq-nest-v1" + sfx(), JSON.stringify(st)); } catch (e) {}
  }
  listeners.forEach(function (fn) { try { fn(st); } catch (e) {} });
}
function onChange(fn) { listeners.push(fn); }
function txId(prefix) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}
function maxFloor() { var S = gameState(); return S ? Math.max(1, +S.fl || 1) : (load()._demoFloor || 1); }

/* ---------- アクション（全部 {ok, reason} を返す。失敗時は何も変えない） ---------- */
function grantBossReward(floor) { // ボス撃破：通常100 / 真ボス（70階〜の2周目想定）150。一度だけ
  floor = Math.round(+floor);
  if (!(floor >= 10 && floor % 10 === 0)) return { ok: false, reason: "not-boss" };
  var st = load();
  if (st.claimedBossRewardFloors.indexOf(floor) >= 0) return { ok: false, reason: "claimed" };
  var amount = floor >= 70 ? 150 : 100;
  st.claimedBossRewardFloors.push(floor);
  st.txs.push({ id: "boss-" + floor, delta: amount, at: Date.now() }); // ID固定＝2台でも二重にならない
  if (st.displayedTrophyFloors.length < 4) { st.displayedTrophyFloors.push(floor); st.displayedAt = Date.now(); }
  persist(st);
  return { ok: true, amount: amount, trophy: floor };
}
function grantQuestReward(questId, amount) { // クエスト達成：既定10。一度だけ
  if (!questId) return { ok: false, reason: "no-id" };
  var st = load();
  if (st.claimedQuestRewardIds.indexOf(questId) >= 0) return { ok: false, reason: "claimed" };
  amount = Math.max(0, Math.round(+amount) || 10);
  st.claimedQuestRewardIds.push(String(questId));
  st.txs.push({ id: "quest-" + questId, delta: amount, at: Date.now() });
  persist(st);
  return { ok: true, amount: amount };
}
function buy(itemId, opts) { // 購入＋配置を原子的に。連打・残高不足・所持済み・未解禁では無変更
  if (busy) return { ok: false, reason: "busy" };
  var item = ITEM[itemId];
  if (!item) return { ok: false, reason: "unknown" };
  var st = load();
  if (st.ownedItemIds.indexOf(itemId) >= 0) return { ok: false, reason: "owned" };
  if (item.unlock && maxFloor() < item.unlock) return { ok: false, reason: "locked", unlock: item.unlock };
  if (coinsOf(st) < item.price) return { ok: false, reason: "short", need: item.price - coinsOf(st) };
  busy = true;
  try {
    st.txs.push({ id: txId("buy-" + itemId), delta: -item.price, at: Date.now() });
    st.ownedItemIds.push(itemId);
    if (!opts || opts.equip !== false) { st.equipped[item.slot] = itemId; st.equippedAt[item.slot] = Date.now(); }
    persist(st);
  } finally { busy = false; }
  return { ok: true, item: item };
}
function equip(itemId) { // 所持済みだけ配置できる（試着はプレビュー側）
  var item = ITEM[itemId]; if (!item) return { ok: false, reason: "unknown" };
  var st = load();
  if (st.ownedItemIds.indexOf(itemId) < 0) return { ok: false, reason: "not-owned" };
  st.equipped[item.slot] = itemId; st.equippedAt[item.slot] = Date.now();
  persist(st);
  return { ok: true };
}
function equipTheme(themeId) { // テーマでそろえる：持っている分だけ。勝手に買わない
  if (!THEME[themeId]) return { ok: false, reason: "unknown" };
  var st = load(), placed = 0, missing = [];
  SLOTS.forEach(function (s) {
    var id = themeId + "_" + s;
    if (st.ownedItemIds.indexOf(id) >= 0) {
      st.equipped[s] = id; st.equippedAt[s] = Date.now(); placed++;
    } else missing.push(id);
  });
  if (placed) persist(st);
  return { ok: true, placed: placed, missing: missing };
}
function themeSetPrice(themeId) { // 一式のうち未所持分の合計（2026-12-19 島田さん「やっぱ元に戻そう」→ 家具の値段の合計にもどした）
  var st = load();
  return SLOTS.reduce(function (sum, s) {
    var id = themeId + "_" + s;
    return sum + (st.ownedItemIds.indexOf(id) >= 0 ? 0 : ITEM[id].price);
  }, 0);
}
function buyThemeSet(themeId) { // テーマ一式をまとめて買ってセット。原子的に・連打防止
  if (busy) return { ok: false, reason: "busy" };
  if (!THEME[themeId]) return { ok: false, reason: "unknown" };
  var st = load();
  var missing = SLOTS.map(function (s) { return themeId + "_" + s; })
    .filter(function (id) { return st.ownedItemIds.indexOf(id) < 0; });
  if (!missing.length) return equipTheme(themeId);
  var unlock = THEME[themeId].unlock || 0;
  if (unlock && maxFloor() < unlock) return { ok: false, reason: "locked", unlock: unlock };
  var price = themeSetPrice(themeId);
  if (coinsOf(st) < price) return { ok: false, reason: "short", need: price - coinsOf(st), price: price };
  busy = true;
  try {
    st.txs.push({ id: txId("buy-set-" + themeId), delta: -price, at: Date.now() });
    missing.forEach(function (id) { st.ownedItemIds.push(id); });
    SLOTS.forEach(function (s) { st.equipped[s] = themeId + "_" + s; st.equippedAt[s] = Date.now(); });
    persist(st);
  } finally { busy = false; }
  return { ok: true, placed: 9, missing: [], price: price };
}
function skyForFloor(floor) { // 窓の景色は塔の外。テーマではなく高さで変わる
  floor = +floor || 1;
  return floor >= 200 ? "space" : floor >= 100 ? "night" : floor >= 50 ? "eve" : "day";
}
function toggleTrophy(floor) { // 棚に飾る（最大4・重複なし・所有のみ）。5個目は拒否して理由を返す
  floor = Math.round(+floor);
  var st = load();
  if (st.claimedBossRewardFloors.indexOf(floor) < 0) return { ok: false, reason: "not-owned" };
  var i = st.displayedTrophyFloors.indexOf(floor);
  if (i >= 0) st.displayedTrophyFloors.splice(i, 1);
  else {
    if (st.displayedTrophyFloors.length >= 4) return { ok: false, reason: "full" };
    st.displayedTrophyFloors.push(floor);
  }
  st.displayedAt = Date.now();
  persist(st);
  return { ok: true, displayed: st.displayedTrophyFloors.slice() };
}
function randomEquipped() { // デモ／混在テスト用：保存しないランダム組み合わせ
  var eq = {};
  SLOTS.forEach(function (s) { eq[s] = THEMES[Math.floor(Math.random() * THEMES.length)].id + "_" + s; });
  return eq;
}

/* ---------- 描画（素材が無くてもプレースホルダで立体的に見せる） ---------- */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
  return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function shade(hex, f) { // f<1で暗く、>1で明るく
  var n = parseInt(hex.slice(1), 16), r = Math.min(255, ((n >> 16) & 255) * f),
      g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
  return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
}
// 部屋HTML。equippedOverride＝試着プレビュー（保存しない）。party=[{img}] 最大3
// パーティの置き場所を決める。ポーズ絵のない子・卵は自分の番号の PET_SPOTS（今まで通り）。
// ポーズ絵のある子は「自分の番号の場所」か「あいている追加スポット」から1つ（同じ場所に2体はなし・窓は1体だけ・
// トロフィーの前は棚にトロフィーがあるときだけ）。訪問中は POSE_PICK で固定。pick を渡すとその名前を優先（撮影用）。
function poseKey(p) {
  if (!p) return "";
  if (p.key) return p.key;
  var m = /([a-z]+\d)\.webp/.exec(p.img || "");
  return m ? m[1] : "";
}
function petPlaces(theme, party, hasTrophy, pick) {
  var base = (theme && PET_SPOTS[theme]) || PET_SPOTS_DEFAULT, ex = (theme && POSE_SPOTS[theme]) || null;
  var BASE_POSE = ["bed", "rug", "chair"], v = (ex && ex.v) || {};
  var keys = party.map(function (p) { var k = poseKey(p); return ex && p && p.stage !== 0 && POSE_HAVE[k] ? k : ""; });
  var memo = theme + "|" + keys.join(",") + "|" + (hasTrophy ? 1 : 0) + "|" + (pick || []).join(",");
  if (!POSE_PICK[memo]) {
    var taken = {}, out = [];
    party.forEach(function (p, i) {
      var b = base[i], k = keys[i];
      if (!k) { out.push({ s: b }); return; }
      var bp = BASE_POSE[i] === "bed" ? "bed" : v[BASE_POSE[i]] || BASE_POSE[i];
      var cand = [{ s: b, pose: bp, key: k, id: BASE_POSE[i] }];
      ["shelf", "window", "desk", "trophy"].forEach(function (n) {
        if (!ex[n] || taken[n] || (n === "trophy" && !hasTrophy)) return;
        cand.push({ s: { kind: n, cx: ex[n][0], by: ex[n][1], w: ex[n][2] }, pose: n, key: k, id: n });
      });
      var want = pick && pick[i], c = null;
      cand.forEach(function (x) { if (x.id === want) c = x; });
      if (!c) c = cand[Math.floor(Math.random() * cand.length)];
      taken[c.id] = 1; out.push(c);
    });
    POSE_PICK[memo] = out;
  }
  return POSE_PICK[memo];
}
function roomHTML(equipped, opts) {
  opts = opts || {};
  var st = load();
  var trophies = opts.trophies || st.displayedTrophyFloors;
  var setTheme = SLOTS.every(function (sl) {
    return ITEM[equipped[sl]].theme === ITEM[equipped.wallpaper].theme;
  }) && opts.mockSet !== false ? ITEM[equipped.wallpaper].theme : null;
  var html = '<div class="nest-room' + (setTheme ? " nest-room-set" : "") +
    '" role="img" aria-label="巣の部屋"' +
    (setTheme && MOCK_ASPECT[setTheme] ? ' style="aspect-ratio:' + MOCK_ASPECT[setTheme] + '"' : "") + ">";
  // 壁（左面・右面で明暗差）＋床。壁紙テーマの色で描き、素材があれば差し替わる
  var wp = THEME[ITEM[equipped.wallpaper].theme], fl = THEME[ITEM[equipped.floor].theme];
  html += '<div class="nest-wall nest-wall-l" style="background:' +
    "repeating-linear-gradient(0deg," + shade(wp.color, 1.15) + " 0 14px," + shade(wp.color, 1.05) + " 14px 28px)" + '"></div>';
  html += '<div class="nest-wall nest-wall-r" style="background:' +
    "repeating-linear-gradient(0deg," + shade(wp.color, 0.9) + " 0 14px," + shade(wp.color, 0.82) + " 14px 28px)" + '"></div>';
  html += '<div class="nest-floor" style="background:' +
    "repeating-linear-gradient(90deg," + shade(fl.color, 1.1) + " 0 22px," + shade(fl.color, 0.95) + " 22px 44px)" + '"></div>';
  // 壁紙素材（800x600・窓穴は透明に切ってある。無ければ上のCSS描画が残る）
  html += '<img class="nest-bg-img nest-bg-wallpaper" src="' +
    esc((opts.assetBase || "") + ITEM[equipped.wallpaper].img) +
    '" alt="" onerror="this.style.display=\'none\'">';
  // 窓の景色（fix8）：窓素材は枠・カーテンだけでガラスは透明。
  // 景色は塔の外なのでテーマ共通、高さで day→eve→night→space に変わる。
  var sky = opts.sky || skyForFloor(opts.floor || maxFloor());
  html += '<div class="nest-window-hole nest-sky-' + sky + '"></div>';
  // 床素材（800x600・床ポリゴンのみ。無ければCSS描画が残る）
  html += '<img class="nest-bg-img nest-bg-floor" src="' +
    esc((opts.assetBase || "") + ITEM[equipped.floor].img) +
    '" alt="" onerror="this.style.display=\'none\'">';
  // 家具スロット（奥→手前）
  ["window", "fireplace", "shelf", "bed", "desk", "chair", "lamp"].forEach(function (slot) {
    var item = ITEM[equipped[slot]], box = SLOT_BOX[slot], t = THEME[item.theme];
    html += '<div class="nest-slot nest-slot-' + slot + '" style="left:' + box.x + "%;top:" + box.y +
      "%;width:" + box.w + "%;height:" + box.h + "%;z-index:" + box.z + '">' +
      '<img class="nest-img" src="' + esc((opts.assetBase || "") + item.img) + '" alt="" onload="this.nextElementSibling.style.display=\'none\'" ' +
      'onerror="this.style.display=\'none\'">' +
      '<div class="nest-ph" style="--c:' + t.color + ";--c2:" + shade(t.color, 0.72) +
      ";--sub:" + t.sub + '"><span>' + esc(item.name) + "</span></div></div>";
  });
  // 壁飾り（fix5）：壁紙テーマに合わせた額絵（左壁）＋ガーランド（右壁・暖炉の上）。
  // 購入スロットではなく自動装飾。素材が無ければ出ないだけ。
  var base = opts.assetBase || "";
  html += '<img class="nest-decor nest-decor-frame" src="' + esc(base + "nest-img/" + wp.id + "_wallframe.webp") +
    '" alt="" onerror="this.remove()">';
  html += '<img class="nest-decor nest-decor-garland" src="' + esc(base + "nest-img/" + wp.id + "_garland.webp") +
    '" alt="" onerror="this.remove()">';
  // 壁時計（fix8）：右壁上部・暖炉の上の空きを埋める（壁紙テーマ追随）
  html += '<img class="nest-decor nest-decor-clock" src="' + esc(base + "nest-img/" + wp.id + "_clock.webp") +
    '" alt="" onerror="this.remove()">';
  // 生活小物（fix5+fix7）：机の上の本・カップ（机テーマ）／ベッドのクッションと
  // ベッド横のゴミ箱（ベッドテーマ）／床のスリッパと本（床テーマ）。
  // 置き場所は全テーマ同じ座標の自動装飾（買えない・テーマ選択で一緒にセット）。
  html += '<img class="nest-prop nest-prop-desk" src="' + esc(base + "nest-img/" + ITEM[equipped.desk].theme + "_deskprop.webp") +
    '" alt="" onerror="this.remove()">';
  html += '<img class="nest-prop nest-prop-cushion" src="' + esc(base + "nest-img/" + ITEM[equipped.bed].theme + "_cushion.webp") +
    '" alt="" onerror="this.remove()">';
  html += '<img class="nest-prop nest-prop-floor" src="' + esc(base + "nest-img/" + ITEM[equipped.floor].theme + "_floorprop.webp") +
    '" alt="" onerror="this.remove()">';
  html += '<img class="nest-prop nest-prop-bin" src="' + esc(base + "nest-img/" + ITEM[equipped.bed].theme + "_bin.webp") +
    '" alt="" onerror="this.remove()">';
  // トロフィー：棚の天面に直接。ただし一式モック表示では図の中に既に
  // トロフィーが描かれているので重ねない（まるまる使うため）。
  var shown = setTheme ? [] : trophies.slice(0, 4), layout = TROPHY_LAYOUTS[shown.length] || [];
  shown.forEach(function (f, i) {
    var box = layout[i];
    html += '<div class="nest-trophy nest-trophy-' + trophyMaterial(f) + '" style="left:' + box.x +
      "%;top:" + box.y + "%;width:" + box.w + "%;height:" + box.h + "%;z-index:" + box.z +
      '" title="' + f + '階トロフィー"><img src="' + esc(base + trophyImg(f)) +
      '" alt="" onerror="this.remove()"><span class="nest-trophy-num">' + f + "</span></div>";
  });
  // 光の演出（fix5）：暖炉とランプの光だまり＋壁のグラデーション（夜のドールハウス）
  html += '<div class="nest-light"></div>';
  // テーマ一式（fix8）：fix6 のモック部屋をまるまる重ねる。
  // 読めなければ下の合成が見える。パーティだけこの上。
  if (setTheme) html += '<img class="nest-mock-img" src="' +
    esc(base + "nest-img/room_" + setTheme + ".webp") + '" alt="" onerror="this.remove()">';
  if (setTheme && MOCK_TROPHY[setTheme]) {
    var got = opts.claimed;
    if (!got) { try { got = load().claimedBossRewardFloors; } catch (e) { got = []; } }
    // たおしたボスの階（10の倍数）のうち、高い方から4つを左から低い順に置く（木→銀→金→宝石と育つ）
    var tf = (got || []).filter(function (f) { return f > 0 && f % 10 === 0; })
      .sort(function (a, b) { return a - b; }).slice(-4);
    var ar = MOCK_ASPECT[setTheme] === "4/3" ? 4 / 3 : 1;
    tf.forEach(function (f, i) {
      var q = MOCK_TROPHY[setTheme][i], h = q[2] * 1.5 * ar;
      html += '<div class="nest-trophy nest-trophy-' + trophyMaterial(f) + ' nest-mock-trophy" style="left:' + (q[0] - q[2] / 2) +
        "%;top:" + (q[1] - h) + "%;width:" + q[2] + "%;height:" + h + '%" title="' + f + '階トロフィー"><img src="' +
        esc(base + trophyImg(f)) + '" alt="" onerror="this.remove()"></div>';
    });
  }
  // パーティ（fix9 スポット制）：一式表示はテーマ別スポット、合成表示は既定スポット。
  // p.stage（0=卵/1/2/3=最終）があれば大きさに反映（卵は小さくちょこん）。
  var spots = (setTheme && PET_SPOTS[setTheme]) || PET_SPOTS_DEFAULT;
  var party = (opts.party || []).slice(0, 3);
  var place = petPlaces(setTheme, party, setTheme && tf ? tf.length > 0 : false, opts.posePick);
  party.forEach(function (p, i) {
    var pl = place[i], sp = pl.s;
    var scale = p && p.scale ? p.scale
      : (p && typeof p.stage === "number" ? [0.72, 0.88, 1, 1.08][Math.min(3, Math.max(0, p.stage))] : 1);
    var img = p && p.img, w = sp.w * scale, cls = sp.kind;
    if (pl.pose) { img = base + "img/pose/" + pl.key + "_" + pl.pose + ".webp"; w = sp.w * 1.1 * scale; cls += " nest-pose nest-pose-" + pl.pose; }
    html += '<div class="nest-party nest-party-' + cls + '" style="left:' + sp.cx + "%;top:" + sp.by +
      "%;width:" + w + "%;z-index:" + (12 + Math.round(sp.by / 10)) + '">' +
      (img ? '<img src="' + esc(img) + '" alt=""' + (pl.pose && p.img ? ' data-fb="' + esc(p.img) + '"' : "") +
        ' onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.removeAttribute(\'data-fb\')}else this.style.display=\'none\'">' : "") + "</div>";
  });
  return html + "</div>";
}
function coinHTML(n) {
  return '<span class="nest-coin" aria-hidden="true">●</span> ' +
    (n > MAX_COINS ? "999,999+" : Number(n).toLocaleString("ja-JP"));
}

/* ---------- ショップ＋部屋のマウント ---------- */
// opts: { party, sky, assetBase, demo } demo=true で試着・購入を保存しない（デモページ用）
function mount(el, opts) {
  if (!el || typeof document === "undefined") return null;
  opts = opts || {};
  var view = { slot: "bed", theme: "all", preview: null, confirmId: null, confirmSet: null, setMsg: null };
  function equippedNow() {
    var eq = Object.assign({}, load().equipped);
    if (view.preview) eq[ITEM[view.preview].slot] = view.preview; // 試着は表示だけ
    return eq;
  }
  function render() {
    var st = load(), coins = coinsOf(st), floor = maxFloor();
    var items = SLOTS.indexOf(view.slot) >= 0
      ? THEMES.filter(function (t) { return view.theme === "all" || t.id === view.theme; })
          .map(function (t) { return ITEM[t.id + "_" + view.slot]; }) : [];
    var h = '<div class="nest-wrap">';
    h += '<div class="nest-head"><div class="nest-coins">' + coinHTML(coins) + "</div>" +
      '<div class="nest-how">ボスをたおすと100（真・ボス150）、クエストたっせいで10</div></div>';
    h += '<div class="nest-preview">' + roomHTML(equippedNow(), opts) +
      (view.preview ? '<div class="nest-trying">試着中：' + esc(ITEM[view.preview].name) +
        '（まだ買ってないよ）</div>' : "") + "</div>";
    // テーマを選ぶ（fix7）：ワンタップでテーマ一式に切り替わる。
    // 持っている分だけそろえる（勝手に買わない）。足りない分はメッセージで知らせる。
    var curTheme = SLOTS.every(function (sl) {
      return ITEM[st.equipped[sl]].theme === ITEM[st.equipped.wallpaper].theme;
    }) ? ITEM[st.equipped.wallpaper].theme : null;
    h += '<div class="nest-theme-pick"><h3>テーマ一式を選ぶ（部屋まるごと）</h3><div class="nest-theme-grid">' +
      THEMES.map(function (t) {
        var n = SLOTS.filter(function (sl) { return st.ownedItemIds.indexOf(t.id + "_" + sl) >= 0; }).length;
        var price = themeSetPrice(t.id);
        var label = curTheme === t.id ? "いまの部屋"
          : t.unlock && floor < t.unlock ? t.unlock + "階で解禁"
          : price ? "一式 " + coinHTML(price) : "そろってる";
        return '<button type="button" class="nest-theme-btn' + (curTheme === t.id ? " on" : "") +
          '" data-set="' + t.id + '" style="--c:' + t.color + '">' +
          '<img src="' + esc((opts.assetBase || "") + "nest-img/room_" + t.id + ".webp") +
          '" alt="" onerror="this.remove()"><span>' + esc(t.name) + "</span><small>" +
          label + "</small></button>";
      }).join("") + "</div>" +
      (view.setMsg ? '<p class="nest-set-msg">' + esc(view.setMsg) + "</p>" : "") + "</div>";
    // 家具の個別選択・ショップ（コインは残す。今は一式が主、個別は下）
    // 2026-12-19 島田さん「家具の個別選択は今後、今はテーマ一式セット」→ opts.individual のときだけ出す（Claude 統合時）
    if (opts.individual) {
    h += '<h3 class="nest-shop-h">家具を個別に選ぶ・買う</h3>';
    h += '<div class="nest-tabs" role="tablist">' + SLOTS.map(function (s) {
      return '<button type="button" class="nest-tab' + (view.slot === s ? " on" : "") +
        '" data-slot="' + s + '">' + SLOT_NAME[s] + "</button>";
    }).join("") + "</div>";
    // テーマチップ
    h += '<div class="nest-chips">' +
      '<button type="button" class="nest-chip' + (view.theme === "all" ? " on" : "") +
      '" data-theme="all">すべてのテーマ</button>' +
      THEMES.map(function (t) {
        return '<button type="button" class="nest-chip' + (view.theme === t.id ? " on" : "") +
          '" data-theme="' + t.id + '" style="--c:' + t.color + '">' + esc(t.name) + "</button>";
      }).join("") + "</div>";
    // 商品カード
    h += '<div class="nest-cards">' + items.map(function (item) {
      var owned = st.ownedItemIds.indexOf(item.id) >= 0;
      var placed = st.equipped[item.slot] === item.id;
      var locked = item.unlock && floor < item.unlock;
      var t = THEME[item.theme];
      var btn = placed ? '<span class="nest-badge placed">置いてる</span>'
        : owned ? '<button type="button" class="nest-buy" data-equip="' + item.id + '">置く</button>'
        : locked ? '<span class="nest-badge locked">' + item.unlock + "階で解禁</span>"
        : '<button type="button" class="nest-buy" data-buy="' + item.id + '"' +
          (coins < item.price ? " disabled" : "") + ">" + coinHTML(item.price) + "</button>";
      return '<div class="nest-card nest-card-' + item.slot + (view.preview === item.id ? " trying" : "") +
        '" data-card="' + item.id + '" style="--c:' + t.color + '">' +
        '<div class="nest-card-art"><img src="' + esc((opts.assetBase || "") + item.img) +
        '" alt="" onload="this.nextElementSibling.style.display=\'none\'" onerror="this.style.display=\'none\'">' +
        '<div class="nest-ph" style="--c:' + t.color + ";--c2:" + shade(t.color, 0.72) +
        ";--sub:" + t.sub + '"><span>' + esc(item.name) + "</span></div></div>" +
        '<div class="nest-card-band">' + esc(item.name) + "</div>" +
        '<div class="nest-card-theme">' + esc(t.name) + "</div>" +
        '<div class="nest-card-row">' + (owned && !placed ? '<span class="nest-badge">持ってる</span>' : "") +
        btn + "</div></div>";
    }).join("") + "</div>";
    }
    // トロフィー集（売らない・別枠）
    h += '<div class="nest-trophies"><h3>トロフィー集（棚に4つまで飾れる）</h3>';
    if (!st.claimedBossRewardFloors.length) h += "<p>ボスをたおすと、階の数字入りトロフィーがもらえるよ。</p>";
    h += st.claimedBossRewardFloors.map(function (f) {
      var on = st.displayedTrophyFloors.indexOf(f) >= 0;
      return '<button type="button" class="nest-trophy-btn nest-trophy-' + trophyMaterial(f) +
        (on ? " on" : "") + '" data-trophy="' + f + '"><img src="' +
        esc((opts.assetBase || "") + trophyImg(f)) + '" alt="" onerror="this.remove()">' +
        f + "階" + (on ? " 飾ってる" : "") + "</button>";
    }).join("") + "</div>";
    // 購入確認（誤タップ防止）
    if (view.confirmId) {
      var ci = ITEM[view.confirmId];
      h += '<div class="nest-dialog-back"><div class="nest-dialog" role="dialog" aria-modal="true">' +
        "<p>「" + esc(ci.name) + "」を " + coinHTML(ci.price) + " で買う？</p>" +
        '<div class="nest-dialog-row"><button type="button" data-confirm="yes">買う</button>' +
        '<button type="button" data-confirm="no">やめる</button></div></div></div>';
    }
    if (view.confirmSet) {
      var ct = THEME[view.confirmSet];
      h += '<div class="nest-dialog-back"><div class="nest-dialog" role="dialog" aria-modal="true">' +
        "<p>「" + esc(ct.name) + "」一式を " + coinHTML(themeSetPrice(ct.id)) + " で買ってセットする？</p>" +
        '<div class="nest-dialog-row"><button type="button" data-confirm-set="yes">一式買う</button>' +
        '<button type="button" data-confirm-set="no">やめる</button></div></div></div>';
    }
    el.innerHTML = h + "</div>";
  }
  el.addEventListener("click", function (e) {
    var b = e.target.closest("button,[data-card]"); if (!b) return;
    if (b.dataset.slot) { view.slot = b.dataset.slot; view.preview = null; render(); return; }
    if (b.dataset.theme) { view.theme = b.dataset.theme; render(); return; }
    if (b.dataset.buy) { view.confirmId = b.dataset.buy; render(); return; }
    if (b.dataset.confirm) {
      var id = view.confirmId; view.confirmId = null;
      if (b.dataset.confirm === "yes" && id) { buy(id); view.preview = null; }
      render(); return;
    }
    if (b.dataset.equip) { equip(b.dataset.equip); view.preview = null; render(); return; }
    if (b.dataset.confirmSet) {
      var setId = view.confirmSet; view.confirmSet = null;
      if (b.dataset.confirmSet === "yes" && setId) {
        var br = buyThemeSet(setId);
        view.setMsg = br.ok ? THEME[setId].name + "一式をセットしたよ"
          : br.reason === "short" ? "コインがあと" + br.need.toLocaleString("ja-JP") + "たりないよ"
          : br.reason === "locked" ? br.unlock + "階で解禁だよ" : null;
        view.preview = null;
      }
      render(); return;
    }
    if (b.dataset.set) {
      if (themeSetPrice(b.dataset.set) > 0) { view.confirmSet = b.dataset.set; render(); return; }
      equipTheme(b.dataset.set); view.preview = null; view.setMsg = null;
      render(); return;
    }
    if (b.dataset.trophy) { toggleTrophy(+b.dataset.trophy); render(); return; }
    if (b.dataset.card) { // カードタップ＝試着（保存しない）
      var item = ITEM[b.dataset.card], st = load();
      view.preview = st.equipped[item.slot] === item.id ? null : item.id;
      render();
    }
  });
  onChange(render);
  render();
  return { render: render, clearPreview: function () { view.preview = null; render(); } };
}

var api = { THEMES: THEMES, THEME: THEME, ITEM: ITEM, SLOTS: SLOTS, SLOT_NAME: SLOT_NAME,
  SLOT_BOX: SLOT_BOX, TROPHY_BOX: TROPHY_BOX, TROPHY_LAYOUTS: TROPHY_LAYOUTS, PARTY_BOX: PARTY_BOX, PET_SPOTS: PET_SPOTS, POSE_SPOTS: POSE_SPOTS, POSE_HAVE: POSE_HAVE, petPlaces: petPlaces, PET_SPOTS_DEFAULT: PET_SPOTS_DEFAULT,
  initialState: initialState, sanitize: sanitize, mergeNest: mergeNest, coinsOf: coinsOf,
  load: load, persist: persist, onChange: onChange, maxFloor: maxFloor,
  grantBossReward: grantBossReward, grantQuestReward: grantQuestReward,
  buy: buy, equip: equip, equipTheme: equipTheme, buyThemeSet: buyThemeSet,
  themeSetPrice: themeSetPrice, skyForFloor: skyForFloor, MOCK_ASPECT: MOCK_ASPECT,
  toggleTrophy: toggleTrophy,
  randomEquipped: randomEquipped, trophyMaterial: trophyMaterial, trophyImg: trophyImg,
  roomHTML: roomHTML, mount: mount,
  _setMemState: function (st) { memState = st ? sanitize(st) : null; } };
global.KQNest = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
