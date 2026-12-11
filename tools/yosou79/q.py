# 第79回 予想問題の共通ヘルパー
# Q(番号, 項目, 形式, 問題, 選択肢, 正解(1始まり), ポイント, 選択肢ごとの説明, calc=計算手順, trap=ひっかけ, kk=78回の似た問題, tip=(手順リスト, 覚え方, ひっかけ))
ALL = []
GRP = None
def group(name):
    global GRP; GRP = name
def Q(id, cat, typ, q, o, a, p, c, calc=None, trap=None, kk=None, tip=None):
    a = [a] if isinstance(a, int) else list(a)
    assert len(o) == 5 and len(c) == 5, id
    ALL.append(dict(id=id, grp=GRP, cat=cat, typ=typ, q=q, o=o, a=[x-1 for x in a], p=p, c=c, calc=calc, trap=trap, kk=kk, tip=tip))
