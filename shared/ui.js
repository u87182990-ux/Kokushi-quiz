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
  /* 3) 式の「H_a」「k_TP」「t_max」のような書き方を、下つき文字（Hₐ）で見せる。2026-12-22
        文字のつながりだけを見て、入力欄・スクリプト・コードの中はさわらない */
  var SUB = /(^|[^A-Za-z_\/.:@#%&=?-])([A-Za-zμΔσλτφρθη])_(\{[^}\s]{1,12}\}|[A-Za-z0-9]{1,6}(?:,[a-z]{1,2})?)(?![A-Za-z0-9_])/g;
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, CODE: 1, PRE: 1, SUB: 1, SUP: 1, SELECT: 1, OPTION: 1, SVG: 1, svg: 1 };
  function subs(root) {
    if (!root || !root.ownerDocument && root !== document) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      if (n.nodeValue.indexOf("_") < 0) return NodeFilter.FILTER_REJECT;
      for (var e = n.parentNode; e && e !== document.body; e = e.parentNode) { if (SKIP[e.nodeName] || e.isContentEditable) return NodeFilter.FILTER_REJECT; }
      SUB.lastIndex = 0; return SUB.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    var list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(function (n) {
      var t = n.nodeValue, f = document.createDocumentFragment(), last = 0, m; SUB.lastIndex = 0;
      while ((m = SUB.exec(t))) {
        var start = m.index + m[1].length;
        f.appendChild(document.createTextNode(t.slice(last, start) + m[2]));
        var sb = document.createElement("sub"); sb.className = "u-sub"; sb.textContent = m[3].replace(/^\{|\}$/g, ""); f.appendChild(sb);
        last = start + m[2].length + 1 + m[3].length;
      }
      f.appendChild(document.createTextNode(t.slice(last))); n.parentNode.replaceChild(f, n);
    });
  }
  var subQ = false;
  function subWatch() {
    subs(document.body);
    new MutationObserver(function () { if (subQ) return; subQ = true; requestAnimationFrame(function () { subQ = false; try { subs(document.body); } catch (e) {} }); })
      .observe(document.body, { childList: true, subtree: true });
  }
  function go() { try { acc(); bar(); } catch (e) {} try { subWatch(); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
