/* 控えめな動き（数字のカウントアップ・バーの伸び）
   使い方：結果の画面を innerHTML で作ったあとに KQMotion.play(box, 結果ごとの目印)
     ・数字：<b data-cu>72</b> のように data-cu をつけた要素。中の整数（後ろの % はそのまま）を 0 → 最終値まで数える
     ・バー：.pc-bg（正答率の色つきバー）と .mk-line i。width 0 → 本来の幅まで伸ばす
     ・スタッガー：模試の分野の行（.mk-f）、週間レポートのカード（.wk-card）と行（.wk-frow）が 40ms ずつずれて出る
   画面に入ったときに1回だけ動く（下のほうは、スクロールして見えたときに動く）。
   HTML には最初から最終値が入っているので、動かない端末でも数字は正しい。
   KQMotion.judge(box, ok)：答え合わせの直後に1回だけ。色とラベル（正解＝緑「正解」／誤答＝赤「あなたの回答」）は変えない
     ・正解：正解の選択肢が、ごく小さく（98%→100%）ふわっと出る 0.2秒
     ・不正解：自分の誤答の選択肢が、横に1回だけ小さく揺れる 0.24秒（弾まない）
   KQMotion.swap(box, dir)：「次へ」(dir=1)／「前へ」(dir=-1) で問題が切りかわったとき 0.18秒のフェード＋スライド
   「視差効果を減らす」（prefers-reduced-motion）の端末では何もしない。新しいライブラリなし。 */
(function () {
  "use strict";
  var DUR = 800;                                  // 0.6〜0.9秒の真ん中
  var EASE = "cubic-bezier(0.25, 1, 0.5, 1)";     // ease-out（弾まない）
  var ease = function (t) { return 1 - Math.pow(1 - t, 4); }; // 上と同じ形（数字用）

  function reduced() {
    return !window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function count(el, delay) {
    var tn = null;                                 // 最初の数字の文字ノード（<small> などは触らない）
    for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && /\d/.test(c.nodeValue)) { tn = c; break; }
    if (!tn) return;
    var m = tn.nodeValue.match(/^(\D*)(\d+)(.*)$/);
    if (!m) return;
    var pre = m[1], to = +m[2], post = m[3];
    if (!to) return;
    var t0 = 0;
    tn.nodeValue = pre + "0" + post;
    function step(now) {
      if (!t0) t0 = now + (delay || 0);
      var t = Math.max(0, Math.min(1, (now - t0) / DUR));
      tn.nodeValue = pre + (t < 1 ? Math.round(to * ease(t)) : to) + post; // 最後は必ず最終値
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function grow(el, delay) {
    var w = el.style.width;
    if (!w || parseFloat(w) <= 0 || !el.animate) return;
    el.animate([{ width: "0%" }, { width: w }], { duration: DUR, easing: EASE, delay: delay || 0, fill: "backwards" });
  }

  function start(el, delay) {
    if (el.hasAttribute("data-cu")) count(el, delay); else grow(el, delay);
  }

  // スタッガー：カードや分野の行が 40ms ずつずれて、ふわっと出る（0.2秒・下から4px）
  var UNIT = ".mk-f, .wk-card, .wk-frow", STEP = 40, IN = 200;
  function appear(el, delay) {
    el.style.opacity = "";
    if (!el.animate) return;
    el.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: IN, easing: EASE, delay: delay, fill: "backwards" });
  }

  var done = {};
  // key：同じ結果を描き直したとき（同期などで）にもう一度動かさないための目印
  function play(root, key) {
    if (!root || reduced()) return;
    if (key != null) { if (done[key]) return; done[key] = 1; }
    var units = [].slice.call(root.querySelectorAll(UNIT));
    var els = [].slice.call(root.querySelectorAll("[data-cu], .pc-bg, .mk-line i"));
    if (!("IntersectionObserver" in window)) { els.forEach(function (el) { start(el, 0); }); return; }
    // 行・カードの中の数字とバーは、その行が出るのと同時に動かす
    var kids = new Map(), solo = [];
    els.forEach(function (el) {
      var u = el.closest(UNIT);
      if (u && root.contains(u)) { if (!kids.has(u)) kids.set(u, []); kids.get(u).push(el); } else solo.push(el);
    });
    units.forEach(function (u) { u.style.opacity = "0"; });  // 出る前にちらっと見えないように
    var io = new IntersectionObserver(function (ents) {
      var k = 0;
      ents.filter(function (e) { return e.isIntersecting; })
        .sort(function (a, b) { return a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1; })
        .forEach(function (e) {
          var el = e.target; io.unobserve(el);
          if (kids.has(el) || units.indexOf(el) >= 0) {
            var d = Math.min(k++, 12) * STEP;            // 一度に見えた分だけ順番に（最大0.5秒まで）
            appear(el, d);
            (kids.get(el) || []).forEach(function (c) { start(c, d); });
          } else start(el, 0);
        });
    }, { threshold: 0.1 });
    units.forEach(function (u) { io.observe(u); });
    solo.forEach(function (el) { io.observe(el); });
  }

  var FB = 200, FB_EASE = "cubic-bezier(0.25, 1, 0.5, 1)";
  function judge(root, ok) {
    if (!root || reduced()) return;
    var els = root.querySelectorAll(ok ? ".choice.correct, .opt.correct" : ".choice.wrongpick, .opt.wrong");
    els.forEach(function (el) {
      if (!el.animate) return;
      if (ok) el.animate([{ transform: "scale(.98)", opacity: .6 }, { transform: "none", opacity: 1 }], { duration: FB, easing: FB_EASE });
      else el.animate([{ transform: "none" }, { transform: "translateX(-4px)", offset: .25 }, { transform: "translateX(4px)", offset: .6 }, { transform: "none" }], { duration: 240, easing: "ease-out" });
    });
  }

  // 問題の切り替え：「次へ」で新しい問題が右から8pxすべりながら出る（0.18秒）。「前へ」は左から
  function swap(el, dir) {
    if (!el || !el.animate || reduced()) return;
    el.animate([{ opacity: 0, transform: "translateX(" + (dir < 0 ? -8 : 8) + "px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: EASE });
  }

  window.KQMotion = { play: play, judge: judge, swap: swap };
})();
