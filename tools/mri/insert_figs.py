# 委員ページ・原理ページに図を入れる（何回実行しても同じ結果）：python3 tools/mri/insert_figs.py
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import figs
CAP = {"cs_sampling": "k 空間の間引き方のちがい。CS は中心を密に、外をランダムに。",
       "cs_result": "CS で間引きすぎると、細い構造から消えて「のっぺり」する。",
       "dlr": "DLR の流れ。浮いた画質は時間短縮か分解能に回す。小病変は必ず見比べる。",
       "motion_phase": "動きはどう k 空間に出るか（平行移動＝位相の傾き）。",
       "motion_when": "動き対策を「いつ直すか」で 4 つに分ける。",
       "timeslip": "Time-SLIP（非造影 MRA）の 3 ステップ。",
       "kinetic": "乳腺ダイナミックの 3 つの曲線の形（傾向。例外あり）。",
       "mtr": "Z スペクトルと MTR asymmetry。−3.5 ppm 側には NOE も入るので「APT 強調」と考える。",
       "alps": "DTI-ALPS：線維と直交する左右方向の拡散を見る。",
       "muscle": "筋肉の拡散は線維にそって長い（異方性）。"}
PLAN = {"mri/iin.html": {"akahane": ["dlr", "motion_phase", "motion_when", "timeslip"], "cs": ["cs_sampling", "cs_result"],
                         "yamamoto": ["alps"], "neuro": ["mtr"], "breast": ["kinetic"], "takatsu": ["muscle"]},
        "mri/genri.html": {"cs": ["cs_sampling", "cs_result", "dlr"], "artifact": ["motion_when"], "mra": ["timeslip"],
                           "cest": ["mtr"], "breast": ["kinetic"]}}
for f, secs in PLAN.items():
    p = os.path.join(ROOT, f); s = open(p, encoding="utf-8").read()
    s = re.sub(r'<!--fig:[a-z_]+-->.*?<!--/fig-->', '', s, flags=re.S)
    for sid, keys in secs.items():
        i = s.index(f'<section class="sheet" id="{sid}">'); j = s.index('</section>', i)
        add = "".join(f'<!--fig:{k}-->{figs.fig(k, CAP[k])}<!--/fig-->' for k in keys)
        s = s[:j] + add + s[j:]
    open(p, "w", encoding="utf-8").write(s)
    print(f, sum(len(v) for v in secs.values()), "枚")
