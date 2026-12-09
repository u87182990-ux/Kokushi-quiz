#!/usr/bin/env python3
"""追加ドリルでまちがえた問題を、過去問と同じ苦手リスト（間隔反復）に入れる（2026-12-03）。何回実行してもOK。
しくみは shared/xweak.js（KQXW）。
・res 形式の追加ドリル8つ：まちがえると苦手リストへ、?start=weak で今日の復習、答えたあとにステージのひとこと
・kakomon：苦手リスト画面に「追加ドリルの苦手」、今日の復習のあとに追加ドリルの復習へつなぐ
kakomon を mksite.py で作り直したときは add-srs.py のあとに実行し、最後に tools/offline-list.py。
"""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
V = "1796500000"
MARK = "/*xw*/"
DRILLS = ["sugiura", "shinohara", "yamauchi", "keisoku", "houka", "kisod", "chiryod"]
TAG = f'<script src="../shared/srs.js?v=1796600000"></script><script src="../shared/xweak.js?v={V}"></script>'


def edit(p, fn):
    s = p.read_text(encoding="utf-8")
    if MARK in s:
        print(p, "もう入っています"); return

    def rep(a, b, rx=False):
        nonlocal s
        if rx:
            n = len(re.findall(a, s))
            assert n == 1, (str(p), a[:80], n)
            s = re.sub(a, lambda m: m.expand(b), s, count=1)
        else:
            assert s.count(a) == 1, (str(p), a[:80], s.count(a))
            s = s.replace(a, b, 1)
    fn(rep)
    p.write_text(s, encoding="utf-8")
    print(p, "OK")


def drill(d):
    def fn(rep):
        rep(r'(<script src="data\.js\?v=\d+"></script>)', TAG + r"\1", rx=True)
        rep('const SFX = KQS ? "@" + KQS.nick.toLowerCase() : "";',
            f'const SFX = KQS ? "@" + KQS.nick.toLowerCase() : "";\n{MARK}const XW = KQXW.mount("{d}", SFX);   // 苦手リスト（shared/xweak.js）')
        rep("  if(st.wrong) list = list.filter(q=>res[q.id]&&!res[q.id].ok);\n",
            f"  if(st.wrong) list = list.filter(q=>res[q.id]&&!res[q.id].ok);\n  {MARK}if(XW.on){{ list = XW.pick(Q); if(!XW.started){{ XW.started=1; st.pos=0; st.shuffle=false; }} }}   // 今日の苦手の復習（はじめから・並びは固定）\n")
        rep(r'store\.set\("([a-z]+)-st"\+SFX,st\);stats\(\);dots\(\);',
            MARK + r'if(!XW.on)store.set("\1-st"+SFX,st);stats();dots();', rx=True)
        rep("  if(!order.length){c.innerHTML=", f"  if(!order.length){{{MARK}if(XW.empty(c))return;c.innerHTML=")
        rep(r"\n  if\(r\) show\(", "\n  if(r&&" + MARK + "XW.showOld(q.id,st.wrong)) show(", rx=True)
        rep('$("wrongBtn").onclick=()=>{st.wrong=!st.wrong;', '$("wrongBtn").onclick=()=>{st.wrong=!st.wrong;' + MARK + 'XW.fresh();')
        rep(r"  if\(window\.KQStats\) KQStats\.hit\(([^\n]*)\);\n",
            r"  const xwOk=\1;" + MARK + r"\n  if(window.KQStats) KQStats.hit(xwOk);\n", rx=True)
        rep(r'(\n  store\.set\("[a-z]+-res"\+SFX,res\);show\(q,(?:p|i)\);stats\(\);dots\(\);)',
            r'\1' + MARK + 'XW.hit(q.id,xwOk,$("after"));', rx=True)
        rep(r'(  res=\{\};store\.set\("[a-z]+-res"\+SFX,res\);)', r'\1' + MARK + "XW.reset();", rx=True)
    edit(ROOT / d / "index.html", fn)


def kakomon():
    SX = '(KQS ? "@" + KQS.nick.toLowerCase() : "")'

    def fn(rep):
        rep(r'(<script src="\.\./shared/srs\.js\?v=\d+"></script>)', r'\1' + f'<script src="../shared/xweak.js?v={V}"></script>', rx=True)
        rep('<div class="row" style="margin-bottom:8px"><button class="btn primary" id="weak-today">今日の復習を解く</button></div>',
            '<div class="row" style="margin-bottom:8px"><button class="btn primary" id="weak-today">今日の復習を解く</button></div>\n      <div id="xw-box" hidden></div>')
        # 苦手リスト画面：追加ドリルの苦手もいっしょに。過去問の今日の分がなくても、追加ドリルがあれば押せる
        rep('    $("#weak-today").disabled = !tv.ids.length; $("#weak-today").textContent = tv.ids.length ? `今日の復習を解く（${tv.ids.length}問）` : "今日の復習はおわり";',
            f'    {MARK}const xw = window.KQXW ? KQXW.extras({SX}) : {{ due: 0 }}; if (window.KQXW) KQXW.paintBox($("#xw-box"), {SX});\n'
            '    $("#weak-today").disabled = !tv.ids.length && !xw.due; $("#weak-today").textContent = tv.ids.length ? `今日の復習を解く（${tv.ids.length}問${xw.due ? `＋追加ドリル${xw.due}問` : ""}）` : xw.due ? `追加ドリルの今日の復習を解く（${xw.due}問）` : "今日の復習はおわり";')
        rep('  { const rn = todayRv(false).ids.length; $("#go-weak").disabled = !rn; $("#go-weak").textContent = rn ? `今日の苦手の復習（${rn}問）` : `今日の苦手の復習はおわり（苦手リスト${wn}問）`; }',
            f'  {{ const rn = todayRv(false).ids.length, xn = {MARK}window.KQXW ? KQXW.extras({SX}).due : 0; $("#go-weak").disabled = !rn && !xn; $("#go-weak").textContent = rn ? `今日の苦手の復習（${{rn}}問${{xn ? `＋追加ドリル${{xn}}問` : ""}}）` : xn ? `今日の苦手の復習（追加ドリル${{xn}}問）` : `今日の苦手の復習はおわり（苦手リスト${{wn}}問）`; }}')
        # 過去問の今日の分がないときは、追加ドリルの今日の復習へ
        rep("  if (!t.ids.length) { const n = KQSrs.nextDue(weak);",
            f"  if (!t.ids.length) {{ {MARK}const xq = window.KQXW ? KQXW.queue({SX}, \"kakomon\") : []; if (xq.length) {{ location.href = \"../\" + xq[0].id + \"/?start=weak\"; return; }}\n    const n = KQSrs.nextDue(weak);")
        # 今日の復習の結果：つづきの追加ドリルへ
        rep('      <button class="btn" id="r-home">ホームへ</button>\n    </div>',
            f'      <button class="btn" id="r-home">ホームへ</button>\n    </div>\n    ${{{MARK}quiz.weak && window.KQXW && KQXW.queue({SX}, "kakomon").length ? `<div class="row" style="margin-bottom:12px;align-items:center">${{KQXW.nextHTML({SX}, "kakomon")}}</div>` : ""}}')
    edit(ROOT / "kakomon" / "index.html", fn)


for d in DRILLS:
    drill(d)
kakomon()
