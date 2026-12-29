/* 追加ドリル：分野（チップ・セレクト）ごとに「前回ひらいていた問題」を覚えて、次はそこから再開する。
   位置は各ドリルの st（例 kei-st）の pp:{しぼりこみ→問題id} に入る → xsync でクラウドにも同期。
   「まちがえた問題だけ」「シャッフル」も、それぞれ別に続きを覚える（シャッフルは出題順ごと st.ps に覚える）。
   今日の苦手の復習のときは使わない（1問目から）。
   使い方（各ドリルの index.html）：
     build() で order を作った直後に  KQResume.build(st, order, XW.on);
     render() のはじめに            KQResume.save(st, order, XW.on);
     render() で問題を書いた直後に   KQResume.banner(card, st, render);                     */
(() => {
  const SKIP = /^(pos|shuffle|wrong|pp|pk|ps|from)$/;
  const off = (st, xw) => !!xw;
  const key = st => Object.keys(st).filter(k => !SKIP.test(k)).sort().map(k => k + "=" + st[k]).join("&") + (st.wrong ? "&wrong" : "") + (st.shuffle ? "&shuffle" : "");
  // シャッフル：前回の出題順にならべ直す（今もその条件に入る問題だけ・新しく入った問題は後ろ）
  function reorder(st, order, k){
    const s = st.ps && st.ps.k === k && Array.isArray(st.ps.ids) ? st.ps.ids : null;
    if (!s) return;
    const by = new Map(order.map(q => [q.id, q])), keep = s.filter(id => by.has(id)).map(id => by.get(id)), seen = new Set(s);
    const rest = order.filter(q => !seen.has(q.id));
    order.splice(0, order.length, ...keep, ...rest);
  }
  let first = true;
  function build(st, order, xw){
    if (!st.pp || typeof st.pp !== "object") st.pp = {};
    if (off(st, xw)) { st.from = 0; st.pk = "-"; first = false; return; }
    const k = key(st);
    if (first || st.pk !== k) {
      if (st.shuffle && st.pp[k]) reorder(st, order, k);
      const id = st.pp[k], i = id ? order.findIndex(q => q.id === id) : -1;
      // 開いたとき：前の版で覚えていた st.pos も続きとして使う
      st.pos = i > 0 ? i : !st.shuffle && !st.wrong && first && st.pk == null && st.pos > 0 && st.pos < order.length ? st.pos : 0;
      st.from = st.pos; st.pk = k;
    }
    first = false;
  }
  function save(st, order, xw){
    if (off(st, xw) || !order[st.pos]) return;
    if (!st.pp) st.pp = {};
    if (st.pos > 0) st.pp[st.pk] = order[st.pos].id; else delete st.pp[st.pk];
    if (st.shuffle) {   // シャッフルの並びは1つだけ覚える（とちゅうのときだけ）
      if (st.pos > 0) { if (!st.ps || st.ps.k !== st.pk || st.ps.n !== order.length) st.ps = { k: st.pk, n: order.length, ids: order.map(q => q.id) }; }
      else if (st.ps && st.ps.k === st.pk) delete st.ps;
    }
    if (st.pos !== st.from) st.from = 0;   // 動いたら案内は消す
  }
  function banner(card, st, again){
    if (!(st.from > 0 && st.pos === st.from)) return;
    const q = card.querySelector(".q"); if (!q) return;
    const d = document.createElement("div");
    d.className = "kq-resume";
    d.innerHTML = `<span>前回の続き（${st.from + 1}問目）から再開しています</span><button class="btn" type="button">初めから</button>`;
    d.querySelector("button").onclick = () => { st.pos = 0; st.from = 0; again(); window.scrollTo({ top: card.offsetTop - 12 }); };
    q.before(d);
  }
  const css = document.createElement("style");
  css.textContent = ".kq-resume{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin:8px 0;font-size:12px;color:var(--muted,var(--sub,#666))}.kq-resume .btn{padding:4px 10px;font-size:13px}";
  document.head.appendChild(css);
  window.KQResume = { build, save, banner };
})();
