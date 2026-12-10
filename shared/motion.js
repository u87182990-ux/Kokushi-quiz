/* 控えめな動き（数字のカウントアップ・バーの伸び）
   使い方：結果の画面を innerHTML で作ったあとに KQMotion.play(box, 結果ごとの目印)
     ・数字：<b data-cu>72</b> のように data-cu をつけた要素。中の整数（後ろの % はそのまま）を 0 → 最終値まで数える
     ・バー：.pc-bg（正答率の色つきバー）と .mk-line i。width 0 → 本来の幅まで伸ばす
   画面に入ったときに1回だけ動く（下のほうは、スクロールして見えたときに動く）。
   HTML には最初から最終値が入っているので、動かない端末でも数字は正しい。
   「視差効果を減らす」（prefers-reduced-motion）の端末では何もしない。新しいライブラリなし。 */
(function () {
  "use strict";
  var DUR = 800;                                  // 0.6〜0.9秒の真ん中
  var EASE = "cubic-bezier(0.25, 1, 0.5, 1)";     // ease-out（弾まない）
  var ease = function (t) { return 1 - Math.pow(1 - t, 4); }; // 上と同じ形（数字用）

  function reduced() {
    return !window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function count(el) {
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
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / DUR);
      tn.nodeValue = pre + (t < 1 ? Math.round(to * ease(t)) : to) + post; // 最後は必ず最終値
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function grow(el) {
    var w = el.style.width;
    if (!w || parseFloat(w) <= 0 || !el.animate) return;
    el.animate([{ width: "0%" }, { width: w }], { duration: DUR, easing: EASE });
  }

  function start(el) {
    if (el.hasAttribute("data-cu")) count(el); else grow(el);
  }

  var done = {};
  // key：同じ結果を描き直したとき（同期などで）にもう一度動かさないための目印
  function play(root, key) {
    if (!root || reduced()) return;
    if (key != null) { if (done[key]) return; done[key] = 1; }
    var els = root.querySelectorAll("[data-cu], .pc-bg, .mk-line i");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) { els.forEach(start); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        start(e.target);
      });
    }, { threshold: 0.1 });
    els.forEach(function (el) { io.observe(el); });
  }

  window.KQMotion = { play: play };
})();
