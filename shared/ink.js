// 手書きの線をかく共通部品（計算メモで使う）。2026-12-28〜、2026-12-29 に GoodNotes 寄りへ作り直し
// 方針（島田さん「初期の方が良かった」「GoodNotes の 0.3mm ボールペンの細さ」・2025〜2026 の調査）：
//  ・軽さ優先・ライブラリなし。輪郭をぬる方式（perfect-freehand 型）には戻さない
//  ・ならしは1回だけ：streamline 0.2 相当（新しい点へ 8 割だけ寄せる）。急な角（60度より急）は寄せない
//    ＝丸めない。ペン先（いちばん新しい点）は素の位置にかく。線は lineTo でつなぐだけ（曲線にしない）
//  ・太さは 0.3mm ボールペン相当の 1.3px で固定（筆圧・速さで変えない）
//  ・すぐかく：pointerdown でその場に点、2点目で即 lineTo。requestAnimationFrame を待たず、イベントの
//    中でそのまま「書いている板（wet）」に増分でかく。書き終わったら本体にうつす
//  ・getCoalescedEvents で点を取りこぼさない／getPredictedEvents の予測点は先端の板だけにかく（保存しない）
//  ・desynchronized は「できれば低遅延に」というヒントだけ（Safari は効かないことがある）。dpr は 2 まで
//  ・手のひら：ペン優先（ペン使用後は指を無視・手のひらが先でもペンが来たらペン）、ふれた面が大きい
//    タッチ（radiusX>35）は無視、touch-action:none
//  ・消しゴム2種：部分消し（なぞった所だけ）と線消し（さわった線ごと。移動の軌跡と線の交差で判定）
//  ・戻す／やり直す：線・部分消し・線消し・全部消す、どれも戻せる
// 使い方：const ink = KQInk.make({ pad, cv, colorOf: name => "#000", onChange: st => {} });
//   ink.tool = "ink" | "red" | "blue" | "eraser" | "sweep" ／ ink.undo() ／ ink.redo() ／ ink.clear()（戻せる）
//   ink.reset()（問題がかわった時：履歴ごと消す）／ onChange には { n, canUndo, canRedo } がくる
(() => {
  if (window.KQInk) return;

  const ERASE_W = 26, SWEEP_R = 10, PRED_MAX = 8;
  const PEN_W = 1.3;          // 0.3mm ボールペン相当。固定
  const STREAM = 0.2;         // ならし（streamline）。0＝そのまま、1＝動かない
  const widthOf = s => s.mode === "erase" ? ERASE_W : PEN_W;

  // 線は点を lineTo でつなぐだけ（ならしは点を足す時に1回だけ済んでいる）
  function path(c, P, from){
    const k = Math.max(0, from || 0);
    c.beginPath(); c.moveTo(P[k][0], P[k][1]);
    if (P.length - k === 1) c.lineTo(P[k][0] + 0.01, P[k][1]);   // 点だけ（丸いはしで点になる）
    for (let i = k + 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
    c.stroke();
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
    // 先端の板：いちばん新しい点（素の位置）と予測点だけ。毎回消してかき直す（ここは小さい）
    const tv = pv.cloneNode();
    pv.after(tv);
    // desynchronized は低遅延のヒント（効かないブラウザでもふつうにかける）
    const ctx2 = el => { try { return el.getContext("2d", { desynchronized: true }) || el.getContext("2d"); } catch { return el.getContext("2d"); } };
    const pctx = ctx2(pv), tctx = ctx2(tv);

    let strokes = [], cur = null, penSeen = false, W = 0, H = 0, dpr = 1, pred = [];
    let undoS = [], redoS = [], sweepHit = null;
    // 調べる用の記録（?inkdebug=1 で開くとオン、?inkdebug=0 でオフ）。ペンから来た点をそのまま残し、
    // メモの上に出る「記録をコピー」ボタンでコピーできる（ふだんはオフ・何も残さない）
    let LOG = null;
    try {
      const q = new URLSearchParams(location.search).get("inkdebug");
      if (q === "1") localStorage.setItem("kq-ink-debug", "1"); else if (q === "0") localStorage.removeItem("kq-ink-debug");
      if (localStorage.getItem("kq-ink-debug") === "1") {
        LOG = [["ua", navigator.userAgent, devicePixelRatio, !!window.PointerEvent && "getCoalescedEvents" in PointerEvent.prototype, !!window.PointerEvent && "getPredictedEvents" in PointerEvent.prototype]];
        const bt = document.createElement("button");
        bt.type = "button"; bt.textContent = "記録をコピー";
        bt.style.cssText = "position:absolute;right:8px;bottom:8px;z-index:3;font:inherit;font-size:12px;padding:6px 10px;border-radius:8px;border:1px solid #888;background:#fff;color:#000";
        bt.addEventListener("pointerdown", e => e.stopPropagation());
        bt.addEventListener("click", async e => {
          e.stopPropagation();
          const t = JSON.stringify(LOG);
          try { await navigator.clipboard.writeText(t); bt.textContent = "コピーした（" + Math.round(t.length / 1024) + "KB）"; }
          catch { bt.textContent = "コピーできなかった"; }
        });
        pad.appendChild(bt);
      }
    } catch {}
    const api = { tool: "ink" };
    const inkOf = s => colorOf(s.color) || "#000";
    const changed = () => onChange && onChange({ n: strokes.length, canUndo: undoS.length > 0, canRedo: redoS.length > 0 });
    const push = op => { undoS.push(op); redoS = []; };

    function prep(c){ c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = c.lineJoin = "round"; }
    function eraseLine(c, s, from){
      prep(c); c.globalCompositeOperation = "destination-out"; c.strokeStyle = "#000"; c.lineWidth = ERASE_W;
      path(c, s.pts, from); c.globalCompositeOperation = "source-over";
    }
    function drawOn(c, s, from){
      if (s.mode === "erase") return eraseLine(c, s, from);
      prep(c); c.globalCompositeOperation = "source-over"; c.strokeStyle = inkOf(s); c.lineWidth = PEN_W;
      path(c, s.pts, from);
    }
    const clear = (el, c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height); };
    const clearPv = () => { clear(pv, pctx); clear(tv, tctx); };
    // 先端：最後の確定点 → 素の位置 → 予測点（保存しない）
    function tip(){
      clear(tv, tctx);
      if (!cur || cur.mode !== "pen") return;
      const P = cur.pts, l = P[P.length - 1], T = [l];
      if (cur.raw && (cur.raw[0] !== l[0] || cur.raw[1] !== l[1])) T.push(cur.raw);
      for (const p of pred) T.push(p);
      if (T.length < 2) return;
      prep(tctx); tctx.strokeStyle = inkOf(cur); tctx.lineWidth = PEN_W; path(tctx, T, 0);
    }
    // 書いている線：前にかいた所の続きだけをかく（増分）
    function wet(from){
      if (!cur || cur.mode !== "pen") return;
      const k = from == null ? (cur.drawn || 0) : from, n = cur.pts.length;
      if (from == null && n - 1 <= k) return;
      drawOn(pctx, cur, k); cur.drawn = n - 1;
    }
    function redraw(){
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, cv.width, cv.height);
      for (const s of strokes) if (s !== cur || s.mode === "erase") drawOn(ctx, s);
      clearPv(); if (cur && cur.mode === "pen") { wet(0); tip(); }
      changed();
    }
    function resize(){
      const r = pad.getBoundingClientRect(); if (!r.width || !r.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);   // Retina でもにじまない。3 は重いだけなので 2 まで
      if (scaleOnResize && W && r.width !== W) { const k = r.width / W; for (const s of strokes) for (const p of s.pts) { p[0] *= k; p[1] *= k; } }
      W = r.width; H = r.height;
      cv.width = pv.width = tv.width = Math.round(W * dpr); cv.height = pv.height = tv.height = Math.round(H * dpr); redraw();
    }
    new ResizeObserver(resize).observe(pad);

    let rect = null;
    const raw = e => [e.clientX - rect.left, e.clientY - rect.top, e.pointerType === "pen" ? (e.pressure || 0.5) : 0.5];
    // 点を足す（ならしはここで1回だけ）：新しい点へ 8 割寄せる。急な角は寄せずにそのまま。
    // 0.5px 未満しか動いていない点は使わない。ペン先は cur.raw（素の位置）としてかく
    // ペン先が1点だけとぶ（「ペン先が暴れてジャミジャミ」2026-12-31 りょうさん）のをはじく：
    // 点は1つ待ってから確定する。前の点から SPIKE px 以上とんで、次の点でまた元の近くにもどったら、
    // その1点はとんだ点として捨てる。待っている間もペン先は先端の板に素の位置でかくので遅れは見えない
    const SPIKE = 4;
    function add(e){
      const q = raw(e);
      cur.raw = q;
      if (cur.mode !== "pen") return commit(q);
      const p = cur.pend; cur.pend = q;
      if (!p) return false;
      const b = cur.lastRaw || cur.pts[cur.pts.length - 1];
      const d1 = Math.hypot(p[0] - b[0], p[1] - b[1]), d2 = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // とんだ1点：ふだんの1歩（直前までの点の間かく）の2.5倍以上とんで、次でもどり、前後を結ぶ線から大きく外れている。
      // 本当の折り返し（はね）は、点の間かくがふだんどおりなので消さない
      const lim = Math.max(SPIKE, 2.5 * (cur.step || 0));
      if (d1 > lim && d2 > lim && dPS(p, b, q) > 0.6 * Math.min(d1, d2)) return false;
      cur.step = cur.step == null ? d1 : cur.step * 0.7 + d1 * 0.3;
      return commit(p);
    }
    function commit(q){
      const P = cur.pts, l = P[P.length - 1];
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 0.5) return false;
      cur.lastRaw = q;
      let p = q;
      if (cur.mode === "pen" && P.length > 1) {
        const a = P[P.length - 2], v1x = l[0] - a[0], v1y = l[1] - a[1], v2x = q[0] - l[0], v2y = q[1] - l[1];
        const cos = (v1x * v2x + v1y * v2y) / ((Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)) || 1);
        if (cos >= 0.5) p = [l[0] + (q[0] - l[0]) * (1 - STREAM), l[1] + (q[1] - l[1]) * (1 - STREAM), q[2]];
      }
      P.push(p); return true;
    }
    // 線消し：消しゴムの移動（a→b）と各線の線分が近ければ、その線ごと消す（交差も判定）
    function sweep(a, b){
      let hit = false;
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i]; if (s.mode !== "pen") continue;
        const r = SWEEP_R + widthOf(s) / 2, P = s.pts;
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
      // 前の線がまだ終わっていないまま次の線が来た（pointerup が来なかった）→ 前の線をそこで終わらせる。
      // こうしないと、Apple Pencil は毎回同じ pointerId なので、前の線の終わりと次の線の始まりが
      // 1本につながってしまう（「4」「3、」に余分な線が出ていた。2026-12-29 りょうさんの写真）
      if (cur && (cur.id === e.pointerId || cur.type === e.pointerType)) finish();
      if (cur || e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch {}
      rect = cv.getBoundingClientRect(); pred = [];
      try { const sel = getSelection(); if (sel && sel.rangeCount) sel.removeAllRanges(); } catch {}
      if (LOG) { LOG.push(["d", Math.round(e.timeStamp), e.pointerType, e.pointerId, Math.round(e.width), Math.round(e.clientX - rect.left), Math.round(e.clientY - rect.top), e.pressure]); if (LOG.length > 3000) LOG.splice(0, LOG.length - 3000); }
      begin(e); cur.t = null;   // pointerdown の時刻は使わない（書き始めの点を捨てたり分けたりしない）
    });
    function begin(e){
      const t = api.tool;
      cur = { t: e.timeStamp, id: e.pointerId, type: e.pointerType, mode: t === "eraser" ? "erase" : t === "sweep" ? "sweep" : "pen", color: t, pts: [raw(e)] };
      if (cur.mode === "sweep") { sweepHit = []; sweep(cur.pts[0], cur.pts[0]); }
      else { strokes.push(cur); if (cur.mode === "erase") eraseLine(ctx, cur, 0); else wet(0); }   // 押した瞬間に点をかく
      changed();
    }
    // ペンがいったん離れて、また付いたのに pointerup / pointerdown が来ないことがある（濁点や「、」を
    // すばやく書いた時）。そのままだと前の画とつながるので、ここで画を分ける（2026-12-29 りょうさんの写真）
    //  ・同じまとまりの中で「離れた点（筆圧0）」のあとにまた押した点が来た
    //  ・前の点から 80ms 以上あいて、しかも 6px 以上（書き始めの2点までは分けない）はなれた所から始まった
    const SPLIT_MS = 80, SPLIT_PX = 6;
    function split(ev){
      const id = cur.id;
      finish();
      if (LOG) LOG.push(["split", Math.round(ev.timeStamp)]);
      begin(ev); cur.id = id;
    }
    cv.addEventListener("pointermove", e => {
      if (!cur || e.pointerId !== cur.id) return;
      e.preventDefault();
      if (isPalm(e)) return dropCur();   // 書いている途中で面が大きくなった＝手のひら
      let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      const co = evs.length > 0;   // まとまりの点が来る（とぎれた時間の判定はこの時だけ使う）
      if (!evs.length) evs = [e];
      // 点はとどいた順のまま使う（時間でならべ替え・しぼりこみはしない：Safari の時刻があてにならず、
      // 点が捨てられて「書いたのに書かれない」ことがあった 2026-12-29）。
      if (LOG) LOG.push(["m", Math.round(e.timeStamp), e.pointerType, e.pointerId, evs.length, e.buttons].concat(evs.map(ev => [Math.round(ev.timeStamp * 10) / 10, Math.round((ev.clientX - rect.left) * 10) / 10, Math.round((ev.clientY - rect.top) * 10) / 10, Math.round(ev.pressure * 100) / 100])));
      let lifted = false;
      for (const ev of evs) {
        let gap = cur.t == null ? 0 : ev.timeStamp - cur.t;
        if (!(gap > 0 && gap < 1000)) gap = 0;   // 時刻がおかしい時は「あいた」と見なさない
        cur.t = ev.timeStamp;
        // ペンが画面から離れかけた点（筆圧0・ボタンなし）は線に入れない
        // 「離れた」と見るのはボタンなし（buttons=0）の時だけ。筆圧0だけの点は、付いたまま一瞬0になることが
        // あるので、その点を使わないだけにする（ここで線を終わらせると、その後が書かれなかった）
        if (cur.type === "pen" && ev.buttons === 0) { lifted = true; continue; }
        if (cur.type === "pen" && ev.pressure === 0) continue;
        if (cur.type === "pen" && cur.mode !== "sweep") {
          const l = cur.raw || cur.pts[cur.pts.length - 1], q = raw(ev);   // いちばん新しい素の点とくらべる
          if (lifted || (co && cur.pts.length + (cur.pend ? 1 : 0) > 2 && gap > SPLIT_MS && Math.hypot(q[0] - l[0], q[1] - l[1]) > SPLIT_PX)) { lifted = false; split(ev); continue; }
        }
        const n0 = cur.pts.length;
        if (!add(ev)) continue;
        if (cur.mode === "erase") eraseLine(ctx, cur, n0 - 1);
        else if (cur.mode === "sweep") sweep(cur.pts[n0 - 1], cur.pts[n0]);
      }
      if (lifted && e.buttons === 0) { finish(); return; }   // ペンが離れた（pointerup が来ない時の保険）
      // 予測点（保存しない）。最後の確定点から PRED_MAX px までにおさえる
      pred = [];
      if (cur.mode === "pen" && e.getPredictedEvents) {
        try {
          // 予測は、いまのペン先（素の位置）から PRED_MAX px まで、しかも進んでいる向きと
          // 60度以内の時だけ（向きが合わない予測はペン先が暴れて見えるので使わない）
          const r = cur.raw, P = cur.pts, l = P[P.length - 1];
          const mx = r ? r[0] - l[0] : 0, my = r ? r[1] - l[1] : 0, mv = Math.hypot(mx, my);
          if (r && mv > 0.5 && e.pressure > 0) for (const ev of e.getPredictedEvents()) {
            const p = raw(ev); p[2] = r[2];
            const dx = p[0] - r[0], dy = p[1] - r[1], dd = Math.hypot(dx, dy);
            if (dd > PRED_MAX || (dd > 0.5 && (dx * mx + dy * my) / (dd * mv) < 0.5)) break;
            pred.push(p);
          }
        } catch { pred = []; }
      }
      if (cur.mode === "pen") { wet(); tip(); }   // イベントの中ですぐかく（フレームを待たない）
    });
    const end = e => {
      if (LOG) LOG.push(["u", Math.round(e.timeStamp), e.type, e.pointerType, e.pointerId, cur ? cur.id : null]);
      if (!cur || e.pointerId !== cur.id) return;
      if (e.type === "lostpointercapture" && cur.type !== "pen") return;
      // ペンを離した瞬間（pointerup）の位置は使わない：Apple Pencil では離れたあと（宙に浮いた所）の
      // 位置が来ることがあり、「、」をはらって書くと線が長くのびていた（2026-12-29 りょうさんの写真）
      if (e.type === "pointerup" && cur.type !== "pen") {
        const n0 = cur.pts.length;
        if (add(e)) { if (cur.mode === "erase") eraseLine(ctx, cur, n0 - 1); else if (cur.mode === "sweep") sweep(cur.pts[n0 - 1], cur.pts[n0]); }
      }
      finish();
    };
    function finish(){
      const s = cur; cur = null; pred = [];
      clearPv();
      if (s.mode === "sweep") { if (sweepHit.length) push({ t: "del", items: sweepHit }); sweepHit = null; }
      else {
        // ペン先は素の位置で終わる（ならしで手前に残った分を足す）
        const l = s.pts[s.pts.length - 1], P = s.pts;
        if (s.mode === "pen" && s.raw) {
          // 最後の1点が、それまでと逆の向きに大きくとんでいたら（ペンを離す時のぶれ）使わない
          const a = P.length > 1 ? P[P.length - 2] : null, r = s.raw;
          const vx = l[0] - (a ? a[0] : l[0]), vy = l[1] - (a ? a[1] : l[1]), wx = r[0] - l[0], wy = r[1] - l[1];
          const d = Math.hypot(wx, wy), cos = (vx * wx + vy * wy) / ((Math.hypot(vx, vy) * d) || 1);
          const jump = P.length > 3 && d > SPIKE && cos < 0;
          if (!jump && d >= 0.3) P.push(r);
        }
        delete s.raw; delete s.drawn; delete s.t; delete s.pend; delete s.lastRaw; delete s.step;
        if (s.mode === "pen") drawOn(ctx, s); push({ t: "add", s });
      }   // 確定した点だけで本体にかく
      changed();
    }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end); cv.addEventListener("lostpointercapture", end);
    cv.addEventListener("touchstart", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    cv.addEventListener("contextmenu", e => e.preventDefault());
    // 書いている間は、ページの文字が選択されないようにする（手のひら・ペンが枠の外に出ても）
    document.addEventListener("selectstart", e => { if (cur) e.preventDefault(); });
    pad.style.webkitUserSelect = pad.style.userSelect = "none"; pad.style.webkitTouchCallout = "none";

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

  // 横にならべた計算メモ（sticky）の高さを、見えている所に合わせる（2026-12-30 ももかさんの写真）。
  // 高さが「画面の高さ」で固定だったので、メモが画面のとちゅうから始まると、下半分以上が画面の外に
  // はみ出して書けなかった。メモの上の位置から画面の下までを高さにする（最低 280px・最大 900px）
  function fit(box){
    if (!box || box._kqFit) return; box._kqFit = true;
    let q = 0;
    const run = () => {
      q = 0;
      const pad = box.querySelector(".kqm-pad,.memo-pad");
      if (getComputedStyle(box).position !== "sticky") { if (box.style.height) box.style.height = ""; if (pad) pad.style.minHeight = ""; return; }
      const top = Math.max(12, box.getBoundingClientRect().top);
      const h = Math.round(Math.max(280, Math.min(900, innerHeight - top - 12))) + "px";
      if (pad) pad.style.minHeight = "160px";   // 枠の高さに合わせて書く所もちぢめる（はみ出さない）
      if (box.style.height !== h) box.style.height = h;
    };
    const ask = () => { if (!q) q = requestAnimationFrame(run); };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    new MutationObserver(ask).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    new ResizeObserver(ask).observe(document.body);
    ask();
  }

  window.KQInk = { make, fit };
})();
