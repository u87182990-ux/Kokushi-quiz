# 「他職種と重なる所 まとめ・暗記カード」（yosou79/tashoku.html）を作る。見た目と動きは matome.html と同じ（そこから head と script を借りる）。
# 使い方: python3 tools/yosou79/tashoku.py （build.py のあとでOK）。テーマを足したら SECTIONS と CARDS に追記する。
import os, re, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
M = open(os.path.join(ROOT, "yosou79/matome.html")).read()
head = M[:M.index('<div class="wrap">')].replace("<title>主任者試験と重なる所 まとめ・暗記カード</title>", "<title>他職種と重なる所 まとめ・暗記カード</title>")
script = M[M.index("<script>"):]
script = script.replace('const LS = "y79-cards";', 'const LS = "y79-cards-tashoku";')

def n(x): return f'<span class="n">{x}</span>'

SECTIONS = [("keiro", "感染経路別の予防策（⑯）", f"""
    <div class="scroll"><table>
      <thead><tr><th>経路</th><th>おもな病気</th><th>技師がつけるもの</th><th>部屋・物</th></tr></thead>
      <tbody>
        <tr><th>空気</th><td><b>結核・麻疹・水痘</b>（この3つだけ）</td><td><b>N95マスク</b></td><td><b>陰圧個室</b>。患者にはサージカルマスク</td></tr>
        <tr><th>飛沫</th><td>インフルエンザ・風疹・ムンプス・マイコプラズマ</td><td>サージカルマスク</td><td>個室か、ベッドの間を1 m以上あける</td></tr>
        <tr><th>接触</th><td><b>MRSA</b>・ノロウイルス・<b>CD</b>・疥癬</td><td><b>手袋・ガウン</b></td><td>器材は患者専用か、使うたびに消毒</td></tr>
        <tr><th>標準予防策<br><small>（全員に）</small></th><td>病名に関係なく、<b>汗以外</b>の血液・体液・分泌物・排泄物、傷のある皮膚・粘膜</td><td>ふれそうなら手袋（はねそうならマスク・ゴーグル・ガウン）</td><td>手袋を外した直後も手指衛生</td></tr>
      </tbody>
    </table></div>
    <div class="mix"><b>取り違えポイント</b><br>
      ① インフルエンザは<b>空気ではなく飛沫</b><br>
      ② <b>ノロ・CD（芽胞）はアルコールが効きにくい</b> → 手は石けんと流水、物は次亜塩素酸ナトリウム（嘔吐物は{n("0.1 %")}）<br>
      ③ N95は<b>技師（自分）</b>がつける。患者はサージカルマスク</div>
    <p class="src">出典：CDC 隔離予防策ガイドライン（2007）、WHO 手指衛生ガイドライン（2009）、厚生労働省「ノロウイルスに関するQ&A」。</p>"""),
 ("suuji", "医療安全・救急・災害の数字（⑯）", f"""
    <div class="scroll"><table>
      <thead><tr><th>項目</th><th>覚える数字・中身</th></tr></thead>
      <tbody>
        <tr><th>ハインリッヒ</th><td>重大 {n("1")} ： 軽微 {n("29")} ： ヒヤリ・ハット {n("300")}</td></tr>
        <tr><th>SBAR</th><td>S 状況 → B 背景 → A 評価（自分の考え）→ R 提案（お願い）</td></tr>
        <tr><th>針刺しの感染率</th><td>HBV 約{n("30 %")}（HBe抗原陽性）＞ HCV 約{n("2 %")} ＞ HIV 約{n("0.3 %")}。リキャップ禁止、耐貫通容器は{n("8割")}で閉じる</td></tr>
        <tr><th>胸骨圧迫（成人）</th><td>約{n("5 cm")}・{n("100〜120回/分")}・人工呼吸できるなら{n("30：2")}・中断は可能なかぎり短く</td></tr>
        <tr><th>AED</th><td>ショックは<b>心室細動</b>と<b>無脈性心室頻拍</b>だけ（心静止・PEAはしない）</td></tr>
        <tr><th>医用コンセント</th><td><b>白</b>＝商用だけ ／ <b>赤</b>＝一般非常電源（{n("40秒")}以内）／ <b>緑</b>＝無停電非常電源（途切れない）。特別非常電源（10秒）は2023年改正でなくなった</td></tr>
        <tr><th>トリアージ</th><td><b>赤</b>＝最優先 → <b>黄</b>＝待てる → <b>緑</b>＝軽症（歩ける）→ <b>黒</b>＝死亡・救命困難</td></tr>
      </tbody>
    </table></div>
    <p class="note">胸骨圧迫の中断は、2020年版では「10秒以内」でしたが、2025年版（JRC蘇生ガイドライン2025）では「可能なかぎり短く」になりました。古い問題集の「10秒」も、まちがいではなく『それより短く』と考えればOKです。</p>
    <p class="src">出典：消防庁 救急企画室 通知（令和8年10月23日、救急蘇生法の指針2025・JRC蘇生ガイドライン2025）、JIS T 1022:2023（病院電気設備の安全基準）。</p>""")]

CARDS = [
  ["感染", "空気感染する3つの病気は？", "結核・麻疹・水痘", "『けっ・ま・す』。N95マスク＋陰圧個室"],
  ["感染", "標準予防策で、感染性として扱わない体から出るものは？", "汗", "汗以外の血液・体液・分泌物・排泄物はすべて感染性として扱う"],
  ["感染", "手袋を外したあとにすることは？", "すぐに手指衛生", "手袋は手指衛生のかわりにならない"],
  ["感染", "ノロウイルスの嘔吐物がついた物の消毒は？", "次亜塩素酸ナトリウム（0.1 %）", "アルコールは効きにくい。CDの芽胞も同じ"],
  ["感染", "MRSAの予防策と、つけるものは？", "接触予防策 ／ 手袋・ガウン", "器材は患者専用か使うたびに消毒"],
  ["医療安全", "ハインリッヒの法則の数字は？", "1 ： 29 ： 300", "重大1・軽微29・ヒヤリハット300"],
  ["医療安全", "医療事故と医療過誤のちがいは？", "事故＝過失の有無を問わずすべて ／ 過誤＝そのうち過失があるもの", "故意は過誤ではない"],
  ["医療安全", "インシデント報告の3つの決まりは？", "実施前に気づいたものも・速やかに・責めない（非懲罰）", "原因がわからなくても出す"],
  ["医療安全", "SBARの4文字は？", "Situation・Background・Assessment・Recommendation", "いま・これまで・わたしの考え・お願い"],
  ["医療安全", "針刺しで感染しやすい順は？", "HBV ＞ HCV ＞ HIV（約30・2・0.3 %）", "リキャップしない・耐貫通容器は8割で閉じる"],
  ["救急", "成人の胸骨圧迫の深さ・テンポ・比は？", "約5 cm ／ 100〜120回/分 ／ 30：2", "胸骨の下半分。中断は可能なかぎり短く"],
  ["救急", "AEDがショックをする波形は？", "心室細動 ／ 無脈性心室頻拍", "心静止・PEAはショックしない"],
  ["災害", "医用コンセントの白・赤・緑は？", "白＝商用だけ ／ 赤＝一般非常電源（40秒以内） ／ 緑＝無停電", "特別非常電源（10秒）は2023年の改正でなくなった"],
  ["災害", "トリアージタッグの4色と意味は？", "赤＝最優先 ／ 黄＝待てる ／ 緑＝軽症 ／ 黒＝死亡・救命困難", "歩ける人はまず緑"],
]

body = ['<div class="wrap">', '  <a class="top" href="./">← 予想問題へ</a>', '  <p class="sub">第79回 予想問題</p>',
        '  <h1>他職種と重なる所 まとめ・暗記カード</h1>',
        '  <p class="lead">看護師・臨床検査技師などの国試で定番で、技師国試の新しい出題基準（医療安全管理学など）にも入っているところ。<b>表で見て → カードで思い出す</b>の順に使ってください。問題は予想問題の「⑯」から。</p>']
for sid, title, html in SECTIONS:
    body.append(f'  <section class="sheet" id="{sid}" aria-labelledby="h-{sid}">\n    <h2 id="h-{sid}">{title}</h2>{html}\n  </section>\n')
body.append('''  <section class="sheet" id="cards" aria-labelledby="h-cards">
    <h2 id="h-cards">暗記カード（めくって思い出す）</h2>
    <p class="note" style="margin:0 0 10px">カードをタップすると答えが出ます。答えを見る前に、頭の中で言ってみてください。「もう一回」にしたカードは後ろにまわります。</p>
    <div class="bar"><span class="cnt" id="cnt"></span><button class="chip" id="shuf" aria-pressed="false">シャッフル</button><button class="chip" id="reset">最初から</button></div>
    <div id="deck"></div>
  </section>
</div>
''')
script = re.sub(r"const CARDS = \[.*?\n\];", "const CARDS = " + json.dumps(CARDS, ensure_ascii=False, indent=0).replace("\n", "\n  ") + ";", script, count=1, flags=re.S)
assert "y79-cards-tashoku" in script and "結核・麻疹・水痘" in script
open(os.path.join(ROOT, "yosou79/tashoku.html"), "w").write(head + "\n".join(body) + script)
print("tashoku.html", len(CARDS), "枚")
