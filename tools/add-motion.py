#!/usr/bin/env python3
"""控えめな動き（shared/motion.js：数字のカウントアップ・バーの伸び）を過去問ページに入れる（何回実行してもOK）。
mksite.py で作り直したら、ほかの add-*.py のあとに実行 → tools/offline-list.py。
  ・<head> に motion.js（週間模試 shared/weekly.js も、これがあれば動く）
  ・模試の結果（renderMockResult）：点数・得点率・午前/午後・分野ごとの % に data-cu、最後に KQMotion.play
  ・答え合わせの直後に KQMotion.judge（正解＝ふわっと、不正解＝横揺れ1回）：過去問型4ページ＋追加ドリル"""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
V = "1797300000"
p = ROOT / "kakomon" / "index.html"
s = p.read_text(encoding="utf-8")

tag = f'<script src="../shared/motion.js?v={V}"></script>'
s = re.sub(r'<script src="\.\./shared/motion\.js[^"]*"></script>', "", s)
anchor = '<script src="../shared/weekly.js'
assert anchor in s
s = s.replace(anchor, tag + anchor, 1)
s = re.sub(r'shared/weekly\.js\?v=\d+', f'shared/weekly.js?v={V}', s)  # weekly.js にも data-cu を足したので読みこみ直させる


def rep(a, b):
    global s
    if b in s:
        return
    assert s.count(a) == 1, a
    s = s.replace(a, b)


rep('<span class="result-big pc-c" style="${KQPlan.pcAttr(pct)}">${h.score}</span><span class="num">/ ${h.n}点（得点率 ${Math.round(pct * 100)}%）</span>',
    '<span class="result-big pc-c" data-cu style="${KQPlan.pcAttr(pct)}">${h.score}</span><span class="num">/ ${h.n}点（得点率 <span data-cu>${Math.round(pct * 100)}%</span>）</span>')
rep('<div><b class="num">${h.am}<small', '<div><b class="num" data-cu>${h.am}<small')
rep('<div><b class="num">${h.pm}<small', '<div><b class="num" data-cu>${h.pm}<small')
rep('<b class="pc-c num">${Math.round(x.p * 100)}%</b><span class="meter">',
    '<b class="pc-c num" data-cu>${Math.round(x.p * 100)}%</b><span class="meter">')
end = '''${h.wrong.length > 60 ? `<div class="empty">ほか ${h.wrong.length - 60}問（「解き直す」でぜんぶ出ます）</div>` : ""}</div>` : ""}`;
}'''
rep(end, end[:-2] + '\n  if (window.KQMotion) KQMotion.play(box, "mk" + h.id + "-" + h.at);\n}')
p.write_text(s, encoding="utf-8")
print("ok kakomon")


# 答え合わせの小さな動き（項目2）
TAG = f'<script src="../shared/motion.js?v={V}"></script>'
UPD = '<script src="../shared/update.js" defer></script>'


def put_tag(t):
    t = re.sub(r'<script src="\.\./shared/motion\.js[^"]*"></script>', "", t)
    if '<script src="../shared/weekly.js' in t:
        return t.replace('<script src="../shared/weekly.js', TAG + '<script src="../shared/weekly.js', 1)
    assert UPD in t
    return t.replace(UPD, TAG + UPD, 1)


A = "quiz.wk[quiz.i] = weakRecord(q.id, ok, quiz.weak); render();"
for d in ["kakomon", "prep", "chiryo", "chiryo-quiz"]:
    p = ROOT / d / "index.html"
    t = put_tag(p.read_text(encoding="utf-8"))
    if A + " if (window.KQMotion)" not in t:
        assert t.count(A) == 1, d
        t = t.replace(A, A + ' if (window.KQMotion) KQMotion.judge($("#view-quiz"), ok);')
    p.write_text(t, encoding="utf-8")
    print("ok judge", d)
for d in ["kisod", "chiryod", "houka", "yamauchi", "shinohara", "sugiura", "keisoku", "ikou-bunya", "yosou79", "shoken", "mri"]:
    p = ROOT / d / "index.html"
    t = put_tag(p.read_text(encoding="utf-8"))
    m = re.search(r'store\.set\("[a-z-]+res"\+SFX,res\);show\(q,p\);', t)
    assert m, d
    if not t[m.end():].startswith("if(window.KQMotion)"):
        t = t[:m.end()] + 'if(window.KQMotion)KQMotion.judge($("card"),xwOk);' + t[m.end():]
    p.write_text(t, encoding="utf-8")
    print("ok judge", d)


# 問題の切り替え（項目5）
B = "if (quiz.i + 1 < quiz.ids.length) { quiz.i++; quiz.picked = new Set(); quiz.done = false; render(); window.scrollTo(0, 0);"
for d in ["kakomon", "prep", "chiryo", "chiryo-quiz"]:
    p = ROOT / d / "index.html"
    t = p.read_text(encoding="utf-8")
    if B + " if (window.KQMotion)" not in t:
        assert t.count(B) == 1, d
        t = t.replace(B, B + ' if (window.KQMotion) KQMotion.swap($("#sheet"), 1);')
    p.write_text(t, encoding="utf-8")
    print("ok swap", d)
P0 = '$("prev").onclick=()=>{st.pos--;render()};$("next").onclick=()=>{st.pos++;render();'
P1 = '$("prev").onclick=()=>{st.pos--;render();if(window.KQMotion)KQMotion.swap($("card"),-1)};$("next").onclick=()=>{st.pos++;render();if(window.KQMotion)KQMotion.swap($("card"),1);'
for d in ["kisod", "chiryod", "houka", "yamauchi", "shinohara", "sugiura", "keisoku", "ikou-bunya", "yosou79", "shoken", "mri"]:
    p = ROOT / d / "index.html"
    t = p.read_text(encoding="utf-8")
    if P1 not in t:
        assert t.count(P0) == 1, d
        t = t.replace(P0, P1)
    p.write_text(t, encoding="utf-8")
    print("ok swap", d)
