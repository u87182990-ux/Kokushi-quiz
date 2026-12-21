/* 育成＋塔ゲーム（2026-12-18〜）
 *  ・ホームの「🥚 育成と塔ゲームをためす」を押した端末だけで動く（localStorage kq-game-on = "1"）。
 *    押していない人は、このファイル自体を読みこまない（shared/update.js が読む）。
 *  ・ドリルの答え合わせのたびに KQGame.answer({app, id, ok, field}) が呼ばれる（過去問・苦手リストのある追加ドリル）。
 *    解いている間は何も出さない。ホームのカードと塔のページ（game/）でまとめて見せる。
 *  ・記録は端末に保存（kq-game-v1@ニックネーム）。ログイン中は shared/xsync.js がクラウドとそろえる。
 *  ・数値はシミュレーション表（2026-12-18）のとおり。
 */
(function () {
  if (window.KQGame) return;
  var me = document.currentScript;
  var ROOT = new URL("..", me ? me.src : location.href).href;
  var L = window.localStorage;

  /* ---------- データ ---------- */
  // タイプ（卵）と系統。卵を割ると、そのタイプの系統からランダムで1つ出る。
  // 系統を足すとき：game/img/<系統>0〜5.webp（タマゴ,1段目,2段目,基礎型,臨床型,バランス型）を置いて LINES に1行
  var TYPES = {
    water: { n: "水タイプ", egg: "pen0", c: "#2f86f0" },
    fire: { n: "火タイプ", egg: "rab0", c: "#e0302a" },
    grass: { n: "草タイプ", egg: "tur0", c: "#2fae4a" }
  };
  var LINES = {
    // 2026-12-18 最初のペンギン（1段目がポッチャマ似）とカメ（頭の芽・背中の木がナエトル似）は卵から出さない。絵は卵の絵として残す
    rab: { t: "fire", n: "ウサギ" },
    // 2026-12-18 りょうさんのオリジナル（第3版）
    gbs: { t: "grass", n: "サクラけもの" },
    wtu: { t: "water", n: "イズミガメ" },
    wpe: { t: "water", n: "マフラーペンギン" },
    fck: { t: "fire", n: "ホムラどり" },
    fdr: { t: "fire", n: "ホムラりゅう" },
    fpg: { t: "fire", n: "ホムラぶた" },
    ggk: { t: "grass", n: "コノハヤモリ" },
    fhh: { t: "fire", n: "ホムラハリネズミ" },
    wam: { t: "water", n: "アオガエル" },
    wcr: { t: "water", n: "ミズワニ" },
    fmk: { t: "fire", n: "ホムラザル" },
    glz: { t: "grass", n: "ハナカンムリりゅう" },
    gtu: { t: "grass", n: "ハスノカメ" }
  };
  var KINDS = LINES;
  var STAGE = ["タマゴ", "1段目", "2段目", "基礎型", "臨床型", "バランス型"];
  var EN = {
    e1_0: ["ハグルマゴーレム", "医用工学"], e1_1: ["ジシャクマン", "MRI"], e1_2: ["ホウシャスライム", "放射化学"], e1_3: ["ホネゴースト", "X線撮影"],
    e1_4: ["デンパクラゲ", "超音波"], e1_5: ["スキャナーマ", "CT"], e1_6: ["ベクレデビル", "放射能"], e1_7: ["キンニクガイコツ", "解剖"],
    e1_8: ["フラスコン", "化学"], e1_9: ["アトムン", "原子物理"], e1_10: ["メディロボ", "医療機器"], e1_11: ["シャヘイナイト", "防護"],
    e2_0: ["チュウシャキン", "造影剤"], e2_1: ["ホウタイマミー", "処置"], e2_2: ["テンテキゴースト", "点滴"], e2_3: ["タイオンドラゴン", "バイタル"],
    e2_4: ["チョウシンスネーク", "診察"], e2_5: ["カプセルン", "薬"], e2_6: ["ビンヅメブレイン", "脳・神経"], e2_7: ["メダマコウモリ", "眼・水晶体"],
    e2_8: ["ガンコシカ", "歯科撮影"], e2_9: ["ドキドキハート", "循環器"], e2_10: ["ハイクラゲ", "呼吸器"], e2_11: ["ガイコツナイト", "骨"],
    e3_0: ["ナマリエプロン", "防護衣"], e3_1: ["カウンターロボ", "GM計数管"], e3_2: ["ケンシュツタンク", "検出器"], e3_3: ["フィルムゴースト", "フィルム"],
    e3_4: ["ヤクビンスライム", "放射性医薬品"], e3_5: ["ホウシャガ", "生物影響"], e3_6: ["ベータバチ", "β線"], e3_7: ["ランダムシ", "統計"],
    e3_8: ["ナマリガメ", "遮へい"], e3_9: ["ジュウジガニ", "救急"], e3_10: ["デンシフェアリー", "電子"], e3_11: ["クリスタルン", "シンチレータ"]
  };
  var ENS = Object.keys(EN);
  // 2026-12-18 追加の粗ドット版（同じモチーフの別の姿）：x1_/x2_/x3_ ＝ e1_/e2_/e3_ の「Ⅱ」。16階からまざる
  var ENS2 = ENS.map(function (k) { var x = "x" + k.slice(1); EN[x] = [EN[k][0] + "Ⅱ", EN[k][1]]; return x; });
  // ボス：10階ごとに順番。f＝特効の分野（過去問の分野名）、a＝特効の追加ドリル
  var BOSS = [
    { k: "boss0", n: "ギアキング", s: "医用工学", f: ["医用工学"], a: ["ikou-bunya"] },
    { k: "boss1", n: "マグネドラゴン", s: "画像検査（MRI）", f: ["診療画像検査学"], a: ["mri"] },
    { k: "boss2", n: "キングRIスライム", s: "放射化学", f: ["放射化学"], a: ["houka"] },
    { k: "boss3", n: "CTサーペント", s: "画像工学・画像情報", f: ["医用画像情報学", "画像工学"], a: ["shinohara", "sugiura", "shoken"] },
    { k: "boss4", n: "ヒバクの死神", s: "安全管理", f: ["放射線安全管理学", "医療安全学"], a: [] },
    { k: "boss5", n: "放射能の魔王", s: "物理・治療", f: ["放射線物理学", "放射線治療技術学"], a: ["chiryod", "yamauchi"] }
  ];
  // 基礎 / 臨床
  var BASIC = ["基礎医学大要", "放射線物理学", "放射化学", "放射線生物学", "放射線計測学", "医用工学", "医用画像情報学", "画像工学"];
  /* ---------- ゾーンと休憩所（2026-12-21 改善案 Phase1） ----------
     10階ごとにゾーン（名前は仮。背景の絵は Muse から届いたら差しかえ）。5・15・25…階をこえると休憩所の3択が1つたまる（3つまで保留OK） */
  // Muse の背景10枚（game/img/zone/z0〜z9.webp、2026-12-21）。100階からは周回（2周目…）
  var ZONES = ["草原", "森", "水晶洞窟", "海辺", "夕焼け丘", "雪山", "火山", "雲の上", "星空", "頂上の城"];
  var zoneOf = function (F) { return Math.floor((Math.max(1, F) - 1) / 10) % ZONES.length; };
  var lapOf = function (F) { return Math.floor((Math.max(1, F) - 1) / (ZONES.length * 10)) + 1; };
  // お守り12種（Muse の絵 game/img/charm/<id>.webp）。科目のお守りは f の科目が苦手な順に、あとは汎用。効果は Phase2（いまは集めるだけ）
  var CHARMS = [
    { id: "keisoku", n: "計測", f: ["放射線計測学"] },
    { id: "physics", n: "物理", f: ["放射線物理学", "放射化学", "放射線生物学"] },
    { id: "mri", n: "MRI", f: ["診療画像検査学"] },
    { id: "image", n: "画像情報", f: ["医用画像情報学", "画像工学", "医用工学"] },
    { id: "nuclear", n: "核医学", f: ["核医学検査技術学"] },
    { id: "safety", n: "安全管理", f: ["放射線安全管理学", "医療安全学"] },
    { id: "clinical", n: "臨床", f: ["放射線治療技術学", "基礎医学大要"] },
    { id: "heal", n: "回復", f: [] }, { id: "exp", n: "経験値", f: [] }, { id: "coin", n: "コイン", f: [] },
    { id: "focus", n: "集中", f: [] }, { id: "rest", n: "休憩", f: [] }
  ];
  var charmById = function (id) { return CHARMS.filter(function (c) { return c.id === id; })[0] || null; };
  var charmImg = function (id) { return ROOT + "game/img/charm/" + id + ".webp"; };
  var isRest = function (F) { return F % 5 === 0 && F % 10 !== 0; };
  var REST_COIN = 50, REST_MAX = 3;
  var APP_KIND = { kisod: "b", chiryod: "c", houka: "b", keisoku: "b", yamauchi: "b", shinohara: "b", sugiura: "b", shoken: "b", mri: "c", "ikou-bunya": "b", yosou79: "x" };
  var APP_FIELD = { kisod: "基礎医学大要", chiryod: "放射線治療技術学", houka: "放射化学", keisoku: "放射線計測学", yamauchi: "放射線物理学", shinohara: "画像工学", sugiura: "医用画像情報学", shoken: "医用画像情報学", mri: "診療画像検査学", "ikou-bunya": "医用工学" };
  var TITLES = ["", "塔の見習い", "雲の上の学徒", "星をつかむ者", "天空の研究者", "銀河の技師", "伝説の放射線技師"];
  var AURA = ["", "#7fd3ff", "#ffcf4a", "#ff8ad8", "#8fff9a", "#c9a0ff"];

  /* ---------- ちいさな道具 ---------- */
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var ymd = function (t) { var d = new Date(t == null ? Date.now() : t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var sfx = function () { try { var s = window.KQ && KQ.session(); return s && KQ.ready() ? "@" + s.nick.toLowerCase() : ""; } catch (e) { return ""; } };
  var key = function () { return "kq-game-v1" + sfx(); };
  function load() { try { var v = JSON.parse(L.getItem(key()) || "null"); return v && typeof v === "object" ? v : null; } catch (e) { return null; } }
  function save() { if (!S) return; snap(); S.at = Date.now(); try { L.setItem(key(), JSON.stringify(S)); } catch (e) {} fire(); }
  /* ---------- バックアップ ----------
     ・自動：その日はじめて記録が変わる前に、ひとつ前の記録を端末にとっておく（3日分 kq-game-bak-v1）
     ・手動：「バックアップをコピー」の文字（KQG1:…）を、メモなどに貼っておけば、どの端末でも戻せる */
  var bKey = function () { return "kq-game-bak-v1" + sfx(); };
  function baks() { try { var a = JSON.parse(L.getItem(bKey()) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function snap() {
    var raw = L.getItem(key()); if (!raw) return;
    var a = baks(), today = ymd(); if (a.length && a[a.length - 1].day === today) return;
    a.push({ day: today, at: Date.now(), st: raw, al: L.getItem(aKey()) || "[]" });
    try { L.setItem(bKey(), JSON.stringify(a.slice(-3))); } catch (e) { try { L.setItem(bKey(), JSON.stringify(a.slice(-1))); } catch (e2) {} }
  }
  function toCode() {
    var j = JSON.stringify({ st: S, al: album() });
    return "KQG1:" + btoa(unescape(encodeURIComponent(j)));
  }
  function use(st, al) {
    if (!st || !Array.isArray(st.mons) || !st.mons.length) return false;
    snap();
    try { L.setItem(key(), JSON.stringify(st)); if (Array.isArray(al)) L.setItem(aKey(), JSON.stringify(al)); } catch (e) { return false; }
    reload(); return true;
  }
  function fromCode(code) {
    try { var t = String(code || "").trim().replace(/^KQG1:/, ""); var o = JSON.parse(decodeURIComponent(escape(atob(t)))); return use(upgrade(o.st), o.al); } catch (e) { return false; }
  }
  function fromBak(i) { var b = baks()[i]; if (!b) return false; try { return use(JSON.parse(b.st), JSON.parse(b.al)); } catch (e) { return false; } }
  function fire() { try { window.dispatchEvent(new Event("kq-game")); } catch (e) {} }
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function rnd(seed) { var t = (seed * 2654435761) >>> 0 || 1; return function () { t ^= t << 13; t >>>= 0; t ^= t >>> 17; t ^= t << 5; t >>>= 0; return (t % 100000) / 100000; }; }

  /* ---------- 数値 ---------- */
  var needExp = function (lv) { return lv <= 1 ? 0 : Math.round(100 * Math.pow(lv - 1, 1.5)); };   // その Lv になるまでの累計
  function lvOf(x) { var l = 1; while (needExp(l + 1) <= x) l++; return l; }
  // m＝1体の子 { id, type, kind, name, exp, bp, cp, br }
  function stageOf(m) { var lv = lvOf(m.exp); return lv < 3 ? 0 : lv < 10 ? 1 : lv < 30 ? 2 : (m.br || 5); }
  function branchNow(m) { var t = (m.bp || 0) + (m.cp || 0), r = t ? (m.bp || 0) / t : 0.5; return r >= 0.6 ? 3 : r <= 0.4 ? 4 : 5; }
  var baseExp = function (rate) { return rate == null ? 20 : Math.max(5, Math.min(40, Math.round(42 - 0.4 * rate))); };
  var comboMul = function (n) { return 1 + Math.min(Math.max(n - 1, 0), 10) * 0.05; };
  var STG_ATK = [1, 1, 1.2, 1.5, 1.5, 1.5];
  function atk1(m) { var lv = lvOf(m.exp); return (10 + 2 * lv) * STG_ATK[stageOf(m)]; }
  function party(st) { return (st.party || []).map(function (id) { return monOf(st, id); }).filter(Boolean); }
  function monOf(st, id) { for (var i = 0; i < st.mons.length; i++) if (st.mons[i].id === id) return st.mons[i]; return null; }
  function atk(st) { return party(st).reduce(function (a, m) { return a + atk1(m); }, 0); }
  var isBoss = function (F) { return F % 10 === 0; };
  // 70階からの2周目は粗ドット版の「真・」ボス（特効の分野は同じ）
  var BOSS2 = BOSS.map(function (b, i) { return { k: "xb" + i, n: "真・" + b.n, s: b.s, f: b.f, a: b.a }; });
  var BOSSES = BOSS.concat(BOSS2);
  var bossOf = function (F) { var n = F / 10 - 1; return (Math.floor(n / 6) % 2 ? BOSS2 : BOSS)[n % 6]; };
  var bossByK = function (k) { for (var i = 0; i < BOSSES.length; i++) if (BOSSES[i].k === k) return BOSSES[i]; return null; };
  var nEn = function (F) { return isBoss(F) ? 1 : F < 10 ? 1 : F < 20 ? 2 : F < 30 ? 3 : F < 50 ? 4 : 5; };
  // パーティで戦うぶん、11階から1.7倍・31階から2.3倍（シミュレーション表 パーティ制 2026-12-18）
  var floorHp = function (F) { return 50 * Math.pow(1.06, F) * (isBoss(F) ? 5 : 1) * (F <= 10 ? 1 : F <= 30 ? 1.7 : 2.3); };
  // 卵がもらえるボスの階：10・30、そのあと50・70・90…
  var eggFloor = function (F) { return F === 10 || F === 30 || (F >= 50 && (F - 50) % 20 === 0); };
  // 次にもらえる卵の階（まだもらっていないもの）
  function nextEgg(st) { var f = 10, g = st.eggF || {}; while (!eggFloor(f) || g[f]) f += 10; return f; }
  var enemyLv = function (F) { return Math.ceil(F * 0.45) + (isBoss(F) ? 3 : 0); };
  var SZN = 200;   // 素材屋さんの敵の数（game/sozai.json）
  // モケモさん（Mokemo Factory）の48pxの敵110体。二次配布NGなので1枚の画像 game/mk.webp（11列×10行）にまとめて置き、ページで切り分ける
  var MKN = 110;
  // 31階からの「新しい敵」の出る順番：素材屋さん2体ごとにモケモさん1体
  var NEWS = (function () { var a = [], m = 0; for (var i = 0; i < SZN; i++) { a.push("s" + i); if (i % 2 === 1 && m < MKN) a.push("m" + m++); } while (m < MKN) a.push("m" + m++); return a; })();
  var newUnlocked = function (F) { return F <= 30 ? 0 : Math.min(NEWS.length, (F - 30) * 6); };
  // その階に出る敵（階ごとにいつも同じ）。31階からは素材屋さんの敵がまざり、上の階ほど新しい敵が出る
  function enemiesOf(F) {
    if (isBoss(F)) return [bossOf(F).k];
    var r = rnd(F * 7 + 3), n = nEn(F), out = [];
    var unlocked = newUnlocked(F);
    var guard = 0;
    while (out.length < n && guard++ < 200) {
      var k;
      if (unlocked && r() < 0.75) {
        // 新しく出てきた敵を多めに（いちばん新しい20体から半分）
        var lo = r() < 0.5 ? Math.max(0, unlocked - 20) : 0;
        k = NEWS[lo + Math.floor(r() * (unlocked - lo))];
      } else { var pool = F < 16 ? ENS : ENS.concat(ENS2); k = pool[Math.floor(r() * pool.length)]; }
      if (out.indexOf(k) < 0) out.push(k);
    }
    return out;
  }
  function skyOf(F) { return F < 50 ? "day" : F < 100 ? "eve" : F < 200 ? "night" : "space"; }   // 昼→50階で夕方→100階で夜空→200階で宇宙（りょうさん 2026-12-19）

  /* ---------- 状態 ---------- */
  var S = null;
  // タイプの卵を割る → 系統をランダムで決める
  function hatchLine(type) {
    var c = Object.keys(LINES).filter(function (k) { return LINES[k].t === type; });
    return c[Math.floor(Math.random() * c.length)] || "wpe";
  }
  function newMon(st, type, name) {
    var kind = hatchLine(type), id = (st.nid = (st.nid || 0) + 1);
    var m = { id: id, type: type, kind: kind, name: name || "わたしの子", exp: 0, bp: 0, cp: 0, br: 0, born: Date.now() };
    st.mons.push(m);
    if (st.party.length < 3) st.party.push(id);
    logEv(st, { k: "eg", id: id, kd: kind, ty: type, nm: m.name });
    return m;
  }
  function fresh(type, name) {
    var st = { v: 2, mons: [], party: [], eggs: 0, nid: 0, fl: 1, hp: null, combo: 0,
      seen: {}, z: {}, dec: {}, fs: {}, d: {}, born: Date.now(), at: Date.now() };
    newMon(st, type, name);
    return st;
  }
  // 1体だけの古い形（v1）を新しい形にする
  function upgrade(st) {
    if (st && !st.mons) {
      st.mons = [{ id: 1, type: st.type || (LINES[st.kind] || LINES.wpe).t, kind: LINES[st.kind] ? st.kind : "wpe", name: st.name, exp: st.exp || 0, bp: st.bp || 0, cp: st.cp || 0, br: st.br || 0, born: st.born }];
      st.party = [1]; st.nid = 1; st.eggs = 0; st.v = 2;
      ["type", "kind", "name", "exp", "bp", "cp", "br"].forEach(function (k) { delete st[k]; });
    }
    // コイン（2026-12-19）：前にたおしたボス・たっせいしたクエストの分も最初に入れる
    if (st && st.ch) Object.keys(st.ch).forEach(function (k) { if (charmById(k)) return; var c = CHARMS.filter(function (x) { return x.f.indexOf(k) >= 0; })[0]; if (c && !st.ch[c.id]) st.ch[c.id] = st.ch[k]; delete st.ch[k]; });   // 12/21 朝の版は科目名で持っていた
    if (st && st.tq == null) { st.tq = 0; st.td = 0; Object.keys(st.d || {}).forEach(function (k) { var q = +(st.d[k].q) || 0; st.tq += q; if (q) st.td++; }); }   // 累計の問題数・学習日（2026-12-21）
    if (st && st.ce == null) { st.ce = 0; Object.keys(st.dec || {}).forEach(function (k) { st.ce += (k.charAt(0) === "x" ? 300 : 200) * st.dec[k]; }); st.ce += (st.qc || 0) * 20; }
    return st;
  }
  function day(st, t) {
    var k = ymd(t), d = st.d[k];
    if (!d) {
      var ld = party(st)[0], lv = ld ? lvOf(ld.exp) : 1;
      d = st.d[k] = { q: 0, c: 0, x: 0, f0: st.fl, f1: st.fl, lv0: lv, lv1: lv, b: [], evo: [], tx: 0, qs: 0, nw: [], egg: 0 };
      // 古い日記は60日でけす
      var ks = Object.keys(st.d).sort(); while (ks.length > 60) delete st.d[ks.shift()];
    }
    return d;
  }
  // できごとログ（塔を開いたときに「何をたおした・孵化した」を画像つきで見せる。新しい順に最大150件、りょうさん 2026-12-19）
  var LOGN = 150;
  function logEv(st, o) { o.t = Date.now(); var a = st.log = Array.isArray(st.log) ? st.log : []; a.push(o); if (a.length > LOGN) a.splice(0, a.length - LOGN); }
  function ensureFloor(st) {
    if (!st.hp || st.hp.length !== nEn(st.fl)) {
      var n = nEn(st.fl), each = floorHp(st.fl) / n; st.hp = [];
      // ボス予告中にためた特効（1問5%・最大50%）で、ボスのHPを先に削っておく
      var cg = st.chg && st.chg.f === st.fl ? Math.min(10, st.chg.n || 0) : 0; if (isBoss(st.fl)) { each *= 1 - cg * 0.05; st.chg = null; }
      for (var i = 0; i < n; i++) st.hp.push(Math.round(each));
    }
  }
  // ダメージを入れる。倒したら次の階へ（あまりは次の階へ持ちこす）
  function hit(st, dmg, d) {
    ensureFloor(st);
    d.dm = Math.round(((d.dm || 0) + dmg) * 10) / 10;   // その日に入れたダメージ（「ボスまであと約○問」の見つもり用）
    var guard = 0;
    while (dmg > 0 && guard++ < 50) {
      var i = st.hp.findIndex(function (h) { return h > 0; });
      if (i < 0) break;
      var take = Math.min(st.hp[i], dmg); st.hp[i] -= take; dmg -= take;
      st.hp[i] = Math.round(st.hp[i] * 10) / 10;
      if (st.hp[i] <= 0) {
        var ens = enemiesOf(st.fl), k = ens[i];
        if (k) { if (!st.z[k]) { d.nw.push(k); (d._nw = d._nw || []).push(k); } st.z[k] = (st.z[k] || 0) + 1; }
      }
      if (st.hp.every(function (h) { return h <= 0; })) {
        var nwk = d._nw || []; delete d._nw;
        if (isBoss(st.fl)) {
          var b = bossOf(st.fl), first = !st.dec[b.k], ev = { k: "bs", f: st.fl, e: b.k }; st.dec[b.k] = (st.dec[b.k] || 0) + 1; d.b.push(b.k);
          if (first) ev.n = 1;
          if (window.KQNest) { var rw = KQNest.grantBossReward(st.fl); if (rw && rw.ok) { d.coin = (d.coin || 0) + rw.amount; ev.c = rw.amount; } }   // 巣のコイン（game/nest.js、同じ階は1回だけ）
          if (eggFloor(st.fl) && !(st.eggF || {})[st.fl]) { (st.eggF = st.eggF || {})[st.fl] = 1; st.eggs = (st.eggs || 0) + 1; d.egg = (d.egg || 0) + 1; ev.g = 1; }
          logEv(st, ev);
        } else {
          logEv(st, { k: "fl", f: st.fl, e: enemiesOf(st.fl).slice(), n: nwk });
          if (isRest(st.fl) && !(st.rd || {})[st.fl] && (st.rp = st.rp || []).indexOf(st.fl) < 0) {
            st.rp.push(st.fl);
            // 4つ目がたまったら、いちばん古いのはコインにして受けとっておく（選ばなくても損しない）
            while (st.rp.length > REST_MAX && window.KQNest) restPick(st, st.rp[0], "c");
          }
        }
        st.fl++; st.hp = null; ensureFloor(st); if (st.fl > (st.top || 0)) st.top = st.fl;
        if (d.f1 < st.fl) d.f1 = st.fl;
        if (dmg > 0) { dmg = Math.min(dmg, floorHp(st.fl) - 1); }   // 1問で何階もとばないように
      }
    }
  }
  // EXP はパーティ全員に満額。いちばん高い Lv より3以上ひくい子は2倍（追いつきボーナス・案C）
  function addExp(st, x, d) {
    var ms = party(st); if (!ms.length) return;
    var top = Math.max.apply(null, ms.map(function (m) { return lvOf(m.exp); }));
    // パーティにいない子（おやすみ中）にも2割
    var bench = st.mons.filter(function (m) { return st.party.indexOf(m.id) < 0; });
    ms.concat(bench).forEach(function (m) {
      var rest = st.party.indexOf(m.id) < 0, lv0 = lvOf(m.exp), s0 = stageOf(m), add = rest ? Math.round(x * 0.2) : x * (lv0 <= top - 3 ? 2 : 1);
      m.exp += add;
      var lv = lvOf(m.exp);
      if (lv0 < 30 && lv >= 30 && !m.br) m.br = branchNow(m);
      var s1 = stageOf(m);
      if (s1 !== s0) { if (!Array.isArray(d.evo)) d.evo = []; d.evo.push([m.id, s1]); logEv(st, { k: s0 === 0 ? "ht" : "ev", id: m.id, kd: m.kind, ty: m.type, nm: m.name, s: s1 }); }
    });
    d.x += x; d.lv1 = lvOf(ms[0].exp);
  }
  function addPts(st, k, pts) {
    party(st).forEach(function (m) { if (k === "b") m.bp += pts; else if (k === "c") m.cp += pts; else { m.bp += pts / 2; m.cp += pts / 2; } });
  }
  function kindOf(app, field) {
    if (field) return BASIC.indexOf(field) >= 0 ? "b" : "c";
    return APP_KIND[app] || "x";
  }

  /* ---------- 正答率（過去問だけ） ---------- */
  var RATES = null;
  function loadRates() {
    if (RATES) return;
    RATES = {};
    fetch(ROOT + "kakomon/rates.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.r) RATES = d.r; }).catch(function () {});
  }
  if (/\/kakomon\//.test(location.pathname)) loadRates();

  /* ---------- 答えたとき ---------- */
  function answer(o) {
    if (!S) return;
    var st = S, now = Date.now(), d = day(st, now);
    var app = o.app || "", qk = app + ":" + o.id, field = o.field || APP_FIELD[app] || "";
    var rate = app === "kakomon" && RATES ? (RATES[o.id] != null ? +RATES[o.id] : null) : (o.rate != null ? o.rate : null);
    if (!d.q) st.td = (st.td || 0) + 1;
    d.q++; st.tq = (st.tq || 0) + 1;
    questStep(st, d, o, field);
    if (field) { var fsv = st.fs[field] || (st.fs[field] = [0, 0]); fsv[0]++; if (o.ok) fsv[1]++; }
    var last = st.seen[qk];
    st.seen[qk] = now;
    if (!o.ok) {
      st.combo = 0;
      addExp(st, Math.max(3, Math.round(baseExp(rate) / 2)), d);   // まちがえてもその問題の基本EXPの半分（平均で約8、島田さん 2026-12-21）。コンボはつかない
      hit(st, atk(st) * 0.2, d);           // 小ダメージ
      save(); return;
    }
    d.c++; st.combo = (st.combo || 0) + 1;
    var b = baseExp(rate), m = comboMul(st.combo), mul = 1;
    // 見直し（📌ブックマーク）の問題を解き直して正解 → 修行クエスト（1日20問まで）1.5倍＋間があくほどボーナス
    try {
      if (window.KQStats && KQStats.bm && KQStats.bm.ids(app).map(String).indexOf(String(o.id)) >= 0 && d.qs < 20) {
        var days = last ? Math.min(14, Math.floor((now - last) / 864e5)) : 0;
        mul = 1.5 + days * 0.05; d.qs++;
      }
    } catch (e) {}
    var x = Math.round(b * m * mul);   // 初めてでも2回目以降でも同じ
    var k = kindOf(app, o.field || APP_FIELD[app]);
    var pts = b;
    addPts(st, k, pts);
    addExp(st, x, d);
    var dmg = atk(st) * (b / 20) * m * mul;
    if (isBoss(st.fl)) { var bs = bossOf(st.fl); if (bs.f.indexOf(field) >= 0 || bs.a.indexOf(app) >= 0) dmg *= 2; }
    else {
      // ボス予告（3階前から）：その科目を正解すると「特効」がたまる
      var nb = nextBoss(st.fl), nbs = bossOf(nb);
      if (nb - st.fl <= 3 && (nbs.f.indexOf(field) >= 0 || nbs.a.indexOf(app) >= 0)) {
        if (!st.chg || st.chg.f !== nb) st.chg = { f: nb, n: 0 };
        if (st.chg.n < 10) { st.chg.n++; d.chg = (d.chg || 0) + 1; }
      }
    }
    hit(st, dmg, d);
    timeExp(st);
    save();
  }
  // 苦手リストを卒業したら大きなボーナス
  function grad() { if (!S) return; var d = day(S); S.gr = (S.gr || 0) + 1; addExp(S, 50, d); save(); }

  /* ---------- 日替わりクエスト（2026-12-19 りょうさん Phase1）----------
     苦手 / ランダム / 得意 から1つえらんで10問。未達成でも何もなし。模試を解いた日は模試がクエスト。
     記録はその日の d に（qk=種類, qf=分野, qn=解いた数, qd=達成） */
  var QN = 10, QX = 40, QSIZES = [3, 5, 10];   // 今日の小さな目標：3・5・10問から自分で選ぶ（2026-12-21 改善案）
  var qN = function (d) { return QSIZES.indexOf(+d.qN) >= 0 ? +d.qN : QN; };
  var qX = function (n) { return Math.round(QX * n / QN); };   // EXP は問題数に合わせる（3問=12・5問=20・10問=40）
  // きのうの目標がとちゅうなら、今日に持ちこせる（1回だけ）
  function questCarry(st) {
    var y = st.d[ymd(Date.now() - 864e5)];
    return y && y.qk && y.qk !== "mock" && !y.qd && !y.qcar && (y.qn || 0) > 0 ? { k: y.qk, f: y.qf || "", n: y.qn, N: qN(y) } : null;
  }
  function fieldRates(st, min) {
    return Object.keys(st.fs || {}).filter(function (f) { return st.fs[f][0] >= min; }).map(function (f) { return [f, st.fs[f][1] / st.fs[f][0]]; }).sort(function (a, b) { return a[1] - b[1]; });
  }
  function questOpts(st) {
    var r = fieldRates(st, 5), o = [];
    var c = questCarry(st); if (c) o.push({ k: "cont", n: "続き", f: c.f, sub: "きのう あと" + (c.N - c.n) + "問" });
    o.push({ k: "weak", n: "苦手", f: r.length ? r[0][0] : "", sub: r.length ? r[0][0] : "苦手リストから" });
    o.push({ k: "rand", n: "ランダム", f: "", sub: "過去問から" });
    if (r.length >= 2 && r[r.length - 1][1] >= 0.6) o.push({ k: "good", n: "得意", f: r[r.length - 1][0], sub: r[r.length - 1][0] });
    return o;
  }
  function questHref(k, f, n) {
    return ROOT + "kakomon/?" + (f ? "field=" + encodeURIComponent(f) + "&n=" + (n || QN) : k === "weak" ? "start=weak" : "start=random");
  }
  function quest(st) { var d = st && st.d[ymd()]; if (!d || !d.qk) return null; var N = qN(d); return { k: d.qk, f: d.qf || "", n: Math.min(N, d.qn || 0), N: N, done: !!d.qd, x: qX(N), href: questHref(d.qk, d.qf, N) }; }
  function questPick(k, size) {
    if (!S) return null; var d = day(S); if (d.qk) return questHref(d.qk, d.qf, qN(d));
    if (k === "cont") { var c = questCarry(S); if (!c) return null; S.d[ymd(Date.now() - 864e5)].qcar = 1; d.qk = c.k; d.qf = c.f; d.qn = c.n; d.qN = c.N; save(); return questHref(c.k, c.f, c.N); }
    var o = questOpts(S).filter(function (x) { return x.k === k; })[0]; if (!o) return null;
    var n = +size; if (QSIZES.indexOf(n) < 0) n = QN;
    d.qk = k; d.qf = o.f; d.qn = 0; d.qN = n; save(); return questHref(k, o.f, n);
  }
  function questStep(st, d, o, field) {
    if (d.qd) return;
    if (o.mock) { if (!d.qk || d.qk !== "mock") { d.qk = "mock"; d.qf = ""; d.qn = 0; } }
    else if (!d.qk || d.qk === "mock") return;
    if (d.qk !== "mock" && d.qf && field !== d.qf) return;
    d.qn = (d.qn || 0) + 1;
    if (d.qn >= qN(d)) { d.qd = 1; st.qc = (st.qc || 0) + 1; addExp(st, qX(qN(d)), d); if (window.KQNest) { var rq = KQNest.grantQuestReward(ymd() + "-" + d.qk, qN(d)); if (rq && rq.ok) d.coin = (d.coin || 0) + rq.amount; } }
  }

  // 休憩所：c=コイン50 / m=お守り（科目ごと12種・いまは見た目と図鑑だけ）/ v=次のゾーンの景色（景色図鑑）
  function charmFor(st) {
    var have = st.ch || {}, w = weakFields(st).concat(fieldRates(st, 1).map(function (x) { return x[0]; }));
    for (var i = 0; i < w.length; i++) { var c = CHARMS.filter(function (x) { return x.f.indexOf(w[i]) >= 0 && !have[x.id]; })[0]; if (c) return c; }
    return CHARMS.filter(function (x) { return !have[x.id]; })[0] || null;
  }
  function restOpts(st, F) {
    var z = (zoneOf(F) + 1) % ZONES.length, o = [{ k: "c", n: "コイン", sub: "+" + REST_COIN + "（巣で使える）", img: charmImg("coin") }];
    var cf = charmFor(st); o.push(cf ? { k: "m", n: "お守り", sub: cf.n + "のお守り（図鑑に1つ）", f: cf.id, img: charmImg(cf.id) } : { k: "c2", n: "コイン", sub: "お守りはぜんぶそろった：+" + REST_COIN });
    o.push(!(st.vw || {})[z] ? { k: "v", n: "景色", sub: "次のゾーン「" + ZONES[z] + "」をのぞく（景色図鑑に1枚）", z: z, img: ROOT + "game/img/zone/z" + z + ".webp" } : { k: "c3", n: "コイン", sub: "景色はもう見た：+" + REST_COIN });
    return o;
  }
  function restPick(st, F, k) {
    st = st || S; if (!st) return false;
    var i = (st.rp || []).indexOf(F); if (i < 0) return false;
    var o = restOpts(st, F).filter(function (x) { return x.k === k; })[0]; if (!o) return false;
    if (o.k.charAt(0) === "c") { if (!window.KQNest) return false; KQNest.grantQuestReward("rest-" + F, REST_COIN); }
    if (o.k === "m") (st.ch = st.ch || {})[o.f] = F;
    if (o.k === "v") (st.vw = st.vw || {})[o.z] = F;
    st.rp.splice(i, 1); (st.rd = st.rd || {})[F] = o.k.charAt(0);
    logEv(st, { k: "rs", f: F, c: o.k.charAt(0) === "c" ? REST_COIN : 0, m: o.f || "", z: o.z != null ? o.z : null });
    if (st === S) save();
    return true;
  }

  /* ---------- 称号（とった記録で増える。1つえらんで名前のよこに）---------- */
  var BADGES = [
    { k: "q1", n: "はじめの一歩", h: "日替わりクエストを1回たっせい", ok: function (s) { return (s.qc || 0) >= 1; } },
    { k: "q7", n: "七日の旅人", h: "クエストを7回たっせい", ok: function (s) { return (s.qc || 0) >= 7; } },
    { k: "q30", n: "クエストの達人", h: "クエストを30回たっせい", ok: function (s) { return (s.qc || 0) >= 30; } },
    { k: "b1", n: "ボスをこえし者", h: "はじめてボスをたおす", ok: function (s) { return Object.keys(s.dec || {}).length >= 1; } },
    { k: "b6", n: "六つの試練", h: "6種類のボスをぜんぶたおす", ok: function (s) { return BOSS.every(function (b) { return (s.dec || {})[b.k]; }); } },
    { k: "z30", n: "モンスター博士", h: "敵図鑑を30種類うめる", ok: function (s) { return Object.keys(s.z || {}).length >= 30; } },
    { k: "z100", n: "図鑑マスター", h: "敵図鑑を100種類うめる", ok: function (s) { return Object.keys(s.z || {}).length >= 100; } },
    { k: "g1", n: "苦手に勝った", h: "苦手リストから1問卒業", ok: function (s) { return (s.gr || 0) >= 1; } },
    { k: "g30", n: "克服の名人", h: "苦手リストから30問卒業", ok: function (s) { return (s.gr || 0) >= 30; } },
    { k: "m3", n: "なかまと共に", h: "なかまが3体そろう", ok: function (s) { return (s.mons || []).length >= 3; } },
    { k: "f50", n: "雲の上の学徒", h: "50階に着く", ok: function (s) { return s.fl >= 50; } },
    { k: "f100", n: "星をつかむ者", h: "100階に着く", ok: function (s) { return s.fl >= 100; } }
  ];
  /* ---------- 巣の家具（2026-12-19 りょうさん）：コインで欲しい家具を直接買う。ガチャなし ----------
     コイン＝ボス200（真・300）、クエスト20。残り＝ためた合計(ce) − 持っている家具の値段の合計（端末をまたいでもずれない） */
  // 値段：壁紙・床は安め、家具は中、ベッド・棚は高め（りょうさんの仕様：ボス1体で小さな飾り1つ、3〜5体で大きな家具1つ）
  var SLOTS = [["wall", "壁紙", 120], ["floor", "床", 150], ["desk", "机", 350], ["chair", "いす", 300], ["bed", "ベッド", 600], ["lamp", "ランプ", 250], ["shelf", "棚", 450], ["win", "窓飾り", 200], ["fire", "暖炉", 400]];
  // [id, 名前, {m:季節の月, x:値段の倍率, f:解禁の階}]  ボスのコインは1体100で固定。上の階ほど1体に時間がかかるので、1日に入るコインは自然にへる→値段は固定でも意味が残る。
  // 上の階で解禁される高いテーマ（×1.5・×2）と、あとから足すテーマが、高層でのコインの使いみち
  var THEMES = [["base", "いつもの", {}], ["white", "白基調", {}], ["nordic", "北欧風", {}], ["cafe", "カフェ風", {}], ["wa", "和風", {}], ["sea", "海辺風", {}], ["forest", "森風", {}],
    ["lab", "実験室風", { x: 1.2, f: 30 }], ["lib", "図書館風", { x: 1.2, f: 30 }], ["hosp", "病院風", { x: 1.2, f: 50 }],
    ["snow", "雪国風", { x: 1.2, f: 60 }], ["star", "星空風", { x: 4 / 3, f: 100 }], ["xmas", "クリスマス", { m: 12 }]];
  function thOf(th) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i][0] === th) return THEMES[i][2]; return {}; }
  function price(slot, th) { if (th === "base") return 0; for (var i = 0; i < SLOTS.length; i++) if (SLOTS[i][0] === slot) return Math.round(SLOTS[i][2] * (thOf(th).x || 1) / 10) * 10; return 0; }
  function unlockF(th) { return thOf(th).f || 0; }
  function owns(st, slot, th) { return th === "base" || !!(st.own || {})[slot + ":" + th]; }
  function paid(st, k) { var v = (st.own || {})[k], a = k.split(":"); return typeof v === "number" && v > 1 && isFinite(v) ? v : price(a[0], a[1]); }   // 買った時の値段（あとで値段を変えても残りがずれない）
  function coins(st) { if (!st) return 0; var sp = 0; Object.keys(st.own || {}).forEach(function (k) { sp += paid(st, k); }); var c = Math.floor((+st.ce || 0) - sp); return c > 0 ? c : 0; }
  function onSale(th) { var o = thOf(th); return (!o.m || new Date().getMonth() + 1 === o.m) && (!o.f || (S && maxF(S) > o.f)); }   // 「100階をこえる」＝100階のボスをたおして101階に着いたら（いちばん上まで行った階で判定・選び直しても下がらない）
  function maxF(st) { return Math.max(+st.fl || 1, +st.top || 1); }
  function room(st) { var r = {}; SLOTS.forEach(function (x) { var v = (st.room || {})[x[0]]; r[x[0]] = v && owns(st, x[0], v) ? v : "base"; }); return r; }
  function buy(slot, th) {
    if (!S || owns(S, slot, th) || !onSale(th) || coins(S) < price(slot, th)) return false;
    (S.own = S.own || {})[slot + ":" + th] = price(slot, th); (S.room = S.room || {})[slot] = th; save(); return true;
  }
  // トロフィー（もらえる飾り）：ボスの階を突破するたび。部屋の棚には選んだ4つだけ（えらばなければ新しい4つ）
  function trophies(st) { var a = []; for (var f = 10; st && f < maxF(st); f += 10) a.push(f); return a; }
  function shownTro(st) { var all = trophies(st), seen = {}, pick = (st.tro || []).filter(function (f) { f = +f; if (!(f > 0) || f % 10 || f >= maxF(st) || seen[f]) return false; return (seen[f] = 1); }); return pick.length ? pick.slice(0, 4) : all.slice(-4); }
  function toggleTro(f) { if (!S || f % 10 || f >= maxF(S)) return; var a = shownTro(S).slice(), i = a.indexOf(f); if (i >= 0) a.splice(i, 1); else { if (a.length >= 4) a.shift(); a.push(f); } a.sort(function (p, q) { return p - q; }); S.tro = a; save(); }
  function place(slot, th) { if (!S || !owns(S, slot, th)) return false; (S.room = S.room || {})[slot] = th; save(); return true; }

  function badges(st) { return BADGES.map(function (b) { return { k: b.k, n: b.n, h: b.h, got: !!(st && b.ok(st)) }; }); }
  function badge(st) { if (!st || !st.ttl) return ""; var b = BADGES.filter(function (x) { return x.k === st.ttl; })[0]; return b && b.ok(st) ? b.n : ""; }
  function setBadge(k) { if (!S) return; S.ttl = k || ""; save(); }
  // 勉強時間 1分＝1EXP（1日300まで）
  function timeExp(st) {
    try {
      var t = window.KQStats && KQStats.times ? KQStats.times() : null; if (!t) return false;
      var d = day(st), min = Math.min(300, Math.floor((+t[ymd()] || 0) / 60)), add = min - (d.tx || 0);
      if (add > 0) { d.tx = min; addExp(st, add, d); return true; }
    } catch (e) {}
    return false;
  }

  /* ---------- 見せるための情報 ---------- */
  function img(k) {
    if (k.charAt(0) === "s") { var i = +k.slice(1); return ROOT + "game/m/" + pad3(i) + ".webp"; }
    if (k.charAt(0) === "m") return MK[k] || BLANK;
    return ROOT + "game/img/" + k + ".webp";
  }
  var pad3 = function (n) { return String(n).padStart(3, "0"); };
  var SZ = null, szP = null;
  var MK = {}, mkP = null, BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  // モケモさんの1枚画像を読んで、1体ずつ4倍（ドットのまま）に切り分ける
  function mokemo() {
    if (!mkP) mkP = new Promise(function (ok) {
      var im = new Image();
      im.onload = function () {
        try {
          var c = document.createElement("canvas"); c.width = c.height = 192; var x = c.getContext("2d"); x.imageSmoothingEnabled = false;
          for (var i = 0; i < MKN; i++) { x.clearRect(0, 0, 192, 192); x.drawImage(im, (i % 11) * 48, Math.floor(i / 11) * 48, 48, 48, 0, 0, 192, 192); MK["m" + i] = c.toDataURL(); }
        } catch (e) {}
        ok(MK);
      };
      im.onerror = function () { ok(MK); };
      im.src = ROOT + "game/mk.webp";
    });
    return mkP;
  }
  function sozai() {
    if (!szP) szP = Promise.all([fetch(ROOT + "game/sozai.json").then(function (r) { return r.ok ? r.json() : []; }).then(function (a) { SZ = a; return a; }).catch(function () { SZ = []; return SZ; }), mokemo()]).then(function (a) { return a[0]; });
    return szP;
  }
  function enName(k) {
    if (EN[k]) return EN[k][0];
    var bb = bossByK(k); if (bb) return bb.n;
    if (k.charAt(0) === "m") { var dx = window.KQEnemyDex && KQEnemyDex.lookup("mokemo-" + pad3(+k.slice(1) + 1)); return dx && dx.source === "mokemo" ? dx.name : "ドット魔物 No." + (+k.slice(1) + 1); }   // 名前は Muse の図鑑（game/enemy-dex-data.js）
    var s = SZ && SZ[+k.slice(1)]; return s ? s.n : "？？？";
  }
  // タマゴの間はタイプの卵の絵（系統は割れるまでひみつ）
  function charImg(m, stage) { var g = stage == null ? stageOf(m) : stage; return ROOT + "game/img/" + (g === 0 ? TYPES[m.type || LINES[m.kind].t].egg : m.kind + g) + ".webp"; }
  function info(m) {
    var lv = lvOf(m.exp), stg = stageOf(m), a = needExp(lv), b = needExp(lv + 1);
    var nextEvo = lv < 3 ? 3 : lv < 10 ? 10 : lv < 30 ? 30 : 0;
    return { lv: lv, stage: stg, stageName: STAGE[stg], pct: b > a ? (m.exp - a) / (b - a) : 0, toNext: b - m.exp, nextEvo: nextEvo,
      tb: stg > 0 && lv < 30 && !m.br && (m.bp || 0) + (m.cp || 0) > 0 ? Math.round(100 * (m.bp || 0) / ((m.bp || 0) + (m.cp || 0))) : null, tbType: branchNow(m),
      teaseStage: stg > 0 && nextEvo ? (nextEvo === 30 ? branchNow(m) : nextEvo === 10 ? 2 : 1) : null, toEvo: nextEvo ? needExp(nextEvo) - m.exp : 0,
      lineName: stg === 0 ? "？？？" : LINES[m.kind].n };
  }
  function floorInfo(st) {
    var F = st.fl;
    return { title: TITLES[Math.min(TITLES.length - 1, Math.floor((F - 1) / 50))], aura: AURA[Math.min(AURA.length - 1, Math.floor((F - 1) / 100))] };
  }
  // 苦手な分野（10問以上・正答率がひくい3つ）
  function weakFields(st) {
    var a = Object.keys(st.fs).filter(function (f) { return st.fs[f][0] >= 10; }).map(function (f) { return [f, st.fs[f][1] / st.fs[f][0]]; });
    a.sort(function (x, y) { return x[1] - y[1]; });
    return a.slice(0, 3).filter(function (x) { return x[1] < 0.75; }).map(function (x) { return x[0]; });
  }
  function nextBoss(F) { return Math.ceil(F / 10) * 10; }
  // ボス予告：3階前から（苦手な科目かどうかと、ためた特効も返す）
  function bossAlert(st) {
    var nb = nextBoss(st.fl);
    if (nb - st.fl > 3) return null;
    var b = bossOf(nb), w = weakFields(st), hitF = b.f.filter(function (f) { return w.indexOf(f) >= 0; });
    var chg = st.chg && st.chg.f === nb ? Math.min(10, st.chg.n) : 0;
    return { floor: nb, left: nb - st.fl, boss: b, weak: hitF.length > 0, chg: chg, qs: bossQs(st, chg) };
  }
  // 1問あたりのダメージ（直近7日。少ない間は今の攻撃力から）
  function dpq(st) {
    var q = 0, x = 0; Object.keys(st.d || {}).sort().slice(-7).forEach(function (k) { var v = st.d[k]; if (v.dm != null) { q += v.q || 0; x += v.dm; } });
    return q >= 10 && x > 0 ? x / q : Math.max(1, atk(st) * 0.8);
  }
  // 次のボスをたおすまで あと約何問（いまの階の残り＋間の階＋ボス。ためた特効の分はボスから引く）
  function bossQs(st, chg) {
    ensureFloor(st);
    var F = st.fl, nb = nextBoss(F), left = st.hp.reduce(function (a, h) { return a + Math.max(0, h); }, 0);
    for (var f = F + 1; f <= nb; f++) left += floorHp(f) * (f === nb ? 1 - (chg || 0) * 0.05 : 1);
    var per = dpq(st), all = Math.max(1, Math.ceil(left / per));
    // ボスの分だけ、ボスの科目なら2倍
    var bossPart = F === nb ? left : floorHp(nb) * (1 - (chg || 0) * 0.05);
    return { all: all, subj: Math.max(1, Math.ceil((left - bossPart / 2) / per)) };
  }
  // あと何問くらい：最近の「1問あたりEXP」から見つもる（データが少ない間は20）
  function perQ(st) {
    var q = 0, x = 0; Object.keys(st.d || {}).sort().slice(-7).forEach(function (k) { var v = st.d[k]; q += v.q || 0; x += Math.max(0, (v.x || 0) - (v.tx || 0)); });
    return q >= 10 ? Math.max(5, x / q) : 20;
  }
  function qsFor(st, exp) { return Math.max(1, Math.ceil(exp / perQ(st))); }
  // 一言日記（自動）
  function diary(dd) {
    if (dd.note) return dd.note;
    var p = [];
    if (dd.q) p.push("正解" + dd.c + "問");
    if (dd.f1 > dd.f0) p.push((dd.f1 - dd.f0) + "階のぼった（" + dd.f1 + "階へ）");
    var s = p.join("・") + (p.length ? "。" : "");
    (dd.b || []).forEach(function (k) { var b = bossByK(k); if (b) s += b.s + "のボス " + b.n + "を倒した！"; });
    var ev = Array.isArray(dd.evo) ? dd.evo : [];
    ev.forEach(function (e) { var m = S && monOf(S, e[0]); s += (m ? m.name : "") + (e[1] === 1 ? "が生まれた！" : "が" + STAGE[e[1]] + "に進化した！"); });
    if (!ev.length && dd.lv1 > dd.lv0) s += "Lv" + dd.lv1 + "になった。";
    if (dd.egg) s += "新しい卵をもらった！";
    if (dd.nw && dd.nw.length) s += "はじめて倒した敵が" + dd.nw.length + "体。";
    if (dd.tx) s += "勉強" + dd.tx + "分。";
    return s || "";
  }

  /* ---------- 開始・リセット ---------- */
  function start(type, name) {
    S = fresh(type, name);
    // 選び直す前の巣（家具・コイン・トロフィー・いちばん上の階）はそのまま引きつぐ（りょうさん：罰なし）
    try { var nb = JSON.parse(L.getItem(nKey()) || "null"); if (nb && typeof nb === "object") { if (nb.nest && typeof nb.nest === "object") S.nest = nb.nest; S.top = Math.max(1, +nb.top || 1); S.tq = +nb.tq || 0; S.td = +nb.td || 0; } } catch (e) {}
    ensureFloor(S); day(S); timeExp(S); save();
  }
  var nKey = function () { return "kq-game-nest-v1" + sfx(); };
  // もらった卵を割る（タイプをえらぶ）
  function hatch(type, name) { if (!S || !(S.eggs > 0)) return null; S.eggs--; var m = newMon(S, type, name); save(); return m; }
  // パーティの入れかえ（1〜3体）
  function setParty(ids) { if (!S) return; ids = ids.filter(function (id) { return monOf(S, id); }).slice(0, 3); if (!ids.length) return; S.party = ids; save(); }
  /* ---------- 思い出アルバム（選び直した子は消さずにここへ。図鑑の「なかま」で見られる） ---------- */
  var aKey = function () { return "kq-game-album-v1" + sfx(); };
  // つれもどした子（m.from）はアルバムに出さない（ほかの端末とまぜた時に戻ってきても）
  function album() {
    var a = []; try { a = JSON.parse(L.getItem(aKey()) || "[]"); } catch (e) {} if (!Array.isArray(a)) a = [];
    var back = {}; if (S) S.mons.forEach(function (m) { if (m.from) back[m.from] = 1; });
    return a.filter(function (x) { return x && !back[x.id]; });
  }
  function saveAlbum(a) { try { L.setItem(aKey(), JSON.stringify(a.slice(-400))); } catch (e) {} }
  function memo(a, m, now) {
    if (m.from) a = a.filter(function (x) { return x.id !== m.from; });   // つれもどした子は前の思い出を新しくする
    a.push({ id: m.from || (m.born || now) + "-" + m.kind, kind: m.kind, type: m.type, name: m.name, exp: m.exp, br: m.br || 0, fl: S.fl, days: Math.max(1, Math.round((now - (m.born || S.born || now)) / 864e5)), left: now });
    return a;
  }
  function rawAlbum() { var a = []; try { a = JSON.parse(L.getItem(aKey()) || "[]"); } catch (e) {} return Array.isArray(a) ? a : []; }
  function reset() {
    if (S) {
      var a = rawAlbum(), now = Date.now();
      S.mons.forEach(function (m) {
        if (stageOf(m) === 0) return;   // タマゴのままの子は思い出に入れない
        a = memo(a, m, now);
      });
      saveAlbum(a);
    }
    if (S) try { L.setItem(nKey(), JSON.stringify({ nest: S.nest || null, top: maxF(S), tq: S.tq || 0, td: S.td || 0 })); } catch (e) {}
    try { L.removeItem(key()); } catch (e) {} S = null; fire();
  }
  // 村へ送る（2026-12-18 りょうさん）：パーティに入っていない子を思い出アルバムへ。消さない・卵でつれもどせる。
  // ほかの端末とまぜた時に戻ってこないよう、S.gone に「born:kind」を残す（xsync の mergeGame が見る）
  function sendOff(id) {
    if (!S) return null; var m = monOf(S, id);
    if (!m || S.party.indexOf(id) >= 0 || stageOf(m) === 0) return null;
    var now = Date.now();
    saveAlbum(memo(rawAlbum(), m, now));
    S.gone = S.gone || {}; S.gone[(m.born || 0) + ":" + m.kind] = now;
    S.mons = S.mons.filter(function (x) { return x.id !== id; });
    save(); return m;
  }
  // もらった卵の代わりに、アルバムの子をつれもどす（そのときの Lv のまま）
  function bringBack(aid) {
    if (!S || !(S.eggs > 0)) return null;
    var a = album(), i = a.findIndex(function (x) { return x.id === aid; }); if (i < 0) return null;
    var x = a[i], id = (S.nid = (S.nid || 0) + 1);
    var m = { id: id, from: x.id, type: x.type, kind: LINES[x.kind] ? x.kind : hatchLine(x.type), name: x.name, exp: x.exp, bp: 0, cp: 0, br: x.br, born: Date.now() - x.days * 864e5 };
    S.mons.push(m); if (S.party.length < 3) S.party.push(id); S.eggs--;
    save(); return m;
  }
  function setName(n, id) { if (!S) return; var m = id ? monOf(S, id) : party(S)[0]; if (!m) return; m.name = String(n || "").slice(0, 12) || "わたしの子"; save(); }
  function setNote(k, t) { if (!S || !S.d[k]) return; S.d[k].note = String(t || "").slice(0, 80); save(); }

  // 読みこみ（ログイン状態が決まってから。xsync がクラウドから入れた時も読みなおす）
  function reload() { S = upgrade(load()); if (S) { ensureFloor(S); if (timeExp(S)) save(); } fire(); }
  reload();
  window.addEventListener("storage", function (e) { if (e.key === key() || e.key === aKey()) reload(); });
  window.addEventListener("kq-xsync", reload);
  window.addEventListener("pageshow", function (e) { if (e.persisted) reload(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && S) { if (timeExp(S)) save(); } });

  // 画像をあらかじめ取っておく（オフラインで見られるように。サービスワーカーが保存する）
  function prefetch() {
    if (!S || navigator.onLine === false) return;
    var list = [];
    Object.keys(LINES).forEach(function (k) { for (var i = 0; i < 6; i++) list.push(ROOT + "game/img/" + k + i + ".webp"); });
    BOSSES.forEach(function (b) { list.push(img(b.k)); });
    ENS.concat(ENS2).forEach(function (k) { list.push(img(k)); });
    for (var f = Math.max(1, S.fl - 3); f <= S.fl + 20; f++) enemiesOf(f).forEach(function (k) { if (k.charAt(0) !== "m") list.push(img(k)); });
    list.push(ROOT + "game/sozai.json", ROOT + "game/mk.webp", ROOT + "game/");
    var done = {}; list = list.filter(function (u) { return done[u] ? false : (done[u] = 1); });
    var i = 0;
    (function next() { if (i >= list.length) return; var u = list[i++]; fetch(u).catch(function () {}).then(function () { setTimeout(next, 30); }); })();
  }
  setTimeout(prefetch, 4000);

  window.KQGame = {
    ROOT: ROOT, KINDS: KINDS, TYPES: TYPES, LINES: LINES, STAGE: STAGE, EN: EN, ENS: ENS, ENS2: ENS2, BOSS: BOSS, BOSSES: BOSSES, bossByK: bossByK, TITLES: TITLES,
    get state() { return S; }, album: album, baks: baks, toCode: toCode, fromCode: fromCode, fromBak: fromBak, bringBack: bringBack, sendOff: sendOff, answer: answer, grad: grad, start: start, hatch: hatch, setParty: setParty, reset: reset, setName: setName, setNote: setNote,
    party: party, monOf: monOf, atk1: atk1, floorInfo: floorInfo, eggFloor: eggFloor,
    lvOf: lvOf, needExp: needExp, stageOf: stageOf, info: info, atk: atk, enemiesOf: enemiesOf, NEWS: NEWS, newUnlocked: newUnlocked, enemyLv: enemyLv, isBoss: isBoss, bossOf: bossOf,
    floorHp: floorHp, nEn: nEn, nextEgg: nextEgg, eggFloor: eggFloor, skyOf: skyOf, img: img, charImg: charImg, enName: enName, sozai: sozai, diary: diary, ymd: ymd,
    bossAlert: bossAlert, bossQs: bossQs, nextBoss: nextBoss, qsFor: qsFor, quest: quest, questOpts: questOpts, SLOTS: SLOTS, THEMES: THEMES, price: price, maxF: maxF, unlockF: unlockF, trophies: trophies, shownTro: shownTro, toggleTro: toggleTro, owns: owns, coins: coins, onSale: onSale, room: room, buy: buy, place: place, questPick: questPick, QSIZES: QSIZES, ZONES: ZONES, zoneOf: zoneOf, lapOf: lapOf, CHARMS: CHARMS, charmById: charmById, charmImg: charmImg, isRest: isRest, restOpts: restOpts, restPick: function (F, k) { return restPick(S, F, k); }, badges: badges, badge: badge, setBadge: setBadge, weakFields: weakFields, esc: esc, reload: reload
  };
  fire();

  // ホーム（index.html）なら、カードと設定を出す
  if (document.getElementById("v-home")) {
    var s = document.createElement("script"); s.src = ROOT + "shared/game-home.js?v=6"; document.head.appendChild(s);
  }
  // 巣（game/nest.js・Muse作）：ゲームをオンにした人のページだけで読む。報酬と2台のマージ（xsync）に使う
  function nestReady() {
    if (!window.KQNest || !S) return;
    // 前にたおしたボスの分（コインとトロフィー）を1回だけ入れる。同じ階は二重にならない
    for (var f = 10; f < (+S.fl || 1); f += 10) KQNest.grantBossReward(f);
  }
  if (window.KQNest) nestReady();
  else if (!document.querySelector('script[src*="nest.js"]')) { var ns = document.createElement("script"); ns.src = ROOT + "game/nest.js?v=21"; ns.onload = nestReady; document.head.appendChild(ns); }
  else window.addEventListener("load", nestReady);
})();
