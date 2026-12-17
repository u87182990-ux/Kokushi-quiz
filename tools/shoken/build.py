# 初見殺しドリルを作る: python3 tools/shoken/build.py → node tools/build-drill-tips.js → python3 tools/offline-list.py
import json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from questions import Q
from kiso import K
GRPS = []
out, tips = [], {}
for q in Q:
    na = q.get("na", 1); o = q["o"]; idx = list(range(len(o)))
    random.Random(q["id"]).shuffle(idx)
    opts = [o[i] for i in idx]; a = sorted(idx.index(i) for i in range(na))
    if q["grp"] not in GRPS: GRPS.append(q["grp"])
    d = {"id": q["id"], "grp": q["grp"], "cat": q["cat"], "src": "オリジナル", "typ": q["typ"], "q": q["q"], "o": opts, "a": a, "e": q["e"]}
    if q.get("svg"): d["svg"] = q["svg"]
    out.append(d); tips[q["id"]] = q["tip"]
ids = [q["id"] for q in out]; assert len(ids) == len(set(ids))
js = "// 医用画像情報学「初見殺し」ドリル（tools/shoken/build.py で作成。直接いじらない）。a は正解の番号（0始まり）\n"
js += "window.QUIZ_GRPS = " + json.dumps(GRPS, ensure_ascii=False) + ";\nwindow.QUIZ = " + json.dumps(out, ensure_ascii=False) + ";\n"
os.makedirs(os.path.join(ROOT, "shoken"), exist_ok=True)
open(os.path.join(ROOT, "shoken/data.js"), "w", encoding="utf-8").write(js)
open(os.path.join(ROOT, "shoken/kiso.js"), "w", encoding="utf-8").write("// 解く前の基礎（tools/shoken/kiso.py で作成。直接いじらない）\nwindow.SHOKEN_KISO = " + json.dumps(K, ensure_ascii=False) + ";\n")
open(os.path.join(ROOT, "tools/tips/shoken.json"), "w", encoding="utf-8").write(json.dumps(tips, ensure_ascii=False))
from collections import Counter
print(len(out), "問", Counter(q["grp"] for q in out), Counter(q["typ"] for q in out), Counter(tuple(q["a"]) for q in out))
