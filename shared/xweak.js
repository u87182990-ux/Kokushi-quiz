/* 追加ドリルの苦手リスト（2026-12-03）
 *  過去問と同じ間隔反復（shared/srs.js）を、記録が「res」形式の追加ドリル（放射化学・基礎医ドリルなど）にもつける。
 *  ・まちがえた問題は そのドリルの苦手リスト（<ls><SFX>-weak）に入る → あした → 3日後 → 7日後の復習日に正解で卒業
 *  ・はじめて開いたとき、これまでに「まちがい」のままの問題は 今日が復習日 として苦手リストに入れる（seed）
 *  ・<ドリル>/?start=weak で今日の復習だけを解く。おわったら、まだ今日の復習が残っているドリルへ順につなぐ
 *    （順番：過去問 → 追加ドリル。ホームの「苦手を復習」・過去問の苦手リストからも同じ順番でつながる）
 *  ・過去問の苦手リスト画面に「追加ドリルの苦手」もいっしょに出す（paintBox）
 *  記録は端末だけ（res と同じ）。
 *  使いかた（各ドリルのページ、tools/add-xweak.py が /*xw*\/ 目印で入れる）:
 *    const XW = KQXW.mount("houka", SFX);
 *    build() の中：if(XW.on) list = XW.pick(Q);
 *    render() の中：if(r && XW.showOld(q.id, st.wrong)) show(...)
 *    「間違えた問題だけ」ボタン：XW.fresh()
 *    answer() の中：XW.hit(q.id, ok, 解説の箱)
 */
(function(){
  // 記録が res 形式の追加ドリル（ls は記録のキー）。並びは苦手の復習でつなぐ順番
  const RES = [
    { id: "kisod", ls: "kd-res", name: "基礎医ドリル", ic: "🩺" },
    { id: "chiryod", ls: "cd-res", name: "放射線治療ドリル", ic: "🎯" },
    { id: "houka", ls: "hk-res", name: "放射化学問題", ic: "🧪" },
    { id: "keisoku", ls: "kei-res", name: "放射線計測（授業スライド）", ic: "📏" },
    { id: "yamauchi", ls: "yam-res", name: "放射線物理＋法令（山内先生）", ic: "⚛️" },
    { id: "shinohara", ls: "shi-res", name: "画像工学 篠原先生ドリル", ic: "📷" },
    { id: "shoken", ls: "shk-res", name: "画像情報 初見殺しドリル", ic: "🧩" },
    { id: "mri", ls: "mri-res", name: "MRI完全対策ドリル", ic: "🧲" },
    { id: "sugiura", ls: "sug-res", name: "画像情報 杉浦先生ドリル", ic: "🖼️" },
    { id: "ikou-bunya", ls: "ib-res", name: "医用工学（分野別）", ic: "⚡" },
    { id: "yosou79", ls: "y79-res", name: "第79回 予想問題", ic: "🔮" }
  ];
  // もとから苦手リストがあるページ（rec 形式）
  const KAKO = { id: "kakomon", ls: "kokushi-rec-v1", name: "過去問クイズ", ic: "📚" };
  const REC = [
    { id: "chiryo", ls: "kokushi-chiryo-rec-v1", name: "放射線治療 下郷先生ドリル（授業）", ic: "☢️" },
    { id: "chiryo-quiz", ls: "kokushi-chiryoq-rec-v1", name: "治療クイズ（随時更新）", ic: "📝" }
  ];
  const ORDER = [KAKO, ...RES, ...REC];   // 苦手の復習でつなぐ順番
  const EXTRA = [...RES, ...REC];
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const byId = Object.fromEntries(ORDER.map(d => [d.id, d]));

  // 追加ドリルの苦手リストを読む（はじめてなら、いま「まちがい」の問題を今日の復習として入れる）
  function load(ls, sfx){
    const key = ls + sfx + "-weak";
    let w = get(key, null);
    if (!w || typeof w !== "object") {
      w = {};
      const res = get(ls + sfx, {}), day = KQSrs.today(), iv = KQSrs.ivFor(day);
      for (const [id, r] of Object.entries(res || {})) if (r && r.ok === false) w[id] = { s: 0, t: 0, st: 1, due: day, iv: iv.slice(), lr: 0 };
      put(key, w);
    } else if (KQSrs.fixAll(w)) put(key, w);
    return w;
  }
  // ドリル1つ分の数（ホーム用）：{ weak:苦手リストの数, due:今日の復習の数, next }
  function stat(d, sfx){
    if (RES.includes(byId[d.id]) || d.kind === "res") {
      const w = load(d.ls, sfx);
      return { weakMap: w, weak: Object.values(w).filter(KQSrs.active).length, due: Object.keys(w).filter(id => KQSrs.isDue(w[id])).length, next: KQSrs.nextDue(w) };
    }
    const w = get(d.ls + sfx + "-weak", {}) || {}; KQSrs.fixAll(w);
    const rv = get(d.ls + sfx + "-rv", null);
    return { weakMap: w, weak: Object.values(w).filter(KQSrs.active).length, due: KQSrs.dueCount(w, rv), next: KQSrs.nextDue(w) };
  }
  // 今日の復習が残っているドリル（つなぐ順番）。skip は今いるドリル
  function queue(sfx, skip){
    return ORDER.filter(d => d.id !== skip).map(d => ({ ...d, due: stat(d, sfx).due })).filter(d => d.due > 0);
  }
  // 追加ドリルぜんぶの数（ホーム用）：{ weak, due, list:[{...d, weak, due}] }
  function extras(sfx){
    const list = EXTRA.map(d => ({ ...d, ...stat(d, sfx) })).filter(d => d.weak > 0);
    return { list, weak: list.reduce((a, d) => a + d.weak, 0), due: list.reduce((a, d) => a + d.due, 0) };
  }
  // 「次：○○の復習 N問 →」のボタン（今日の復習が残っているドリルがなければ「おわり」）
  function nextHTML(sfx, skip, up = "../"){
    const q = queue(sfx, skip);
    if (!q.length) return `<p class="note">今日の苦手の復習は、ぜんぶのドリルでおわりです。</p><a class="btn" href="${up}">ホームへ</a>`;
    const n = q[0];
    return `<a class="btn primary" href="${up}${n.id}/?start=weak">次：${esc(n.name)}の復習 ${n.due}問 →</a>${q.length > 1 ? `<p class="note" style="width:100%">ほかに ${q.slice(1).map(x => `${esc(x.name)} ${x.due}問`).join("・")}</p>` : ""}`;
  }
  // 過去問の苦手リスト画面に出す「追加ドリルの苦手」
  function paintBox(el, sfx){
    if (!el) return;
    const x = extras(sfx);
    el.hidden = !x.list.length;
    if (!x.list.length) { el.innerHTML = ""; return; }
    el.innerHTML = `<h3 style="margin:14px 0 4px">追加ドリルの苦手 <small class="num" style="color:var(--sub);font-weight:400">${x.weak}問・今日の復習 ${x.due}問</small></h3>
      <p style="margin:0 0 8px;color:var(--sub);font-size:12.5px">追加ドリルでまちがえた問題もここに入ります（同じく あした → 3日後 → 7日後）。過去問の今日の復習がおわると、そのまま順につづきます。</p>
      <div class="list">${x.list.map(d => `<a class="item" href="../${d.id}/?start=weak" style="text-decoration:none;color:inherit">
        <div class="meta">${d.ic || ""}</div><div class="q">${esc(d.name)}<br><small style="color:var(--sub)">苦手リスト ${d.weak}問${!d.due && d.next ? `・次の復習 ${KQSrs.dayLabel(d.next.d)}` : ""}</small></div>
        <div style="text-align:right">${d.due ? `<span class="chip ng">今日 ${d.due}問</span>` : `<span class="chip">今日はおわり</span>`}</div></a>`).join("")}</div>`;
  }

  function mount(id, sfx){
    const d = byId[id], ls = d.ls, key = ls + sfx + "-weak";
    let weak = load(ls, sfx);
    const on = new URLSearchParams(location.search).get("start") === "weak";
    // 今日の復習は開いたときに固定（解いている途中で並びが変わらないように）
    const today = on ? KQSrs.pick(Object.keys(weak), weak, null) : [];
    const answered = new Set();
    let seenW = new Set();   // 「間違えた問題だけ」を始めてから答えた問題
    const save = () => put(key, weak);
    const dueNow = () => Object.keys(weak).filter(i => KQSrs.isDue(weak[i])).length;

    // 出題の設定の上に、苦手の復習のおしらせ
    const card = document.getElementById("card");
    const box = document.createElement("section");
    box.className = "panel xw"; box.setAttribute("aria-label", "苦手の復習");
    card.before(box);
    const setPanel = document.getElementById("wrongBtn")?.closest(".panel");
    if (on && setPanel) setPanel.hidden = true;   // 今日の復習中は、分野などのしぼりこみは使わない
    const next = () => nextHTML(sfx, id);
    function paint(){
      const all = Object.values(weak).filter(KQSrs.active).length, due = dueNow();
      if (on) {
        const left = today.filter(i => !answered.has(i)).length;
        box.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>🔁 今日の苦手の復習　${today.length ? `のこり ${left} / ${today.length}問` : ""}</b><a class="btn" href="./">ふつうの練習にもどる</a></div>
          <p class="note">${KQSrs.RULE}</p>${today.length && !left ? `<div class="row" style="gap:8px;flex-wrap:wrap">${next()}</div>` : ""}`;
        return;
      }
      box.hidden = !all;
      if (!all) return;
      box.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span>🔁 苦手リスト <b>${all}</b>問・今日の復習 <b>${due}</b>問</span>${due ? `<a class="btn primary" href="?start=weak">今日の復習を解く</a>` : ""}</div>
        <p class="note">${due ? KQSrs.RULE_SHORT : (() => { const n = KQSrs.nextDue(weak); return n ? `今日の復習はおわり。次は${KQSrs.dayLabel(n.d)}に${n.n}問` : ""; })()}</p>`;
    }
    paint();
    return {
      on,
      // 今日の復習の問題（Q の中から、固定した順に）
      pick(Q){ const m = new Map(Q.map(q => [q.id, q])); return today.map(i => m.get(i)).filter(Boolean); },
      // 今日の復習中は、前に答えた記録を見せずに解き直す
      // 「間違えた問題だけ」（wrong=true）も、前の答えは見せずに解き直す。この回で答えた問題だけ判定を出す
      showOld(qid, wrong){ return on ? answered.has(qid) : wrong ? seenW.has(qid) : true; },
      // 「間違えた問題だけ」を押したら、解き直しを最初から
      fresh(){ seenW = new Set(); },
      // 今日の復習で0問のとき
      empty(el){
        if (!on) return false;
        el.innerHTML = `<p class="empty">このドリルの今日の苦手の復習はありません。</p><div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center">${next()}</div>`;
        return true;
      },
      hit(qid, ok, after){
        answered.add(qid); seenW.add(qid);
        const r = KQSrs.answer(weak[qid], ok);
        // 育成＋塔ゲーム（有効にした人だけ shared/game.js がある）
        try { if (window.KQGame) { KQGame.answer({ app: id, id: qid, ok }); if (r && r.adv && r.w && r.w.out) KQGame.grad(); } } catch (_) {}
        if (r) { weak[qid] = r.w; save(); }
        if (after && r) { const p = document.createElement("p"); p.className = "note xw-note"; p.style.margin = "8px 0"; p.textContent = "🔁 " + KQSrs.note(r); if (KQSrs.masuOn && KQSrs.masuOn() && r.w) { const m = document.createElement("span"); m.style.cssText = "display:block;margin-top:4px"; m.innerHTML = KQSrs.masu(r.w); p.appendChild(m); } after.prepend(p); }
        paint();
        if (on && after && today.length && today.every(i => answered.has(i))) {
          const f = document.createElement("div"); f.className = "row"; f.style.cssText = "gap:8px;flex-wrap:wrap;margin-top:10px";
          f.innerHTML = `<b style="width:100%">✓ このドリルの今日の復習はおわりです</b>${next()}`; after.append(f);
        }
      },
      reset(){ weak = {}; save(); paint(); }
    };
  }
  window.KQXW = { RES, REC, ORDER, load, stat, queue, extras, nextHTML, paintBox, mount };
})();
