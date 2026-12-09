#!/usr/bin/env python3
"""控えめな動き（shared/motion.js：数字のカウントアップ・バーの伸び）を過去問ページに入れる（何回実行してもOK）。
mksite.py で作り直したら、ほかの add-*.py のあとに実行 → tools/offline-list.py。
  ・<head> に motion.js（週間模試 shared/weekly.js も、これがあれば動く）
  ・模試の結果（renderMockResult）：点数・得点率・午前/午後・分野ごとの % に data-cu、最後に KQMotion.play"""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
V = "1797000000"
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
