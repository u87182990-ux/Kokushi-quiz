/* 💡 こう解く（2026-12-06）
   追加ドリルの解説の下に「解き方の手順・語呂・ひっかけ」を出す。
   データは各ドリルの tips.js（window.KQTIPS = {問題ID: {s:[手順], g:語呂, t:ひっかけ}}）。
   tips.js は tools/build-drill-tips.py が tools/tips/<ドリル>.json と過去問の kakomon/tips.json（同じ問題）から作る。 */
(function () {
  const st = document.createElement("style");
  st.textContent = ".kq-tip{margin-top:4px;padding-top:10px;border-top:1px solid var(--rule,var(--line));display:flex;flex-direction:column;gap:8px}"
    + ".exp .kq-tip ol{margin:0;padding:0;list-style:none;display:grid;gap:4px;counter-reset:tp}"
    + ".exp .kq-tip ol li{display:grid;grid-template-columns:1.6em 1fr;gap:4px;padding:0;border:0;counter-increment:tp}"
    + ".exp .kq-tip ol li::before{content:counter(tp);font-weight:700;color:var(--accent,var(--red))}"
    + ".exp .kq-tip .tip-x{display:block;font-size:.92em;margin:0}"
    + ".exp .kq-tip .tip-x b{font-size:.85em;color:var(--sub,var(--muted));margin-right:4px;font-weight:700}";
  document.head.appendChild(st);
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  window.KQTip = {
    // kind: "d"＝追加ドリル（見出しは h3）、"c"＝治療ドリル・治療クイズ（見出しは .exp-h）
    h(id, kind) {
      const T = window.KQTIPS, t = T && T[id];
      if (!t || !t.s) return "";
      const head = kind === "c" ? `<div class="exp-h">💡 こう解く</div>` : `<h3>💡 こう解く</h3>`;
      return `<div class="kq-tip">${head}<ol>${t.s.map(x => `<li><span>${esc(x)}</span></li>`).join("")}</ol>`
        + (t.g ? `<p class="tip-x"><b>🎵 語呂</b>${esc(t.g)}</p>` : "")
        + (t.t ? `<p class="tip-x"><b>⚠ ひっかけ</b>${esc(t.t)}</p>` : "") + `</div>`;
    }
  };
})();
