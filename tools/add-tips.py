# 過去問（kakomon）の解説の下に「💡 こう解く」を出す（2026-12-06）
#   kakomon/tips.json … 問題ID → { "s": [解き方の手順…], "g": "語呂合わせ（なければ省略）", "t": "ひっかけ（なければ省略）" }
#   ・解説とは別に「どこを見て、どう選択肢を消したか」を短く書く。数字・正誤は解説（questions.json の exp）と合わせる
#   ・ふつうの解答画面と、苦手リストの「解説だけ見る」の両方で、解説の箱の一番下に出る（expHtml の中）
#   ・tips.json がない・その問題がないときは何も出さない
# 使い方: python3 tools/add-tips.py   （tips.json を変えたら、あとで tools/offline-list.py も）
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "kakomon/index.html")
s = open(P, encoding="utf-8").read()
if "/*tip*/" in s:
    print("index.html: もう入っています"); raise SystemExit


def rep(s, a, b):
    assert s.count(a) == 1, (a[:80], s.count(a))
    return s.replace(a, b)


CSS = """/*tip*/
.tip{margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
.tip ol{margin:0;padding:0;list-style:none;display:grid;gap:4px;counter-reset:tp}
.tip ol li{display:grid;grid-template-columns:1.6em 1fr;gap:4px;padding:0;border:0;counter-increment:tp}
.tip ol li::before{content:counter(tp);font-family:var(--f-mono);font-weight:700;color:var(--accent)}
.tip .tip-x{display:block;margin-top:8px;font-size:14px}
.tip .tip-x b{font-size:12.5px;color:var(--sub);margin-right:4px}
"""
s = rep(s, ".exp{margin-top:12px;", CSS + ".exp{margin-top:12px;")

JS = """/*tip*/
let TIPS = null;
fetch("tips.json").then(r => r.ok ? r.json() : null).then(d => { if (d) { TIPS = d; if (view === "quiz" && quiz && quiz.done) renderQuiz(); else if (view === "read" && rd && rd.open) renderRead(); } }).catch(() => {});
function tipHtml(q){
  const t = TIPS && TIPS[q.id]; if (!t || !t.s) return "";
  return `<div class="tip"><div class="exp-h">💡 こう解く</div><ol>${t.s.map(x => `<li><span>${fmt(x)}</span></li>`).join("")}</ol>`
    + (t.g ? `<span class="tip-x"><b>🎵 語呂</b>${fmt(t.g)}</span>` : "")
    + (t.t ? `<span class="tip-x"><b>⚠ ひっかけ</b>${fmt(t.t)}</span>` : "") + `</div>`;
}
function expHtml(q){"""
s = rep(s, "function expHtml(q){", JS)
s = rep(s, "<ul>${rows}</ul></div>`;", "<ul>${rows}</ul>${tipHtml(q)}</div>`;")
open(P, "w", encoding="utf-8").write(s)
print("index.html: 入れました")
