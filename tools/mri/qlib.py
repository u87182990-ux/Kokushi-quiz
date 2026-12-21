# MRI完全対策ドリルの問題を書くための道具（2026-12-21）
# add(...) の o は「正解を先頭に」書く（na=2 なら先頭2つが正解）。x は o と同じ順の選択肢ごとの解説。
# lv: 1=基本 2=標準 3=★むずかしい。ref: 原理ページ genri.html のアンカー
Q = []
def add(id, g, cat, q, o, x, p, lv=2, na=1, ref="", easy="", trap="", steps=None, tip=None, svg="", typ="知識"):
    assert len(o) == len(x) == 5, (id, len(o), len(x))
    Q.append(dict(id=id, grp=g, cat=cat, q=q, o=o, x=x, p=p, lv=lv, na=na, ref=ref, easy=easy, trap=trap,
                  steps=steps or [], tip=tip or {}, svg=svg, typ=typ))
