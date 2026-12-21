# MRI完全対策ドリルを作る: python3 tools/mri/build.py → node tools/build-drill-tips.js → python3 tools/offline-list.py
#   オリジナル・模試の復習（q*.py）＋ 過去問の MRI（kakomon/themes.json の "MRI"）をまとめて mri/data.js にする
import json, os, random, re, sys, html
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from qlib import Q
import q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, q11, q12, q13, q14, qc, qi, qi2, qm  # noqa: F401（add() で Q に入る）
# 「💡 こう解く」の手順＝おれならこう考える（気づく→思い出す→切る→答え）。語呂・ひっかけは q*.py の tip をそのまま使う
import kangae1, kangae2, kangae3, kangae4, kangae5
import figs
KANGAE = {**kangae1.K, **kangae2.K, **kangae3.K, **kangae4.K, **kangae5.K}

ORDER = ["原理・緩和", "TR・TE・コントラスト", "パルス系列", "空間エンコード・k空間", "SNR・撮像パラメータ", "高速撮像",
         "脂肪抑制", "アーチファクト", "装置・コイル・品質管理", "安全・SAR・造影剤", "拡散・灌流・機能", "MRA・血流",
         "臨床：信号と部位別", "臨床のはやり", "模試の復習",
         "委員長：久保田先生（乳腺MRI）", "副委員長：赤羽先生（AI再構成・動き補正）",
         "委員：橋本先生（圧縮センシング・再構成）", "委員：山本憲先生（CS臨床・超高磁場・グリンパ）",
         "委員：佐藤英介先生（標準化・ファントム・DTI）", "委員：吉浦先生（拡散・CEST・多核）", "委員：鹿戸先生（神経・頭頸部）",
         "委員：丹羽先生（小児・新生児・温度）", "委員：高津先生（筋肉の拡散・T2）", "委員：多湖・白川・高橋康幸・児玉先生（DTI・fMRI・PET/MRI）",
         "画像・解剖（過去問）"]

def each(opts, x, ans):
    li = []
    for i, (o, t) in enumerate(zip(opts, x)):
        a = i in ans
        t = re.sub(r"^×\s*", "", t)
        t = re.sub(r"^○\s*", "（文は正しい）", t)
        li.append(f'<li class="{"ans" if a else ""}"><span class="mk">{"○" if a else "×"}</span> <b class="ot">{o}</b>：{t}</li>')
    return '<h4>選択肢ごとに</h4><ol class="each">' + "".join(li) + "</ol>"

out, tips = [], {}
for q in Q:
    na = q["na"]; o = q["o"]; idx = list(range(5))
    random.Random(q["id"]).shuffle(idx)
    opts = [o[i] for i in idx]; xs = [q["x"][i] for i in idx]; a = sorted(idx.index(i) for i in range(na))
    e = f'<p><b>ポイント：</b>{q["p"]}</p>'
    if q["id"] in figs.QFIG: e += figs.fig(figs.QFIG[q["id"]])
    if q["steps"]:
        e += '<h4>計算の流れ</h4><ol class="steps">' + "".join(f"<li>{s}</li>" for s in q["steps"]) + "</ol>"
    if q["easy"]:
        e += f'<p class="tip">🔰 <b>やさしく言うと：</b>{q["easy"]}</p>'
    e += each(opts, xs, a)
    if q["trap"]:
        e += f'<p class="trap">⚠ <b>ひっかけ：</b>{q["trap"]}</p>'
    if q["ref"]:
        e += f'<p class="kref"><a href="genri.html#{q["ref"]}">📖 原理ページのここを読む →</a></p>'
    src = "模試" if q["id"].startswith("T") else "オリジナル"
    text = re.sub(r"^★\s*", "", q["q"])
    d = {"id": q["id"], "grp": q["grp"], "cat": q["cat"], "src": src, "typ": q["typ"], "lv": q["lv"],
         "q": text, "o": opts, "a": a, "e": e}
    if q["svg"]: d["svg"] = q["svg"]
    out.append(d)
    tp = dict(q["tip"] or {})
    if q["id"] in KANGAE: tp["s"] = KANGAE[q["id"]]
    if tp: tips[q["id"]] = tp

# ---- 過去問（MRI） ----
KQ = json.load(open(os.path.join(ROOT, "kakomon/questions.json"), encoding="utf-8"))["questions"]
TH = json.load(open(os.path.join(ROOT, "kakomon/themes.json"), encoding="utf-8"))
RATE = json.load(open(os.path.join(ROOT, "kakomon/rates.json"), encoding="utf-8"))["r"]
SKIP = {"72-pm-18", "68-pm-18"}   # 超音波の問題（テーマ表の取り違え）
RULES = [
    (r"アーチファクト", "アーチファクト"),
    (r"SAR|クエンチ|ヘリウム|ペースメーカ|吸着|腎性全身|NSF|検査室|酸素|検査前の準備|白い煙", "安全・SAR・造影剤"),
    (r"造影剤|Gd|EOB|SPIO|ガドリニウム", "安全・SAR・造影剤"),
    (r"MRA|TOF|PC法|phase contrast|血流", "MRA・血流"),
    (r"拡散|ADC|b値|DTI|BOLD|ファンクショナル|灌流|ASL|MRS|スペクトロ|代謝", "拡散・灌流・機能"),
    (r"脂肪抑制|STIR|CHESS|SPIR|DIXON|Dixon|化学シフト|共鳴周波数差|二項", "脂肪抑制"),
    (r"コイル|JIS|ファントム|シールド|漏えい|磁石|構成機器", "装置・コイル・品質管理"),
    (r"SN比|SNR", "SNR・撮像パラメータ"),
    (r"撮影時間|高速SE|高速スピン|エコートレイン|パラレル|SENSE", "高速撮像"),
    (r"k-空間|k空間|フーリエ|スライス厚|バンド幅|傾斜磁場|生データ", "空間エンコード・k空間"),
    (r"IR法|FLAIR法|TR|TE|T₁強調像で|T₂強調像で", "TR・TE・コントラスト"),
]
past = []
for k in KQ:
    if TH.get(k["id"]) != "MRI" or k["id"] in SKIP: continue
    blob = k["question"] + " " + " ".join(k["choices"])
    g = None
    for pat, name in RULES:
        if re.search(pat, k["question"] if name in ("TR・TE・コントラスト",) else blob):
            g = name; break
    g = {"78-am-4": "TR・TE・コントラスト"}.get(k["id"], g)
    if not g: g = "画像・解剖（過去問）" if k.get("images") else "臨床：信号と部位別"
    a = [n - 1 for n in k["answer"]]
    ex = k.get("exp") or {}
    e = f'<p><b>ポイント：</b>{ex.get("p", "")}</p>' if ex.get("p") else ""
    if ex.get("c"):
        e += each(k["choices"], ex["c"], a)
    r = RATE.get(k["id"])
    lv = 1 if r is None or r >= 75 else (2 if r >= 50 else 3)
    ses = "午前" if k["session"] == "午前" or "-am-" in k["id"] else "午後"
    n = f'第{k["kai"]}回 {ses}{k["no"]}'
    typ = "計算" if re.search(r"［[^］]*］|求め|計算", k["question"]) and re.search(r"\d", "".join(k["choices"])) else "知識"
    d = {"id": "P" + k["id"], "grp": g, "cat": "過去問", "src": "過去問", "typ": typ, "lv": lv,
         "q": html.escape(k["question"]).replace("\n", "<br>").replace("**", ""), "o": [html.escape(c) for c in k["choices"]],
         "a": a, "e": e, "kk": {"id": k["id"], "n": n, "same": 1}}
    if k.get("images"): d["img"] = ["../kakomon/" + p for p in k["images"]]
    past.append(d)
# ** は太字の印なので元に戻す
for d in past:
    d["q"] = re.sub(r"(2つ選べ。|誤っている|ならない|有用でない|描出されていない)", r"<b>\1</b>", d["q"])

allq = out + past
GRPS = [g for g in ORDER if any(q["grp"] == g for q in allq)]
extra = [g for g in {q["grp"] for q in allq} if g not in GRPS]
assert not extra, extra
allq.sort(key=lambda q: (ORDER.index(q["grp"]), {"オリジナル": 0, "模試": 0, "過去問": 1}[q["src"]]))
ids = [q["id"] for q in allq]; assert len(ids) == len(set(ids))
js = "// MRI完全対策ドリル（tools/mri/build.py で作成。直接いじらない）。a は正解の番号（0始まり）\n"
js += "window.QUIZ_GRPS = " + json.dumps(GRPS, ensure_ascii=False) + ";\nwindow.QUIZ = " + json.dumps(allq, ensure_ascii=False) + ";\n"
os.makedirs(os.path.join(ROOT, "mri"), exist_ok=True)
open(os.path.join(ROOT, "mri/data.js"), "w", encoding="utf-8").write(js)
open(os.path.join(ROOT, "tools/tips/mri.json"), "w", encoding="utf-8").write(json.dumps(tips, ensure_ascii=False))
from collections import Counter
print(len(allq), "問", Counter(q["src"] for q in allq))
for g in GRPS:
    c = Counter(q["src"] for q in allq if q["grp"] == g); print(" ", g, dict(c))
print(Counter(q["lv"] for q in allq), Counter(tuple(q["a"]) for q in out))
