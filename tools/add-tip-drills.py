# 追加ドリル（res形式8つ＋治療ドリル・治療クイズ）に「💡 こう解く」を出す（2026-12-06）
#   ・../shared/tip.js と tips.js を読みこみ、解説の中（解説文のすぐ下）に KQTip.h(q.id) を差しこむ
#   ・目印 /*tip*/。ページを作り直したら再実行。tips.js は tools/build-drill-tips.py で作る
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = ["kisod", "chiryod", "houka", "keisoku", "yamauchi", "shinohara", "sugiura", "ikou-bunya", "yosou79", "shoken", "mri"]
CQ = ["chiryo", "chiryo-quiz"]
TAG = '<script src="../shared/tip.js?v=1796700000"></script><script src="tips.js?v=1796700000"></script>'


def rep(s, a, b):
    assert s.count(a) == 1, (a[:60], s.count(a))
    return s.replace(a, b)


for d in RES + CQ:
    P = os.path.join(ROOT, d, "index.html")
    s = open(P, encoding="utf-8").read()
    if "/*tip*/" in s:
        print(d, "もう入っています"); continue
    if d in RES:
        s = rep(s, '<script src="data.js', TAG + '<script src="data.js')
        s = rep(s, "${q.e}", "${q.e}${/*tip*/KQTip.h(q.id)}")
    else:
        s = rep(s, '<script src="../shared/srs.js', TAG + '<script src="../shared/srs.js')
        s = rep(s, "<ul>${rows}</ul></div>`;", "<ul>${rows}</ul>${/*tip*/KQTip.h(q.id,\"c\")}</div>`;")
    open(P, "w", encoding="utf-8").write(s)
    print(d, "入れました")
