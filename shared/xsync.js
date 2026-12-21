/* 追加ドリルの記録をクラウドにも保存して、スマホとiPadなど端末どうしでそろえる（2026-12-11）
 *  もとは追加ドリル（基礎医・治療・放射化学・計測・山内・篠原・杉浦・医用工学・基礎医カード）の記録は
 *  この端末の localStorage だけにあり、別の端末では最初からになっていた。
 *  しくみ：
 *   ・ドリルのページが localStorage に書くのを見はって、問題ごとに「いつ変わったか」を記録する（kq-xs-<ドリル>@nick）
 *   ・クラウドの1行（app = "xdrills"）に全ドリル分をまとめて置く。読むたびに問題ごとに新しい方を残してまぜる
 *     → スマホで解いた分とiPadで解いた分がどちらも残る。「記録を消す」も新しい方として伝わる
 *   ・ドリルを開いたとき：クラウドから読んで、新しい記録があればページを1回だけ読みなおす
 *   ・解いたら数秒後にクラウドへ送る。ホームを開いたときもまとめてそろえる
 *  ログインしていないとき・お試し版では何もしない。
 *  ※ Supabase に cloud-drills.sql を1回実行しておく必要がある（app に xdrills を許可）
 */
(function(){
  if (!window.KQ || KQ.demo) return;
  const APP = "xdrills";
  // ドリルごとの記録のキー（{s} がニックネームの印 @nick に入れかわる）。map は問題ごとにまぜる、そうでないものは丸ごと新しい方
  const RES = { kisod: "kd", chiryod: "cd", houka: "hk", keisoku: "kei", yamauchi: "yam", shinohara: "shi", sugiura: "sug", shoken: "shk", mri: "mri", "ikou-bunya": "ib", yosou79: "y79" };
  const DEF = {};
  for (const [id, p] of Object.entries(RES)) DEF[id] = { res: [p + "-res{s}", 1], weak: [p + "-res{s}-weak", 1], st: [p + "-st{s}", 0] };
  // 育成＋塔ゲーム（shared/game.js）。3つ目は「まぜ方」：丸ごと新しい方にすると、もう1台の進みが巻きもどるので中身をまぜる
  DEF.game = { st: ["kq-game-v1{s}", 0, "game"], al: ["kq-game-album-v1{s}", 0, "album"] };
  DEF.kisoi = { state: ["kc_state{s}", 1], log: ["kc_log{s}", 0], typing: ["kc_typing{s}", 0], n: ["kc_newPerDay2{s}", 0] };

  const L = window.localStorage, SP = Storage.prototype, g = SP.getItem, put = SP.setItem, rm = SP.removeItem;
  const sfx = () => { const s = KQ.session(); return s && KQ.ready() ? "@" + s.nick.toLowerCase() : ""; };
  const rd = k => { try { return JSON.parse(g.call(L, k) || "null"); } catch { return null; } };
  const wr = (k, v) => { try { v == null ? rm.call(L, k) : put.call(L, k, JSON.stringify(v)); } catch {} };
  const isObj = v => v && typeof v === "object" && !Array.isArray(v);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const tKey = (id, s) => "kq-xs-" + id + s;
  const dKey = s => "kq-xs-dirty" + s;

  // いまのニックネームでの「ローカルのキー → ドリル」の表
  let mapS = null, byFull = {};
  function table(){
    const s = sfx(); if (s === mapS) return byFull;
    mapS = s; byFull = {};
    if (s) for (const [id, ks] of Object.entries(DEF)) for (const [b, [k, m]] of Object.entries(ks)) byFull[k.replace("{s}", s)] = { id, b, map: !!m };
    return byFull;
  }
  const full = (id, b, s) => DEF[id][b][0].replace("{s}", s);

  // 変わった時刻の表。前からある記録（時刻なし）は 1（いちばん古い）として扱う
  function stamps(id, s){
    let t = rd(tKey(id, s)); if (!isObj(t)) t = {};
    let ch = false;
    for (const [b, [, m]] of Object.entries(DEF[id])) {
      if (t[b] !== undefined) continue;
      const v = rd(full(id, b, s));
      if (m) { const o = {}; if (isObj(v)) for (const k of Object.keys(v)) o[k] = 1; t[b] = o; } else t[b] = v == null ? 0 : 1;
      ch = true;
    }
    if (ch) wr(tKey(id, s), t);
    return t;
  }
  function note(info, oldRaw, newRaw){
    const s = mapS, now = Date.now(), t = stamps(info.id, s);
    let a = null, b = null; try { a = JSON.parse(oldRaw || "null"); } catch {} try { b = JSON.parse(newRaw || "null"); } catch {}
    if (info.map) {
      const tm = isObj(t[info.b]) ? t[info.b] : (t[info.b] = {});
      // 苦手リストを はじめて作ったとき（今の「まちがい」から自動で入れたもの）は古い扱いにして、ほかの端末の苦手リストを上書きしない
      const seed = a == null && info.b === "weak";
      const A = isObj(a) ? a : {}, B = isObj(b) ? b : {};
      for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (!same(A[k], B[k])) tm[k] = seed ? Math.max(tm[k] || 0, 1) : now;
    } else if (!same(a, b)) t[info.b] = now;
    wr(tKey(info.id, s), t);
    const d = rd(dKey(s)) || {}; d[info.id] = 1; wr(dKey(s), d);
    later();
  }
  // ドリルのページが書くのを見はる
  SP.setItem = function(k, v){
    const info = this === L && table()[k];
    if (!info) return put.call(this, k, v);
    const old = g.call(L, k), r = put.call(this, k, v);
    if (old !== String(v)) note(info, old, String(v));
    return r;
  };
  SP.removeItem = function(k){
    const info = this === L && table()[k];
    if (!info) return rm.call(this, k);
    const old = g.call(L, k), r = rm.call(this, k);
    if (old != null) note(info, old, null);
    return r;
  };

  /* ---------- ゲームの記録をまぜる（2台で遊んでも巻きもどらない） ----------
     ・卵を選び直した（born がちがう）ときは、新しく始めた方
     ・同じゲームなら、のぼった階が上の方を土台に、なかまは同じ子（生まれた時刻＋系統）ごとに EXP の多い方、
       図鑑・たおした数・日記は多い方をとる */
  const num = v => +v || 0;
  function mergeGame(a, b){
    if (!isObj(a)) return b; if (!isObj(b)) return a;
    if (num(a.born) !== num(b.born)) {   // 卵を選び直した方を土台に。巣の家具・コイン・トロフィーは選び直しても引きつぐので、こちらも合わせる
      const [N, Od] = num(a.born) > num(b.born) ? [a, b] : [b, a], r = JSON.parse(JSON.stringify(N));
      const A = isObj(r.own) ? r.own : (r.own = {});
      for (const [n, v] of Object.entries(isObj(Od.own) ? Od.own : {})) if (!(n in A) || num(v) > num(A[n])) A[n] = v;
      ["ce", "top", "tq", "td"].forEach(k => { if (num(Od[k]) > num(r[k])) r[k] = Od[k]; });
      mergeNestInto(r, N, Od);
      return r;
    }
    const sum = x => (x.mons || []).reduce((p, m) => p + num(m.exp), 0);
    const [B, O] = num(a.fl) > num(b.fl) || (num(a.fl) === num(b.fl) && sum(a) >= sum(b)) ? [a, b] : [b, a];
    const r = JSON.parse(JSON.stringify(B)), who = m => (m.born || 0) + ":" + m.kind;
    const mine = {}; (r.mons || []).forEach(m => { mine[who(m)] = m; });
    (O.mons || []).forEach(m => {
      const x = mine[who(m)];
      if (x) { if (num(m.exp) > num(x.exp)) { x.exp = m.exp; x.br = m.br || x.br; } x.bp = Math.max(num(x.bp), num(m.bp)); x.cp = Math.max(num(x.cp), num(m.cp)); }
      else { const c = JSON.parse(JSON.stringify(m)); c.id = r.nid = num(r.nid) + 1; (r.mons = r.mons || []).push(c); mine[who(c)] = c; }
    });
    const mx = (k) => { const A = isObj(r[k]) ? r[k] : (r[k] = {}), Bk = isObj(O[k]) ? O[k] : {}; for (const [n, v] of Object.entries(Bk)) if (typeof v === "number" ? v > num(A[n]) : !(n in A)) A[n] = v; };
    ["z", "dec", "seen", "eggF", "own", "rd", "ch", "vw"].forEach(mx);
    { const rd = isObj(r.rd) ? r.rd : {}, rp = new Set([].concat(Array.isArray(r.rp) ? r.rp : [], Array.isArray(O.rp) ? O.rp : [])); r.rp = [...rp].filter(f => !(f in rd)).sort((x, y) => x - y).slice(-3); }   // 休憩所：選んだ階はどちらの端末でも選び済み
    ["qc", "gr", "ce", "top", "tq", "td"].forEach(k => { if (num(O[k]) > num(r[k])) r[k] = O[k]; });   // クエスト達成数・苦手卒業数
    const fs = isObj(r.fs) ? r.fs : (r.fs = {});
    for (const [f, v] of Object.entries(isObj(O.fs) ? O.fs : {})) if (Array.isArray(v) && (!Array.isArray(fs[f]) || v[0] > fs[f][0])) fs[f] = v;
    const d = isObj(r.d) ? r.d : (r.d = {});
    for (const [k, v] of Object.entries(isObj(O.d) ? O.d : {})) if (isObj(v) && (!isObj(d[k]) || num(v.q) > num(d[k].q) || (v.note && !d[k].note))) d[k] = Object.assign({}, d[k], v, d[k] && d[k].note && !v.note ? { note: d[k].note } : {});
    // 村へ送った子（gone）はどちらの端末から来ても戻さない
    const gone = Object.assign({}, isObj(O.gone) ? O.gone : {}, isObj(r.gone) ? r.gone : {});
    if (Object.keys(gone).length) {
      r.gone = gone;
      r.mons = (r.mons || []).filter(m => !gone[who(m)]);
      const ids = {}; r.mons.forEach(m => { ids[m.id] = 1; });
      r.party = (r.party || []).filter(id => ids[id]);
      if (!r.party.length && r.mons.length) r.party = [r.mons[0].id];
    }
    // できごとログ（塔）：両方をまぜて時刻順・最大150件
    const lg = {}; [].concat(Array.isArray(a.log) ? a.log : [], Array.isArray(b.log) ? b.log : []).forEach(e => { if (isObj(e)) lg[num(e.t) + ":" + e.k + ":" + (e.f || e.id || "")] = e; });
    const la = Object.values(lg).sort((x, y) => num(x.t) - num(y.t)); if (la.length) r.log = la.slice(-150);
    mergeNestInto(r, a, b);
    r.at = Math.max(num(a.at), num(b.at));
    return r;
  }
  // 巣（game/nest.js・Muse作）：所有・報酬・取引台帳は和集合、配置はスロットごとに新しい方。
  // nest.js をまだ読んでいないページでは、もう一方を nestPend に取っておき、nest.js を読んだ時にまぜる（巻きもどさない）
  function mergeNestInto(r, a, b){
    const pend = [].concat(Array.isArray(a.nestPend) ? a.nestPend : [], Array.isArray(b.nestPend) ? b.nestPend : []);
    if (window.KQNest && KQNest.mergeNest) {
      let n = KQNest.mergeNest(a.nest, b.nest);
      pend.forEach(x => { n = KQNest.mergeNest(n, x); });
      r.nest = n; delete r.nestPend;
    } else if (a.nest || b.nest) {
      const [P, Q] = num(a.at) >= num(b.at) ? [a, b] : [b, a];
      r.nest = P.nest || Q.nest;
      if (P.nest && Q.nest) pend.push(Q.nest);
      if (pend.length) r.nestPend = pend.slice(-5); else delete r.nestPend;
    }
  }
  function mergeAlbum(a, b){
    const A = Array.isArray(a) ? a : [], B = Array.isArray(b) ? b : [], seen = {}, out = [];
    A.concat(B).forEach(x => { if (x && x.id && !seen[x.id]) { seen[x.id] = 1; out.push(x); } });
    return out.sort((x, y) => num(x.left) - num(y.left));
  }
  const MERGE = { game: mergeGame, album: mergeAlbum };

  // ローカルとクラウドをまぜる。cloud の形：{ v:1, d: { ドリル: { キー: { v: 値, t: 時刻 or {問題: 時刻} } } } }
  function mergeDrill(id, s, cd){
    const t = stamps(id, s), out = {}, put2 = {};
    let toLocal = false, toCloud = false;
    for (const [b, [, m, how]] of Object.entries(DEF[id])) {
      const lv = rd(full(id, b, s)), c = (cd && cd[b]) || {};
      if (how && MERGE[how] && lv != null && c.v != null && !same(lv, c.v)) {
        const v = MERGE[how](lv, c.v), now = Date.now();
        out[b] = { v, t: now };
        if (!same(v, lv)) { put2[b] = { v, t: now }; toLocal = true; } else t[b] = now;
        if (!same(v, c.v)) toCloud = true;
      } else if (m) {
        const L1 = isObj(lv) ? lv : {}, Lt = isObj(t[b]) ? t[b] : {}, C1 = isObj(c.v) ? c.v : {}, Ct = isObj(c.t) ? c.t : {};
        const v = {}, tt = {};
        let lch = false;
        for (const k of new Set([...Object.keys(L1), ...Object.keys(Lt), ...Object.keys(C1), ...Object.keys(Ct)])) {
          const lt = Lt[k] || (k in L1 ? 1 : 0), ct = Ct[k] || (k in C1 ? 1 : 0);
          const useC = ct > lt;
          const val = useC ? C1[k] : L1[k], has = useC ? k in C1 : k in L1;
          tt[k] = Math.max(lt, ct);
          if (has) v[k] = val;
          if (useC && !same(C1[k], L1[k])) lch = true;
          if (!useC && (lt !== ct || !same(C1[k], L1[k]))) toCloud = true;
        }
        out[b] = { v, t: tt };
        if (lch) { put2[b] = { v: lv == null && !Object.keys(v).length ? null : v, t: tt }; toLocal = true; }
        else t[b] = tt;
      } else {
        const lt = typeof t[b] === "number" ? t[b] : (lv == null ? 0 : 1), ct = typeof c.t === "number" ? c.t : 0;
        if (ct > lt) { out[b] = c; if (!same(c.v, lv)) { put2[b] = { v: c.v ?? null, t: ct }; toLocal = true; } else t[b] = ct; }
        else { out[b] = { v: lv, t: lt }; if (lt !== ct || !same(c.v ?? null, lv)) toCloud = true; }
      }
    }
    return { out, toLocal, toCloud, apply(){
      for (const [b, x] of Object.entries(put2)) { wr(full(id, b, s), x.v); t[b] = x.t; }
      wr(tKey(id, s), t);
    } };
  }

  // クラウドとそろえる。opt.write: ローカルに書いてよいドリル（関数）
  let busy = null, again = false, lastOk = 0, lastSt = "";
  const stMoved = () => !!(window.KQStats && lastSt && JSON.stringify(KQStats.forSave({})) !== lastSt);
  async function sync(opt = {}){
    if (busy) { again = true; return busy; }
    busy = (async () => {
      const s = sfx(); if (!s) return { ok: false };
      table();
      const r = await KQ.raw.load(APP);
      if (!r.ok) return { ok: false, status: r.status };
      const cloud = isObj(r.data) && isObj(r.data.d) ? r.data : { v: 1, d: {} };
      const nd = { ...cloud.d }, changed = [];
      let push = false;
      const canWrite = opt.write || (() => true);
      for (const id of Object.keys(DEF)) {
        const m = mergeDrill(id, s, cloud.d[id]);
        nd[id] = m.out;
        if (m.toCloud) push = true;
        if (m.toLocal) {
          if (canWrite(id)) { m.apply(); changed.push(id); }
          else push = true;   // 開いているドリルには書かない（ページが古い記録を持っているので）。クラウドには まぜた分を送る
        }
      }
      // 成績（日ごとの解答数）・ブックマーク・開いた日・勉強時間（stats.js）もこの行に入れて、
      // 追加ドリルやタイマーだけ使った日でも、ほかの端末のカレンダー・勉強時間にそろうようにする
      const ST = window.KQStats;
      if (ST && isObj(cloud.st)) ST.fromLoad(cloud.st);
      const st = ST ? ST.forSave({}) : (isObj(cloud.st) ? cloud.st : undefined);
      if (st && !same(st, cloud.st)) push = true;
      if (push) {
        const w = await KQ.raw.save(APP, { v: 1, at: Date.now(), d: nd, st }, opt.keep);
        if (!w.ok) return { ok: false, status: w.status, changed };
      }
      wr(dKey(s), null);
      lastSt = st ? JSON.stringify(st) : lastSt;
      lastOk = Date.now();
      return { ok: true, changed };
    })();
    try { return await busy; }
    finally { busy = null; if (again) { again = false; later(); } }
  }

  // いま開いているドリル（ホームなら null）
  const seg = location.pathname.replace(/\/index\.html$/, "").replace(/\/$/, "").split("/").pop();
  const HERE = DEF[seg] ? seg : null;
  let timer = 0;
  function later(ms = 2500){ clearTimeout(timer); timer = setTimeout(() => sync({ write: id => id !== HERE }), ms); }

  // 開いたとき・戻ってきたとき：クラウドの新しい記録を入れる。開いているドリルが変わったら1回だけ読みなおす
  async function pull(){
    const r = await sync();
    if (!r.ok || !r.changed.length) return r;
    if (HERE && r.changed.includes(HERE)) {
      const k = "kq-xs-rl-" + HERE, last = +(sessionStorage.getItem(k) || 0);
      if (Date.now() - last > 15000) { try { sessionStorage.setItem(k, String(Date.now())); } catch {} location.reload(); return r; }
    }
    try { window.dispatchEvent(new CustomEvent("kq-xsync", { detail: r.changed })); } catch {}
    return r;
  }
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      const s = sfx(); if (s && (rd(dKey(s)) || stMoved())) { clearTimeout(timer); sync({ write: id => id !== HERE, keep: true }); }
    } else if (hiddenAt && Date.now() - hiddenAt > 60000) pull();
  });
  window.KQXS = { sync: pull, get last(){ return lastOk; } };
  if (sfx()) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pull); else pull(); }
})();
