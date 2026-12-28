// 手書きの線をかく共通部品（計算メモで使う）。2026-12-28
// GoodNotes のように書けるように（りょうさん・島田さんの調査を反映）：
//  ・線は小さな部品をつながず、1本の形（ふちをなめらかな曲線にしてぬりつぶす）としてかく
//    → つなぎ目や太さの段差でふちがざらざら（ジャミジャミ）にならない
//  ・Apple Pencil の本当の筆圧を使う。ただしボールペンのように太さはあまり変えない（2.2〜2.8px）
//  ・遅れ対策：getCoalescedEvents で点を取りこぼさない／getPredictedEvents の予測点で先にかく
//    （予測点は保存しない。次のフレームで確定した点に置きかわる・予測は 14px まで）
//    requestAnimationFrame で1フレームに1回だけかく。書いている線だけ上の板にかき、
//    書き終わったら本体にうつす（ほかの線はかき直さない＝増分）
//  ・手のひら：ペン優先（ペン使用後は指を無視・手のひらが先でもペンが来たらペン）、ふれた面が大きい
//    タッチ（radiusX>35）は無視、touch-action:none
//  ・消しゴム2種：部分消し（なぞった所だけ）と線消し（さわった線ごと。移動の軌跡と線の交差で判定するので
//    速く動かしても取りこぼさない）
//  ・戻す／やり直す：線・部分消し・線消し・全部消す、どれも戻せる
// 使い方：const ink = KQInk.make({ pad, cv, colorOf: name => "#000", onChange: st => {} });
//   ink.tool = "ink" | "red" | "blue" | "eraser" | "sweep" ／ ink.undo() ／ ink.redo() ／ ink.clear()（戻せる）
//   ink.reset()（問題がかわった時：履歴ごと消す）／ onChange には { n, canUndo, canRedo } がくる
(() => {
  if (window.KQInk) return;

  const ERASE_W = 26, SWEEP_R = 10, PRED_MAX = 14;
  // 太さ：ボールペンに近づける（筆圧0→2.2px、0.5→2.5px、1→2.8px）
  const widthOf = (s, p) => s.mode === "erase" ? ERASE_W : 2.5 * (0.88 + p * 0.24);

  // 線のふちを1つの形（ぬりつぶし）として作る：小さな部品をつなぐと、つなぎ目と太さの段差で
  // ふちがざらざら（ジャミジャミ）になるため。太さは点ごとに少しずつ変わり、両はしは丸い。
  // pts をわたすと、その点（確定点＋予測点）でかく（予測点は保存しない）
  function outline(c, s, pts){
    const src = pts || s.pts, n = src.length;
    // 位置を前後2点でならす（細かいふるえでふちがゆれないように。はしの点はそのまま）
    const P = src.map((p, i) => {
      if (i < 2 || i > n - 3) return p;
      let x = 0, y = 0; for (let k = -2; k <= 2; k++) { x += src[i + k][0]; y += src[i + k][1]; }
      return [x / 5, y / 5, p[2]];
    });
    if (n === 1) { const w = widthOf(s, P[0][2]); c.beginPath(); c.arc(P[0][0], P[0][1], w / 2, 0, Math.PI * 2); c.fill(); return; }
    // 太さをもう一度ならす（前後3点の平均）
    const W = P.map((p, i) => widthOf(s, (P[Math.max(0, i - 1)][2] + p[2] + P[Math.min(n - 1, i + 1)][2]) / 3));
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)];   // 向きは少しはなれた点から（ふるえに強い）
      let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d * W[i] / 2, ny = dx / d * W[i] / 2;
      L.push([P[i][0] + nx, P[i][1] + ny]); R.push([P[i][0] - nx, P[i][1] - ny]);
    }
    const side = (Q, first) => {
      if (first) c.moveTo(Q[0][0], Q[0][1]); else c.lineTo(Q[0][0], Q[0][1]);
      for (let i = 1; i < Q.length - 1; i++) c.quadraticCurveTo(Q[i][0], Q[i][1], (Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2);
      c.lineTo(Q[Q.length - 1][0], Q[Q.length - 1][1]);
    };
    c.beginPath(); side(L, true); side(R.reverse(), false); c.closePath(); c.fill("nonzero");
    c.beginPath(); c.arc(P[0][0], P[0][1], W[0] / 2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(P[n - 1][0], P[n - 1][1], W[n - 1] / 2, 0, Math.PI * 2); c.fill();
  }

  // 点 p と線分 ab の距離、線分どうしの距離（線消しの当たり判定）
  function dPS(p, a, b){
    const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy;
    let t = L ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
  }
  function crosses(a, b, c, d){
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
  const dSS = (a, b, c, d) => crosses(a, b, c, d) ? 0 : Math.min(dPS(a, c, d), dPS(b, c, d), dPS(c, a, b), dPS(d, a, b));

  function make({ pad, cv, colorOf, onChange, scaleOnResize }){
    const ctx = cv.getContext("2d");
    // 書いている最中の線（＋予測点）だけをかく上の板。書き終わったら下の本体にうつす
    const pv = document.createElement("canvas");
    pv.setAttribute("aria-hidden", "true");
    pv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;touch-action:none;display:block";
    cv.after(pv);
    const pctx = pv.getContext("2d");

    let strokes = [], cur = null, penSeen = false, W = 0, H = 0, dpr = 1, raf = 0, pred = [];
    let undoS = [], redoS = [], sweepHit = null;
    const api = { tool: "ink" };
    const inkOf = s => colorOf(s.color) || "#000";
    const changed = () => onChange && onChange({ n: strokes.length, canUndo: undoS.length > 0, canRedo: redoS.length > 0 });
    const push = op => { undoS.push(op); redoS = []; };

    function prep(c){ c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = c.lineJoin = "round"; }
    function eraseLine(c, s, from){
      prep(c); c.globalCompositeOperation = "destination-out"; c.strokeStyle = "#000"; c.lineWidth = ERASE_W;
      const P = s.pts, k = Math.max(0, from); c.beginPath(); c.moveTo(P[k][0], P[k][1]);
      for (let i = k + 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
      if (P.length === 1) c.lineTo(P[0][0] + 0.01, P[0][1]);
      c.stroke(); c.globalCompositeOperation = "source-over";
    }
    function drawOn(c, s, pts){
      if (s.mode === "erase") return eraseLine(c, s, 0);
      prep(c); c.globalCompositeOperation = "source-over"; c.fillStyle = inkOf(s); outline(c, s, pts);
    }
    function clearPv(){ pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.clearRect(0, 0, pv.width, pv.height); }
    // 1フレームに1回：書いている線＋予測点を上の板にかく（予測点は cur.pts に入れない）
    function frame(){
      raf = 0; clearPv();
      if (!cur || cur.mode !== "pen") return;
      drawOn(pctx, cur, pred.length ? cur.pts.concat(pred) : null);
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    function redraw(){
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, cv.width, cv.height);
      for (const s of strokes) if (s !== cur || s.mode === "erase") drawOn(ctx, s);
      clearPv(); if (cur) ask();
      changed();
    }
    function resize(){
      const r = pad.getBoundingClientRect(); if (!r.width || !r.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 3);   // 高解像度（Retina）画面でもにじまない
      if (scaleOnResize && W && r.width !== W) { const k = r.width / W; for (const s of strokes) for (const p of s.pts) { p[0] *= k; p[1] *= k; } }
      W = r.width; H = r.height;
      cv.width = pv.width = Math.round(W * dpr); cv.height = pv.height = Math.round(H * dpr); redraw();
    }
    new ResizeObserver(resize).observe(pad);

    let rect = null;
    const raw = e => [e.clientX - rect.left, e.clientY - rect.top, e.pointerType === "pen" ? (e.pressure || 0.5) : 0.5];
    // 筆圧はならす（急に太くならない）。ごく近い点（1px 未満）はまとめる
    function add(e){
      const p = raw(e), P = cur.pts, l = P[P.length - 1];
      p[2] = l[2] * 0.8 + p[2] * 0.2;
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 1) { l[2] = p[2]; return false; }
      P.push(p); return true;
    }
    // 線消し：消しゴムの移動（a→b）と各線の線分が近ければ、その線ごと消す（交差も判定）
    function sweep(a, b){
      let hit = false;
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i]; if (s.mode !== "pen") continue;
        const r = SWEEP_R + widthOf(s, 1) / 2, P = s.pts;
        let on = P.length === 1 ? dPS(P[0], a, b) <= r : false;
        for (let k = 1; !on && k < P.length; k++) on = dSS(a, b, P[k - 1], P[k]) <= r;
        if (on) { sweepHit.push([i, s]); strokes.splice(i, 1); hit = true; }
      }
      if (hit) redraw();
    }

    // 手のひら対策（島田さん共有の記事も参考に）
    //  ① ペンを使ったあとは、指・手のひらのタッチは無視
    //  ② ふれた面が大きいタッチは手のひらとして無視：radiusX が 35 より大きい（直径 70 より大きい）
    //     目安：手のひら 40〜70、指 20〜30、Apple Pencil 0（記事の実測）
    //  ③ 手のひらが先についてしまっても、ペンが来たらそのタッチの操作は取り消してペンを優先する
    const PALM_R = 35;
    let palmAt = 0;
    const isPalm = e => e.pointerType === "touch" && (Math.max(e.width || 0, e.height || 0) / 2 > PALM_R || Date.now() - palmAt < 60);
    cv.addEventListener("touchstart", e => {
      for (const t of e.changedTouches) if ((t.radiusX || 0) > PALM_R || (t.radiusY || 0) > PALM_R) palmAt = Date.now();
      if (palmAt && Date.now() - palmAt < 60 && cur && cur.type === "touch") dropCur();
    }, { passive: true, capture: true });
    function dropCur(){
      const s = cur; cur = null; pred = [];
      try { cv.releasePointerCapture(s.id); } catch {}
      if (s.mode === "sweep") { for (const [i, t] of sweepHit.slice().reverse()) strokes.splice(i, 0, t); sweepHit = null; }
      else { const i = strokes.indexOf(s); if (i >= 0) strokes.splice(i, 1); }
      redraw();
    }
    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "pen") { penSeen = true; if (cur && cur.type !== "pen") dropCur(); }
      else if (e.pointerType === "touch" && (penSeen || isPalm(e))) return;
      if (cur || e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch {}
      rect = cv.getBoundingClientRect(); pred = [];
      const t = api.tool;
      cur = { id: e.pointerId, type: e.pointerType, mode: t === "eraser" ? "erase" : t === "sweep" ? "sweep" : "pen", color: t, pts: [raw(e)] };
      if (cur.mode === "sweep") { sweepHit = []; sweep(cur.pts[0], cur.pts[0]); }
      else { strokes.push(cur); if (cur.mode === "erase") eraseLine(ctx, cur, 0); else ask(); }
      changed();
    });
    cv.addEventListener("pointermove", e => {
      if (!cur || e.pointerId !== cur.id) return;
      e.preventDefault();
      if (isPalm(e)) return dropCur();   // 書いている途中で面が大きくなった＝手のひら
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of evs.length ? evs : [e]) {
        const n0 = cur.pts.length;
        if (!add(ev)) continue;
        if (cur.mode === "erase") eraseLine(ctx, cur, n0 - 1);
        else if (cur.mode === "sweep") sweep(cur.pts[n0 - 1], cur.pts[n0]);
      }
      // 予測点（保存しない）。最後の確定点から PRED_MAX px までにおさえる
      pred = [];
      if (cur.mode === "pen" && e.getPredictedEvents) {
        try {
          const l = cur.pts[cur.pts.length - 1];
          for (const ev of e.getPredictedEvents()) {
            const p = raw(ev); p[2] = l[2];
            if (Math.hypot(p[0] - l[0], p[1] - l[1]) > PRED_MAX) break;
            pred.push(p);
          }
        } catch { pred = []; }
      }
      if (cur.mode === "pen") ask();
    });
    const end = e => {
      if (!cur || e.pointerId !== cur.id) return;
      if (e.type === "pointerup") {
        const n0 = cur.pts.length;
        if (add(e)) { if (cur.mode === "erase") eraseLine(ctx, cur, n0 - 1); else if (cur.mode === "sweep") sweep(cur.pts[n0 - 1], cur.pts[n0]); }
      }
      const s = cur; cur = null; pred = [];
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      clearPv();
      if (s.mode === "sweep") { if (sweepHit.length) push({ t: "del", items: sweepHit }); sweepHit = null; }
      else { if (s.mode === "pen") drawOn(ctx, s); push({ t: "add", s }); }   // 確定した点だけで本体にかく
      changed();
    };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("touchstart", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    cv.addEventListener("contextmenu", e => e.preventDefault());

    // 戻す／やり直す
    function apply(op, back){
      if (op.t === "add") { if (back) { const i = strokes.lastIndexOf(op.s); if (i >= 0) strokes.splice(i, 1); } else strokes.push(op.s); }
      else if (op.t === "del") {
        if (back) for (const [i, s] of op.items.slice().reverse()) strokes.splice(i, 0, s);
        else for (const [, s] of op.items) { const i = strokes.indexOf(s); if (i >= 0) strokes.splice(i, 1); }
      }
      else if (op.t === "clear") strokes = back ? op.prev.slice() : [];
    }
    api.redraw = redraw;
    api.undo = () => { if (cur) return; const op = undoS.pop(); if (!op) return; apply(op, true); redoS.push(op); redraw(); };
    api.redo = () => { if (cur) return; const op = redoS.pop(); if (!op) return; apply(op, false); undoS.push(op); redraw(); };
    api.clear = () => { if (cur || !strokes.length) return; push({ t: "clear", prev: strokes.slice() }); strokes = []; redraw(); };
    api.reset = () => { strokes = []; cur = null; pred = []; undoS = []; redoS = []; redraw(); };
    Object.defineProperty(api, "count", { get: () => strokes.length });
    return api;
  }

  window.KQInk = { make };
})();
