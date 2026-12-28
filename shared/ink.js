// 手書きの線をかく共通部品（計算メモで使う）。2026-12-28
// GoodNotes のように書けるように：
//  ・点と点を直線でつながず、なめらかな曲線（中点を通る2次曲線）でつなぐ
//  ・筆圧の太さは急にかわらないように、ならしてから使う（太さの幅も少しせまく）
//  ・ペン先の遅れを減らす：まだ確定していない線の先を、上のうすい板（先読み用）に毎回かきなおす
//    （getPredictedEvents があるブラウザは、少し先の位置まで先にかく）
//  ・ペンを使ったあとは、手のひらや指のタッチは無視する
// 使い方：const ink = KQInk.make({ pad, cv, colorOf: name => "#000", onChange: () => {} });
//   ink.tool = "ink" | "red" | "blue" | "eraser" ／ ink.undo() ／ ink.clear() ／ ink.redraw() ／ ink.count
(() => {
  if (window.KQInk) return;

  const ERASE_W = 26;
  // 太さ：ふつう（筆圧0.5）で 2.5px、軽く 1.8px 〜 強く 3.6px
  const widthOf = (s, p) => s.mode === "erase" ? ERASE_W : 2.5 * (0.6 + p * 0.8);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

  function make({ pad, cv, colorOf, onChange, scaleOnResize }){
    const ctx = cv.getContext("2d", { desynchronized: true }) || cv.getContext("2d");
    // 先読み用のうすい板（まだ確定していない線の先だけをかく）
    const pv = document.createElement("canvas");
    pv.setAttribute("aria-hidden", "true");
    pv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;touch-action:none;display:block";
    cv.after(pv);
    const pctx = pv.getContext("2d");

    let strokes = [], cur = null, penSeen = false, W = 0, H = 0, dpr = 1;
    const api = { tool: "ink" };
    const inkOf = s => s.mode === "erase" ? "#000" : (colorOf(s.color) || "#000");

    function prep(c, s){
      c.globalCompositeOperation = s.mode === "erase" ? "destination-out" : "source-over";
      c.strokeStyle = c.fillStyle = inkOf(s);
      c.lineCap = c.lineJoin = "round";
    }
    function dotOn(c, s, a){
      prep(c, s);
      c.beginPath(); c.arc(a[0], a[1], widthOf(s, a[2]) / 2, 0, Math.PI * 2); c.fill();
    }
    // i 番目の点まで来たときに確定する部分：mid(i-2,i-1) → mid(i-1,i)、ひかえ点は i-1
    function pieceOn(c, s, i){
      const P = s.pts, b = P[i - 1], e = mid(b, P[i]);
      const a = i >= 2 ? mid(P[i - 2], b) : P[0];
      prep(c, s);
      c.lineWidth = widthOf(s, (a[2] + b[2] + e[2]) / 3);
      c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(b[0], b[1], e[0], e[1]); c.stroke();
    }
    // 最後の半分（mid(n-2,n-1) → n-1）と、先読みの点
    function tailOn(c, s, extra){
      const P = s.pts, n = P.length; if (n < 2 && !extra.length) return;
      const a = n >= 2 ? mid(P[n - 2], P[n - 1]) : P[0];
      const rest = [P[n - 1], ...extra];
      prep(c, s);
      c.lineWidth = widthOf(s, a[2]);
      c.beginPath(); c.moveTo(a[0], a[1]);
      if (rest.length === 1) c.lineTo(rest[0][0], rest[0][1]);
      else {
        for (let i = 0; i < rest.length - 1; i++) { const m = mid(rest[i], rest[i + 1]); c.quadraticCurveTo(rest[i][0], rest[i][1], m[0], m[1]); }
        const z = rest[rest.length - 1]; c.lineTo(z[0], z[1]);
      }
      c.stroke();
    }
    function drawAll(c, s){
      dotOn(c, s, s.pts[0]);
      for (let i = 1; i < s.pts.length; i++) pieceOn(c, s, i);
      tailOn(c, s, []);
    }
    function clearPv(){ pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.clearRect(0, 0, pv.width, pv.height); }
    function redraw(){
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, W, H);
      for (const s of strokes) drawAll(ctx, s);
      ctx.globalCompositeOperation = "source-over";
      clearPv();
      onChange && onChange(strokes.length);
    }
    function resize(){
      const r = pad.getBoundingClientRect(); if (!r.width || !r.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (scaleOnResize && W && r.width !== W) { const k = r.width / W; for (const s of strokes) for (const p of s.pts) { p[0] *= k; p[1] *= k; } }
      W = r.width; H = r.height;
      cv.width = pv.width = Math.round(W * dpr); cv.height = pv.height = Math.round(H * dpr); redraw();
    }
    new ResizeObserver(resize).observe(pad);

    let rect = null;
    const raw = e => [e.clientX - rect.left, e.clientY - rect.top, e.pointerType === "pen" ? (e.pressure || 0.5) : 0.5];
    // 筆圧はならす（急に太くならない）。ごく近い点（0.6px 未満）はまとめる
    function add(e){
      const p = raw(e), P = cur.pts, l = P[P.length - 1];
      p[2] = l[2] * 0.75 + p[2] * 0.25;
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 0.6) { l[2] = p[2]; return false; }
      P.push(p); return true;
    }
    function preview(e){
      clearPv(); if (!cur) return;
      let extra = [];
      if (cur.mode !== "erase" && e && e.getPredictedEvents) {
        try { extra = e.getPredictedEvents().slice(0, 3).map(raw).map(p => (p[2] = cur.pts[cur.pts.length - 1][2], p)); } catch {}
      }
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (cur.mode === "erase") return;   // 消しゴムは本体に直接
      tailOn(pctx, cur, extra);
    }

    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "pen") penSeen = true;
      else if (e.pointerType === "touch" && penSeen) return;   // ペンを使ったあとは、手のひらや指は無視
      if (cur || e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch {}
      rect = cv.getBoundingClientRect();
      const t = api.tool;
      cur = { id: e.pointerId, mode: t === "eraser" ? "erase" : "pen", color: t, pts: [raw(e)] };
      strokes.push(cur);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dotOn(ctx, cur, cur.pts[0]);
      onChange && onChange(strokes.length);
    });
    cv.addEventListener("pointermove", e => {
      if (!cur || e.pointerId !== cur.id) return;
      e.preventDefault();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const ev of evs.length ? evs : [e]) if (add(ev)) pieceOn(ctx, cur, cur.pts.length - 1);
      if (cur.mode === "erase") tailOn(ctx, cur, []);
      ctx.globalCompositeOperation = "source-over";
      preview(e);
    });
    const end = e => {
      if (!cur || e.pointerId !== cur.id) return;
      const added = e.type === "pointerup" && add(e);
      const s = cur; cur = null;
      // 最後の半分を本体にかいて確定（ぜんぶかき直さないので、メモが多くても止まらない）
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (added) pieceOn(ctx, s, s.pts.length - 1);
      tailOn(ctx, s, []);
      ctx.globalCompositeOperation = "source-over";
      clearPv();
      onChange && onChange(strokes.length);
    };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("touchstart", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    cv.addEventListener("contextmenu", e => e.preventDefault());

    api.redraw = redraw;
    api.undo = () => { strokes.pop(); redraw(); };
    api.clear = () => { strokes = []; cur = null; redraw(); };
    Object.defineProperty(api, "count", { get: () => strokes.length });
    return api;
  }

  window.KQInk = { make };
})();
