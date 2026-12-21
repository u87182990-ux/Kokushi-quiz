/* 共通の部品づけ（2026-12-22 全体刷新）。shared/ui.css とセット。
   1) ページ上の長い説明文 → 「このドリルについて」アコーディオン（ふだん閉じる）
   2) 出題パネルの数字（出題・解答・正解）の下に、解いた割合のプログレスバー */
(function () {
  function acc() {
    var h = document.querySelector(".wrap>header"); if (!h || h.querySelector(".u-acc")) return;
    var ps = [].filter.call(h.children, function (e) { return e.tagName === "P" && !e.querySelector("a.btn") && e.textContent.trim().length > 40; });
    if (!ps.length) return;
    var d = document.createElement("details"); d.className = "u-acc";
    d.innerHTML = "<summary>このドリルについて</summary>";
    var body = document.createElement("div"); body.className = "u-acc-body"; d.appendChild(body);
    ps[0].before(d); ps.forEach(function (p) { body.appendChild(p); });
  }
  function bar() {
    var st = document.querySelector(".panel .stats"), t = document.getElementById("sTotal"), dn = document.getElementById("sDone");
    if (!st || !t || !dn || document.querySelector(".u-prog")) return;
    var w = document.createElement("div"); w.className = "u-prog"; w.setAttribute("role", "progressbar"); w.setAttribute("aria-label", "解いた割合");
    w.innerHTML = "<i></i>"; st.after(w);
    var up = function () { var a = +dn.textContent || 0, b = +t.textContent || 0, p = b ? Math.min(100, Math.round(a / b * 100)) : 0; w.firstChild.style.width = p + "%"; w.setAttribute("aria-valuenow", p); };
    up(); new MutationObserver(up).observe(st, { childList: true, subtree: true, characterData: true });
  }
  function go() { try { acc(); bar(); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
