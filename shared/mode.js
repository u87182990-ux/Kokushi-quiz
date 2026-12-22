/* 明るさ（ライト／ダーク）はアプリの中で選ぶ（2026-12-22 りょうさん「スマホの設定に連動させず自分で選べるように」）。
   localStorage "kq-mode" = "light"（なし・標準）| "dark" | "auto"（スマホに合わせる）。
   各ページの CSS は @media (prefers-color-scheme: dark) で書いてあるので、その条件を
   ライトなら「当てない」、ダークなら「いつも当てる」に書きかえる（あとから足される style も見張る）。
   夜の色テーマ（palette.js）は KQMode.night=1 にして、昼もダーク。全ページの <head> の最初の方で読む。 */
(function () {
  var KEY = "kq-mode", de = document.documentElement, mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  var osDark = function () { return !!(mq && mq.matches); };
  var M = window.KQMode = {
    night: 0,
    get: function () { try { var m = localStorage.getItem(KEY); return m === "dark" || m === "auto" ? m : "light"; } catch (e) { return "light"; } },
    set: function (m) { try { localStorage.setItem(KEY, m); } catch (e) {} M.apply(); },
    dark: function () { var m = M.get(); return !!M.night || m === "dark" || (m === "auto" && osDark()); },
    apply: function () {
      var d = M.dark(), forced = M.night || M.get() !== "auto";
      if (forced) de.dataset.theme = d ? "dark" : "light"; else delete de.dataset.theme;
      de.style.colorScheme = d ? "dark" : "light";
      fixAll();
    }
  };
  var DQ = /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/i, LQ = /\(\s*prefers-color-scheme\s*:\s*light\s*\)/i;
  function fixRules(rules) {
    if (!rules) return;
    var d = M.dark(), auto = !M.night && M.get() === "auto";
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.media && typeof r.media.mediaText === "string") {
        var ml = r.media, txt = r.__kqm || ml.mediaText;
        if (DQ.test(txt) || LQ.test(txt)) {
          if (!r.__kqm) r.__kqm = txt;
          /* いつも成り立つ条件・いつも成り立たない条件に置きかえる（ほかの条件とつながっていても形がこわれない） */
          var Y = "(min-width: 0px)", N = "(min-width: 1px) and (max-width: 0px)";
          var want = auto ? txt : txt.replace(DQ, d ? Y : N).replace(LQ, d ? N : Y);
          if (ml.mediaText !== want) { try { ml.mediaText = want; } catch (e) {} }
        }
      }
      if (r.cssRules) fixRules(r.cssRules);
    }
  }
  function fixSheet(sh) { try { fixRules(sh.cssRules); } catch (e) {} }
  function fixAll() { var ss = document.styleSheets; for (var i = 0; i < ss.length; i++) fixSheet(ss[i]); }
  /* あとから足される <style>・<link> にも当てる */
  var pend = 0;
  function soon() { if (pend) return; pend = 1; (window.requestAnimationFrame || setTimeout)(function () { pend = 0; fixAll(); }); }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var a = ms[i].addedNodes;
      for (var j = 0; j < a.length; j++) {
        var n = a[j];
        if (n.nodeName === "STYLE") { if (n.sheet) fixSheet(n.sheet); soon(); }
        else if (n.nodeName === "LINK") { n.addEventListener("load", soon); }
      }
      if (ms[i].type === "characterData" || (ms[i].target && ms[i].target.nodeName === "STYLE")) soon();
    }
  }).observe(de, { childList: true, subtree: true, characterData: true });
  document.addEventListener("DOMContentLoaded", fixAll);
  addEventListener("load", fixAll);
  if (mq && mq.addEventListener) mq.addEventListener("change", function () { if (M.get() === "auto") M.apply(); });
  /* ほかのタブで変えたら合わせる */
  addEventListener("storage", function (e) { if (e.key === KEY) M.apply(); });
  M.apply();
})();
