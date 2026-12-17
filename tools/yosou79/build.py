# 第79回 予想問題ドリル（yosou79/）の data.js と tools/tips/yosou79.json を作る
# 使い方: python3 tools/yosou79/build.py → node tools/build-drill-tips.js → python3 tools/offline-list.py
import json, random, re, os, sys, html
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import q
for m in ["a_keisoku","b_kaku","c_kairo","d_chiryo","e_butsuri","f_joho","g_fourier","h_seibutsu","i_kisoi","j_gazo","k_anzen","l_qc","m_theranostics","n_keisan","o_atarashii","p_hokyo","r_anzen","s_onpa","t_kiso","u_joho","v_suuji","w_kaku","x_chiryo","y_gazo","z_anzen","zq_ivr","za_drl","zb_task","zc_ai","zd_amyloid","ze_dx","zf_anzen","zg_kansen","zh_genshiryoku","zi_keikaku","zj_saigai","zk_hairyo"]: __import__(m)
K = {x["id"]: x for x in json.load(open(os.path.join(ROOT, "kakomon/questions.json")))["questions"]}
N = "12345"
def kname(i):
    k, s, n = i.split("-"); return f"第{k}回 {'午前' if s=='am' else '午後'}{n}"
# 先にやる順番（★★★テーマ→診療画像・装置QC・安全管理→そのほか→フーリエ）。テーマ名の頭に①②…をつける
ORDER = ["計測の新しい計算", "核医学（新しい薬・治療・装置）", "医用工学（回路・安全）", "情報・AI・セキュリティ",
         "診療画像（安全・被ばく・画像所見）", "診断装置の品質管理（不変性試験）", "安全管理・法令・核医学治療の管理",
         "放射線治療（QA・計算）", "物理・計測の2つ選べ", "基礎医学（出にくかった所）", "生物（データ読み取り・計算）", "フーリエ変換・画像処理",
         "セラノスティクス（数字の取り違え）", "計算の組み立て（主任者型）", "新しい決まり・BNCT・測定器（主任者と重なる）",
         "他職種：医療安全・感染対策",
         "他職種：超音波の入口",
         "他職種：基礎医学の薄い所",
         "他職種：医療情報・統計",
         "他職種：漏れ電流・検診・倫理",
         "臨床：核医学の承認・保険の線引き",
         "臨床：放射線治療の高精度化と保険",
         "臨床：画像診断・造影剤・MRIデバイス",
         "臨床：医療安全・法令・タスクシフト",
         "臨床：IVR・救急・冠動脈CT",
         "時代：DRL・線量管理・水晶体",
         "時代：タスクシフト・働き方改革",
         "時代：画像診断支援AI",
         "時代：アミロイドPET・抗体薬",
         "時代：医療DX・サイバー",
         "時代：医療安全・感染・造影剤",
         "時代：感染症法・行動計画・5類後",
         "時代：PSMA・原子力災害",
         "時代：医療計画・がん対策",
         "時代：災害・BCP・診療報酬",
         "時代：合理的配慮・職場の安全"]
assert set(ORDER) == {x["grp"] for x in q.ALL}, {x["grp"] for x in q.ALL} ^ set(ORDER)
MARK = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚㉛㉜㉝㉞㉟㊱"
NAME = {g: MARK[i] + g for i, g in enumerate(ORDER)}
q.ALL.sort(key=lambda x: ORDER.index(x["grp"]))
for x in q.ALL: x["grp"] = NAME[x["grp"]]
out, tips, grps = [], {}, [NAME[g] for g in ORDER]
for x in q.ALL:
    o, a, c = x["o"], x["a"], x["c"]
    if x["typ"] == "知識":   # 選択肢の並びをまぜる（固定シード）。計算は数字の小さい順のまま
        perm = list(range(5)); random.Random(x["id"]).shuffle(perm)
        o = [o[i] for i in perm]; c = [c[i] for i in perm]; a = sorted(perm.index(i) for i in a)
    e = f'<p><b>ポイント：</b>{x["p"]}</p>'
    if x["calc"]: e += '<h4>計算の手順</h4><ol class="steps">' + "".join(f"<li>{s}</li>" for s in x["calc"]) + "</ol>"
    e += '<h4>選択肢ごとに</h4><ol class="each">' + "".join(
        f'<li class="{"ans" if i in a else ""}"><span class="mk">{"○" if i in a else "×"}</span> {t}</li>' for i, t in enumerate(c)) + "</ol>"
    if x["trap"]: e += f'<p class="trap"><b>ひっかけ注意：</b>{x["trap"]}</p>'
    d = dict(id=x["id"], grp=x["grp"], cat=x["cat"], src="オリジナル", typ=x["typ"], q=x["q"], o=o, a=a, e=e)
    if x["kk"]:
        assert x["kk"] in K, x["kk"]
        d["kk"] = {"id": x["kk"], "n": kname(x["kk"]), "same": 0}
    out.append(d)
    if x["tip"]:
        s, g, t = x["tip"]; ans = "・".join(N[i] for i in a)
        s = [re.sub(r"→ ?[1-5](・[1-5])*$", "→ " + ans, y) for y in s]
        tips[x["id"]] = {"s": s, "g": g, "t": t}
ids = [d["id"] for d in out]; assert len(ids) == len(set(ids))
js = ("// 第79回 予想問題（tools/yosou79/build.py で作成。直接いじらない）。a は正解の番号（0始まり）。grp: テーマ、cat: 項目。kk: 第78回の似た問題\n"
      "window.QUIZ_GRPS = " + json.dumps(grps, ensure_ascii=False) + ";\nwindow.QUIZ = " + json.dumps(out, ensure_ascii=False) + ";\n")
os.makedirs(os.path.join(ROOT, "yosou79"), exist_ok=True)
open(os.path.join(ROOT, "yosou79/data.js"), "w").write(js)
json.dump(tips, open(os.path.join(ROOT, "tools/tips/yosou79.json"), "w"), ensure_ascii=False, indent=0)
import collections
print(len(out), "問", collections.Counter(len(d["a"]) for d in out), collections.Counter(d["a"][0] for d in out if len(d["a"])==1))
