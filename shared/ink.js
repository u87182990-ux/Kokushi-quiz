// 手書きの線をかく共通部品（計算メモで使う）。2026-12-28
// GoodNotes のように書けるように：
//  ・線は小さな部品をつながず、1本の形（ふちをなめらかな曲線にしてぬりつぶす）としてかく
//    → つなぎ目や太さの段差でふちがざらざら（ジャミジャミ）にならない（2026-12-28 りょうさん指摘で変更）
//  ・筆圧の太さは急にかわらないように、ならしてから使う（太さの幅も少しせまく）
//  ・書いている線は上の板に毎回かき直し、書き終わったら下の本体にうつす（ほかの線はかき直さない）
//  ・先読み（getPredictedEvents）は線の先がゆれるのでやめた
//  ・ペンを使ったあとは、手のひらや指のタッチは無視する
// 使い方：const ink = KQInk.make({ pad, cv, colorOf: name => "#000", onChange: () => {} });
//   ink.tool = "ink" | "red" | "blue" | "eraser" ／ ink.undo() ／ ink.clear() ／ ink.redraw() ／ ink.count
(() => {
  if (window.KQInk) return;

  const ERASE_W = 26;
  // 太さ：ふつう（筆圧0.5）で 2.5px、軽く 1.8px 〜 強く 3.6px
  const widthOf = (s, p) => s.mode === "erase" ? ERASE_W : 2.5 * (0.6 + p * 0.8);
  
  // 線のふちを1つの形（ぬりつぶし）として作る：小さな部品をつなぐと、つなぎ目と太さの段差で
  // ふちがざらざら（ジャミジャミ）になるため。太さは点ごとに少しずつ変わり、両はしは丸い。
  function outline(c, s){
    const n = s.pts.length;
    // 位置を前後2点でならす（細かいふるえでふちがゆれないように。はしの点はそのまま）
    const P = s.pts.map((p, i) => {
      if (i < 2 || i > n - 3) return p;
      let x = 0, y = 0; for (let k = -2; k <= 2; k++) { x += s.pts[i + k][0]; y += s.pts[i + k][1]; }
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

  function make({ pad, cv, colorOf, onChange, scaleOnResize }){
    const ctx = cv.getContext("2d");
    // 書いている最中の線だけをかく上の板（書き終わったら下の本体にうつす）
    const pv = document.createElement("canvas");
    pv.setAttribute("aria-hidden", "true");
    pv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;touch-action:none;display:block";
    cv.after(pv);
    const pctx = pv.getContext("2d");

    let strokes = [], cur = null, penSeen = false, W = 0, H = 0, dpr = 1, raf = 0;
    const api = { tool: "ink" };
    const inkOf = s => s.mode === "erase" ? "#000" : (colorOf(s.color) || "#000");

    function prep(c, s){
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = s.mode === "erase" ? "destination-out" : "source-over";
      c.strokeStyle = c.fillStyle = inkOf(s);
      c.lineCap = c.lineJoin = "round";
    }
    // 消しゴムは太さ一定なので、ふつうの線でかく
    function eraseSeg(s, a, b){ prep(ctx, s); ctx.lineWidth = ERASE_W; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    function eraseAll(s){
      prep(ctx, s); ctx.lineWidth = ERASE_W; ctx.beginPath(); ctx.moveTo(s.pts[0][0], s.pts[0][1]);
      for (const p of s.pts) ctx.lineTo(p[0], p[1]);
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.01, s.pts[0][1]);
      ctx.stroke();
    }
    function drawOn(c, s){ prep(c, s); if (s.mode === "erase") eraseAll(s); else outline(c, s); c.globalCompositeOperation = "source-over"; }
    function clearPv(){ pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.clearRect(0, 0, pv.width, pv.height); }
    function live(){ raf = 0; clearPv(); if (cur && cur.mode !== "erase") drawOn(pctx, cur); }
    function redraw(){
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, cv.width, cv.height);
      for (const s of strokes) if (s !== cur) drawOn(ctx, s);
      clearPv(); if (cur) live();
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
    // 筆圧はならす（急に太くならない）。ごく近い点（1px 未満）はまとめる
    function add(e){
      const p = raw(e), P = cur.pts, l = P[P.length - 1];
      p[2] = l[2] * 0.8 + p[2] * 0.2;
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 1) { l[2] = p[2]; return false; }
      P.push(p); return true;
    }

    // 手のひら対策（2026-12-28 島田さん共有の記事も参考に）
    //  ① ペンを使ったあとは、指・手のひらのタッチは無視（今まで）
    //  ② ふれた面が大きいタッチは手のひらとして無視：radiusX が 35 より大きい（直径 70 より大きい）
    //     目安：手のひら 40〜70、指 20〜30、Apple Pencil 0（記事の実測）
    //  ③ 手のひらが先についてしまっても、ペンが来たらそのタッチの線は消してペンを優先する
    const PALM_R = 35;
    let palmAt = 0;
    const isPalm = e => e.pointerType === "touch" && (Math.max(e.width || 0, e.height || 0) / 2 > PALM_R || Date.now() - palmAt < 60);
    cv.addEventListener("touchstart", e => {
      for (const t of e.changedTouches) if ((t.radiusX || 0) > PALM_R || (t.radiusY || 0) > PALM_R) palmAt = Date.now();
      if (palmAt && Date.now() - palmAt < 60 && cur && cur.type === "touch") dropCur();
    }, { passive: true, capture: true });
    function dropCur(){
      const i = strokes.indexOf(cur); if (i >= 0) strokes.splice(i, 1);
      try { cv.releasePointerCapture(cur.id); } catch {}
      cur = null; if (raf) { cancelAnimationFrame(raf); raf = 0; }
      redraw();
    }
    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "pen") { penSeen = true; if (cur && cur.type !== "pen") dropCur(); }
      else if (e.pointerType === "touch" && (penSeen || isPalm(e))) return;
      if (cur || e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch {}
      rect = cv.getBoundingClientRect();
      const t = api.tool;
      cur = { id: e.pointerId, type: e.pointerType, mode: t === "eraser" ? "erase" : "pen", color: t, pts: [raw(e)] };
      strokes.push(cur);
      if (cur.mode === "erase") eraseAll(cur); else live();
      onChange && onChange(strokes.length);
    });
    cv.addEventListener("pointermove", e => {
      if (!cur || e.pointerId !== cur.id) return;
      e.preventDefault();
      if (isPalm(e)) return dropCur();   // 書いている途中で面が大きくなった＝手のひら
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of evs.length ? evs : [e]) {
        const a = cur.pts[cur.pts.length - 1];
        if (add(ev) && cur.mode === "erase") eraseSeg(cur, a, cur.pts[cur.pts.length - 1]);
      }
      ctx.globalCompositeOperation = "source-over";
      if (cur.mode !== "erase") live();   // すぐかく（遅れを出さない）
    });
    const end = e => {
      if (!cur || e.pointerId !== cur.id) return;
      if (e.type === "pointerup") add(e);
      const s = cur; cur = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      clearPv();
      if (s.mode !== "erase") drawOn(ctx, s);   // 書き終わった線を本体にうつす（ほかの線はかき直さない）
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
