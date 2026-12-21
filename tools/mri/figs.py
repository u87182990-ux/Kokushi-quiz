# 解説と委員ページ・原理ページで使う図（SVG）。色は CSS 変数だけ（昼・ダークで切りかわる）。
# クラス：zx-ax 軸・枠 / zx-l 太線 / zx-b 青線 / zx-r 赤線（だめ・注意） / zx-t 文字 / zx-s 小さい文字 / zx-bx 箱 / zx-hl 強調面 / zx-d 点

def svg(w, h, label, body):
    return f'<svg class="zx" viewBox="0 0 {w} {h}" role="img" aria-label="{label}">{body}</svg>'

def rows(x, y, w, h, n, keep, cls="zx-l"):
    """k 空間の位相エンコードの行。keep(i) が真の行だけ線を引く"""
    out = f'<rect class="zx-ax" x="{x}" y="{y}" width="{w}" height="{h}"/>'
    for i in range(n):
        yy = y + (i + .5) * h / n
        if keep(i):
            out += f'<line class="{cls}" x1="{x+4}" y1="{yy:.1f}" x2="{x+w-4}" y2="{yy:.1f}"/>'
    return out

import random
_r = random.Random(7)
_cs = set()
for i in range(24):
    d = abs(i - 11.5) / 11.5
    if d < .25 or _r.random() < .55 * (1 - d) + .08: _cs.add(i)

F = {}

F["cs_sampling"] = svg(340, 190, "k空間の間引き方：全部・等間隔・可変密度ランダム",
    rows(10, 30, 96, 120, 24, lambda i: True)
    + rows(122, 30, 96, 120, 24, lambda i: i % 2 == 0)
    + rows(234, 30, 96, 120, 24, lambda i: i in _cs, "zx-b")
    + '<text class="zx-t" x="58" y="20" text-anchor="middle">全部集める</text>'
    + '<text class="zx-t" x="170" y="20" text-anchor="middle">等間隔（パラレル）</text>'
    + '<text class="zx-t" x="282" y="20" text-anchor="middle">ランダム（CS）</text>'
    + '<text class="zx-s" x="58" y="168" text-anchor="middle">時間 1</text>'
    + '<text class="zx-s" x="170" y="168" text-anchor="middle">→ くっきり折り返し</text>'
    + '<text class="zx-s" x="282" y="168" text-anchor="middle">→ ノイズ状でうすい</text>'
    + '<text class="zx-s" x="282" y="183" text-anchor="middle">中心は密・外はまばら</text>')

F["cs_result"] = svg(340, 150, "CSの再構成：間引きの量と画像",
    '<rect class="zx-bx" x="8" y="20" width="96" height="70" rx="8"/><rect class="zx-bx" x="122" y="20" width="96" height="70" rx="8"/><rect class="zx-bx" x="236" y="20" width="96" height="70" rx="8"/>'
    + ''.join(f'<line class="zx-l" x1="{20+i*12}" y1="35" x2="{20+i*12}" y2="75"/>' for i in range(7))
    + ''.join(f'<line class="zx-l" x1="{134+i*12}" y1="35" x2="{134+i*12}" y2="75"/>' for i in range(0,7,2))
    + '<rect class="zx-hl" x="246" y="32" width="76" height="46" rx="6"/>'
    + '<text class="zx-t" x="56" y="14" text-anchor="middle">ちょうどよい</text><text class="zx-t" x="170" y="14" text-anchor="middle">少し多め</text><text class="zx-t" x="284" y="14" text-anchor="middle">間引きすぎ</text>'
    + '<text class="zx-s" x="56" y="108" text-anchor="middle">細い線も残る</text><text class="zx-s" x="170" y="108" text-anchor="middle">細い線から消える</text>'
    + '<text class="zx-s" x="284" y="108" text-anchor="middle">のっぺり・絵画調</text>'
    + '<text class="zx-s" x="170" y="140" text-anchor="middle">CS は「まばら」を優先 → 弱い細い構造がノイズあつかいで消える</text>')

F["dlr"] = svg(340, 170, "深層学習再構成の流れと注意点",
    '<rect class="zx-bx" x="8" y="30" width="92" height="56" rx="8"/><rect class="zx-bx" x="124" y="30" width="92" height="56" rx="8"/><rect class="zx-bx" x="240" y="30" width="92" height="56" rx="8"/>'
    + '<text class="zx-t" x="54" y="54" text-anchor="middle">速く撮る</text><text class="zx-s" x="54" y="72" text-anchor="middle">ノイズ多い</text>'
    + '<text class="zx-t" x="170" y="54" text-anchor="middle">学習済み AI</text><text class="zx-s" x="170" y="72" text-anchor="middle">ノイズを減らす</text>'
    + '<text class="zx-t" x="286" y="54" text-anchor="middle">きれいな画像</text><text class="zx-s" x="286" y="72" text-anchor="middle">SNR↑・細かく</text>'
    + '<path class="zx-l" d="M102 58h18M114 53l6 5-6 5M218 58h18M230 53l6 5-6 5"/>'
    + '<text class="zx-t" x="8" y="18">被ばくはない → 浮いた画質は時間短縮か分解能へ</text>'
    + '<rect class="zx-hl" x="8" y="104" width="324" height="56" rx="8"/>'
    + '<text class="zx-r" x="18" y="124">⚠ 注意</text><text class="zx-s" x="64" y="124">小さい病変が消える・ないものが作られることがある</text>'
    + '<text class="zx-s" x="64" y="146">→ 小病変の症例で、従来の画像と見比べて確かめる</text>')

F["motion_phase"] = svg(340, 170, "画像の平行移動はk空間の位相の傾きになる",
    '<rect class="zx-ax" x="10" y="30" width="120" height="100"/><circle class="zx-dl" cx="60" cy="80" r="22"/><circle class="zx-b" cx="82" cy="80" r="22"/>'
    + '<path class="zx-l" d="M60 116h22M76 111l6 5-6 5"/><text class="zx-s" x="70" y="146" text-anchor="middle">頭が右へ d 動く</text>'
    + '<text class="zx-t" x="70" y="20" text-anchor="middle">画像</text><text class="zx-t" x="250" y="20" text-anchor="middle">k 空間の位相</text>'
    + '<path class="zx-ax" d="M170 80h160M250 30v100"/><line class="zx-dash" x1="170" y1="80" x2="330" y2="80"/>'
    + '<line class="zx-b" x1="180" y1="120" x2="320" y2="40"/>'
    + '<text class="zx-s" x="326" y="96" text-anchor="end">k</text><text class="zx-s" x="256" y="40">位相</text>'
    + '<text class="zx-s" x="250" y="146" text-anchor="middle">傾き ∝ 動いた距離 d</text><text class="zx-s" x="250" y="162" text-anchor="middle">→ 傾きを見つけて戻せば補正できる</text>')

F["motion_when"] = svg(340, 120, "動き対策の4段がまえ",
    ''.join(f'<rect class="zx-bx" x="{8+i*83}" y="30" width="75" height="56" rx="8"/>' for i in range(4))
    + '<text class="zx-t" x="45" y="52" text-anchor="middle">撮る前</text><text class="zx-s" x="45" y="72" text-anchor="middle">固定・説明</text>'
    + '<text class="zx-t" x="128" y="52" text-anchor="middle">撮る間</text><text class="zx-s" x="128" y="72" text-anchor="middle">同期・ナビ</text>'
    + '<text class="zx-t" x="211" y="52" text-anchor="middle">集め方</text><text class="zx-s" x="211" y="72" text-anchor="middle">PROPELLER</text>'
    + '<text class="zx-t" x="294" y="52" text-anchor="middle">撮った後</text><text class="zx-s" x="294" y="72" text-anchor="middle">計算で補正</text>'
    + '<rect class="zx-hl" x="257" y="26" width="75" height="64" rx="8"/>'
    + '<text class="zx-t" x="8" y="18">いつ・どこで直すか</text><text class="zx-s" x="8" y="108">反復型の動き補正（＋DLR）は「撮った後」。集め方はそのまま。</text>')

F["timeslip"] = svg(340, 170, "Time-SLIP：反転パルスで印をつけて待つ",
    '<path class="zx-l" d="M20 120 C90 120 120 60 200 60 S300 40 330 40"/><path class="zx-l" d="M20 136 C90 136 120 76 200 76 S300 56 330 56"/>'
    + '<rect class="zx-hl" x="40" y="96" width="70" height="56" rx="6"/><text class="zx-t" x="75" y="166" text-anchor="middle">① ここに印（反転）</text>'
    + '<path class="zx-b" d="M120 104 C150 90 170 78 196 72" /><path class="zx-b" d="M190 66l8 5-9 3"/>'
    + '<text class="zx-t" x="230" y="104">② BBTI だけ待つ</text><text class="zx-s" x="230" y="122">待つほど遠くまで流れる</text>'
    + '<text class="zx-t" x="20" y="20">③ 流れこんだ血液だけが白く見える（造影剤なし）</text><text class="zx-s" x="20" y="38">静止している組織は背景として消す</text>')

F["kinetic"] = svg(340, 180, "乳腺ダイナミックの時間信号曲線3型",
    '<path class="zx-ax" d="M36 150h290M36 150V20"/><text class="zx-s" x="320" y="166" text-anchor="end">時間（分）</text><text class="zx-s" x="40" y="16">信号</text>'
    + '<line class="zx-dash" x1="110" y1="20" x2="110" y2="150"/><text class="zx-s" x="110" y="166" text-anchor="middle">約2分</text>'
    + '<path class="zx-l" d="M36 140 C70 120 90 90 110 80 S250 50 320 36"/><text class="zx-s" x="300" y="30" text-anchor="end">上がり続ける＝良性の傾向</text>'
    + '<path class="zx-b" d="M36 140 C60 80 80 60 110 56 S250 58 320 58"/><text class="zx-s" x="300" y="74" text-anchor="end">平ら</text>'
    + '<path class="zx-r" d="M36 140 C50 70 70 44 110 40 S250 80 320 100"/><text class="zx-s" x="300" y="116" text-anchor="end">洗い出し＝悪性の傾向</text>'
    + '<text class="zx-s" x="40" y="176">どれも傾向（例外あり）。形・内部構造とあわせて判断</text>')

F["mtr"] = svg(340, 180, "Zスペクトルと MTR asymmetry",
    '<path class="zx-ax" d="M20 150h300M170 150V20"/><text class="zx-s" x="320" y="166" text-anchor="end">飽和する周波数（ppm）</text>'
    + '<text class="zx-s" x="170" y="166" text-anchor="middle">0（水）</text><text class="zx-s" x="95" y="166" text-anchor="middle">+3.5</text><text class="zx-s" x="245" y="166" text-anchor="middle">−3.5</text>'
    + '<path class="zx-l" d="M20 30 C110 32 140 60 160 140 C165 150 175 150 180 140 C200 60 230 34 320 30"/>'
    + '<path class="zx-b" d="M70 34 C85 34 90 52 95 52 C100 52 105 38 120 36"/>'
    + '<line class="zx-dash" x1="95" y1="20" x2="95" y2="150"/><line class="zx-dash" x1="245" y1="20" x2="245" y2="150"/>'
    + '<text class="zx-t" x="20" y="14">左右の差 ≒ アミドの化学交換（APT 強調）</text>'
    + '<text class="zx-s" x="330" y="14" text-anchor="end">−側には NOE もまざる</text>')

F["alps"] = svg(340, 180, "DTI-ALPS：血管周囲腔に沿った拡散",
    '<rect class="zx-bx" x="20" y="36" width="300" height="114" rx="10"/>'
    + ''.join(f'<line class="zx-l" x1="{120+i*14}" y1="40" x2="{120+i*14}" y2="140"/>' for i in range(3))
    + ''.join(f'<line class="zx-dl" x1="{180+i*14}" y1="40" x2="{180+i*14}" y2="140"/>' for i in range(3))
    + '<path class="zx-b" d="M100 90h150M244 85l8 5-8 5"/>'
    + '<text class="zx-s" x="134" y="160" text-anchor="middle">投射線維（上下）</text><text class="zx-s" x="208" y="174" text-anchor="middle">連合線維（前後）</text>'
    + '<text class="zx-t" x="20" y="14">血管周囲腔は左右（x）向き → 線維と直交</text>'
    + '<text class="zx-s" x="20" y="28">x 方向の拡散が大きい＝流れが良いと考える</text>')

F["muscle"] = svg(340, 140, "筋肉の拡散は線維にそって動きやすい",
    ''.join(f'<rect class="zx-bx" x="20" y="{30+i*18}" width="300" height="12" rx="6"/>' for i in range(5))
    + '<ellipse class="zx-hl" cx="170" cy="66" rx="90" ry="22"/><path class="zx-b" d="M90 66h160M244 61l8 5-8 5M96 61l-8 5 8 5"/>'
    + '<text class="zx-t" x="20" y="20">水は線維の向きに長く動く → FA・走行が描ける</text>'
    + '<text class="zx-s" x="20" y="132">運動直後は T2 がのびる／脂肪の割合は Dixon</text>')

# 問題 → 図（解説のポイントの下に出す）
QFIG = {
    "I101": "cs_sampling", "I104": "cs_sampling", "I106": "cs_sampling", "Y02": "cs_sampling", "M605": "cs_sampling",
    "I105": "cs_result", "Y01": "cs_result", "I102": "cs_result",
    "A01": "dlr", "A02": "dlr", "M1401": "dlr", "M1412": "dlr", "I107": "dlr",
    "A03": "motion_phase", "A04": "motion_when", "I108": "motion_when",
    "A06": "timeslip",
    "I401": "kinetic", "I402": "kinetic",
    "I301": "mtr", "I302": "mtr",
    "Y05": "alps",
    "K01": "muscle", "K02": "muscle", "K03": "muscle",
}

CSS = (".xf{margin:8px 0;padding:8px;border:1px solid var(--rule);border-radius:14px;background:var(--sheet);overflow-x:auto}"
       ".xf figcaption{font-size:.75rem;color:var(--muted);margin-top:4px}"
       "svg.zx{display:block;width:100%;max-width:520px;height:auto;margin:0 auto}"
       "svg.zx .zx-ax{stroke:var(--muted);stroke-width:1;fill:none}"
       "svg.zx .zx-l{stroke:var(--ink);stroke-width:2;fill:none}"
       "svg.zx .zx-b{stroke:var(--focus);stroke-width:2.2;fill:none}"
       "svg.zx .zx-dl{stroke:var(--muted);stroke-width:1.5;stroke-dasharray:4 3;fill:none}"
       "svg.zx .zx-dash{stroke:var(--muted);stroke-width:1;stroke-dasharray:4 4;fill:none}"
       "svg.zx path.zx-r{stroke:var(--red);stroke-width:2.2;fill:none}"
       "svg.zx text.zx-r{fill:var(--red);font:700 12px var(--f-body,sans-serif)}"
       "svg.zx .zx-t{fill:var(--ink);font:700 12px var(--f-body,sans-serif)}"
       "svg.zx .zx-s{fill:var(--muted);font:11px var(--f-body,sans-serif)}"
       "svg.zx .zx-bx{fill:var(--chip);stroke:var(--rule);stroke-width:1}"
       "svg.zx .zx-hl{fill:var(--focus);fill-opacity:.16;stroke:var(--focus);stroke-width:1}")

def fig(key, cap=""):
    return f'<figure class="xf">{F[key]}' + (f'<figcaption>{cap}</figcaption>' if cap else "") + '</figure>'
