# 「臨床で常識の所 まとめ・暗記カード」（yosou79/rinsho.html）を作る。見た目と動きは matome.html と同じ（そこから head と script を借りる）。
# 使い方: python3 tools/yosou79/rinsho.py （build.py のあとでOK）。テーマ（㉑〜）を足したら SECTIONS と CARDS に追記する。
import os, re, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
M = open(os.path.join(ROOT, "yosou79/matome.html")).read()
TITLE = "臨床で常識の所 まとめ・暗記カード"
head = M[:M.index('<div class="wrap">')].replace("<title>主任者試験と重なる所 まとめ・暗記カード</title>", f"<title>{TITLE}</title>")
script = M[M.index("<script>"):]
script = script.replace('const LS = "y79-cards";', 'const LS = "y79-cards-rinsho";')

def n(x): return f'<span class="n">{x}</span>'

SECTIONS = [
 ("ad", "アルツハイマー病の抗体薬とPET（㉑）", f"""
    <div class="scroll"><table>
      <thead><tr><th></th><th>レカネマブ</th><th>ドナネマブ</th></tr></thead>
      <tbody>
        <tr><th>保険</th><td>{n("2023年12月")}</td><td>{n("2024年11月")}</td></tr>
        <tr><th>対象</th><td colspan="2"><b>MCI〜軽度の認知症</b>（CDR 0.5か1）＋ <b>アミロイドPETか髄液</b>でAβを確認</td></tr>
        <tr><th>始めない</th><td colspan="2">微小出血{n("5個以上")}・脳表ヘモジデリン沈着・{n("1 cm")}超の脳出血・血管原性浮腫</td></tr>
        <tr><th>投与間隔</th><td>{n("2週")}ごと点滴（皮下注は毎週）</td><td>{n("4週")}ごと点滴</td></tr>
        <tr><th>ARIAのMRI</th><td>{n("5・7・14回目")}の前 → 6か月ごと</td><td>{n("2・3・4・7回目")}の前 → 6か月ごと</td></tr>
        <tr><th>タウPET</th><td>使わない</td><td>タウヴィッドで<b>投与するかの判断の補助</b>だけ</td></tr>
      </tbody>
    </table></div>
    <div class="mix"><b>ARIAの見分け</b><br>
      E＝Edema（浮腫・滲出）→ <b>FLAIR</b> ／ H＝Hemosiderin（微小出血・脳表ヘモジデリン沈着）→ <b>T₂*・SWI</b><br>
      MRIは{n("1.5 T")}以上。症状がなくても決まった回の前に撮る</div>
    <p class="note">アミロイドPETの保険は『抗体薬を使うか決めるため』の<b>原則1回</b>。認知症の確定診断・鑑別のための検査ではありません。</p>
    <p class="src">出典：厚生労働省 レカネマブ・ドナネマブ 最適使用推進ガイドライン（令和8年11月改訂）、アミロイドPETの留意事項（令和5年12月）、タウヴィッド審査報告書（2024年12月）。</p>"""),
 ("shonin", "日本で使える？ 使えない？（㉑）", f"""
    <div class="scroll"><table>
      <thead><tr><th>薬</th><th>日本での扱い・目的</th></tr></thead>
      <tbody>
        <tr><th>⁶⁸Ga-ゴゼトチド（PSMA PET）</th><td><b>承認</b>（2025年9月、保険は11月）。<b>PSMA標的療法の適応判定の補助</b>だけ。院内ジェネレータで標識、{n("111〜259 MBq")}・{n("50〜100分")}後に撮像</td></tr>
        <tr><th>¹¹¹In-ペンテトレオチド</th><td><b>承認</b>。ソマトスタチン受容体の確認（SPECT）→ ルタテラの前</td></tr>
        <tr><th>¹⁸F-フルシクロビン</th><td><b>承認</b>（2021年）。初発の悪性神経膠腫が疑われる人の腫瘍の可視化</td></tr>
        <tr><th>アミロイドPET・タウPET</th><td><b>承認</b>。抗体薬を使うかの判断（タウはドナネマブだけ）</td></tr>
        <tr><th>⁶⁸Ga-DOTATATE・DOTATOC</th><td><b>未承認</b>（一部の自費）</td></tr>
        <tr><th>¹⁸F-FLT・¹¹C-メチオニン</th><td><b>未承認</b>（研究）</td></tr>
      </tbody>
    </table></div>
    <div class="mix"><b>ルタテラの当日</b><br>
      アミノ酸輸液（L-リシン・L-アルギニン）を<b>先に</b>開始 → {n("30分")}後にルタテラを{n("30分")}で点滴 → アミノ酸は合計{n("4時間")}。<b>腎臓の被ばくを減らす</b>ため</div>
    <p class="src">出典：ロカメッツ添付文書、ルタテラ／ライザケア投与ガイド、アキュミン審査報告書（2021）、京都大学病院 DOTATOC PET案内（2025）。</p>"""),
 ("petct", "PET/CT・SUV・心アミロイドーシス（㉑）", f"""
    <div class="scroll"><table>
      <thead><tr><th>項目</th><th>覚えること</th></tr></thead>
      <tbody>
        <tr><th>CTの役目</th><td>① 場所の特定 ② 減弱補正（CT値 → 511 keVなどの線減弱係数）。目的がこれだけなら低線量CTでよい</td></tr>
        <tr><th>補正の誤り</th><td>呼吸のずれ → 横隔膜付近 ／ 金属・濃い造影剤 → 補正しすぎで<b>見かけの高集積</b> ／ はみ出し → 補正されない。<b>補正なし画像（NAC）</b>と見比べる</td></tr>
        <tr><th>SUV</th><td>病変の濃さ ÷（投与量 ÷ 体重）。<b>低く出る</b>＝高血糖・血管外漏出・小さい病変・撮像が早い ／ <b>高く出る</b>＝撮像が遅い・体重を重く入力</td></tr>
        <tr><th>MTV・TLG</th><td>MTV＝しきい値（SUVmaxの{n("41 %")}など）より濃い体積 ／ <b>TLG＝SUVmean × MTV</b></td></tr>
        <tr><th>TOF</th><td>体の大きい人ほど得・短時間／低投与量。減弱補正と飛程のぼけは残る</td></tr>
        <tr><th>ピロリン酸シンチ</th><td><b>Grade 2以上</b>（肋骨と同じ以上）・<b>H/CL比 {n("1.5")}以上</b>で陽性。<b>SPECT</b>で血液プールと区別。<b>AL型を血液・尿で除外</b></td></tr>
        <tr><th>心アミロイドのMRI</th><td>native T₁ <b>延長</b>・ECV <b>上昇</b>・LGEは<b>心内膜下びまん性</b>（梗塞は冠動脈の支配領域）</td></tr>
      </tbody>
    </table></div>
    <p class="src">出典：日本循環器学会 2020年版 心アミロイドーシス診療ガイドライン、第77回午前13（CTによる減弱補正）。</p>"""),
 ("chiryo", "放射線治療の高精度化と保険の線引き（㉒）", f"""
    <div class="scroll"><table>
      <thead><tr><th>項目</th><th>覚えること</th></tr></thead>
      <tbody>
        <tr><th>IMRT／VMAT</th><td>方向ごとに強弱（MLC）／回りながら（MLC・線量率・回転速度）。<b>逆方向計画</b>・患者ごとのQA</td></tr>
        <tr><th>DVH</th><td><b>V20</b>＝20 Gy以上の体積（肺）／<b>D95</b>＝95 %に当たる線量／<b>D2cc</b>＝いちばん当たる2 cm³の線量</td></tr>
        <tr><th>定位（体幹部）の保険</th><td>原発性肺・肝・腎癌 直径{n("5 cm")}以下・転移なし ／ 転移性肺・肝 {n("3個")}以内 ／ 限局性前立腺・膵 ／ 転移性脊椎 {n("5 cm")}以下 ／ オリゴ転移 {n("5個")}以内</td></tr>
        <tr><th>定位の精度</th><td>頭頸部 {n("2 mm")}・体幹部 {n("5 mm")}以内。呼吸で {n("10 mm")}超動く肺・肝・腎 → 呼吸性移動対策（照射中のずれ{n("5 mm")}以内を確認）</td></tr>
        <tr><th>呼吸性移動対策</th><td>止める（息止め・腹部圧迫）／待つ（呼吸同期）／追う（動体追尾）</td></tr>
        <tr><th>IGRT</th><td>直前に撮って補正。基準＝体表面・骨・腫瘍（金属マーカ）。マージンが小さくできる。照合装置の精度管理も</td></tr>
        <tr><th>陽子線の保険</th><td>小児の限局性固形腫瘍・前立腺（転移なし）・頭頸部（<b>口腔・咽喉頭の扁平上皮癌を除く</b>）・骨軟部※・肝細胞癌※（{n("4 cm")}以上）・肝内胆管癌※・膵癌※・大腸癌術後再発※・早期肺癌※（I〜IIA）　※手術困難</td></tr>
        <tr><th>炭素線</th><td>高LET → RBE大・OER小・細胞周期の差が小 → 低酸素の肉腫にも</td></tr>
        <tr><th>IMPT</th><td>ロバスト最適化＝ずれと飛程の不確かさを計画に入れる</td></tr>
        <tr><th>IGBT</th><td>CT/MRIで計画。腫瘍＝<b>HR-CTV D90</b>、直腸・膀胱＝<b>D2cc</b>。A点も記録。線源は¹⁹²Ir</td></tr>
        <tr><th>MRリニアック</th><td>照射中も見える・その場で再計画（オンラインART）・被ばくなし。磁場で<b>電子リターン効果</b></td></tr>
        <tr><th>再照射</th><td>1回線量がちがうので<b>EQD2にそろえてから足す</b></td></tr>
        <tr><th>寡分割（いまの標準）</th><td>乳房温存後 <b>{n("42.56 Gy／16回")}</b>（40 Gy／15回）・前立腺 70 Gy／28回など・骨転移 {n("8 Gy／1回")}。α/βが小さい腫瘍で有利</td></tr>
      </tbody>
    </table></div>
    <p class="src">出典：診療報酬 M001-3 定位放射線治療・呼吸性移動対策加算の通知（令和8年版）、画像誘導放射線治療加算の施設基準、愛知県「粒子線治療の保険適用」（2024年6月時点）、JASTRO 放射線治療計画ガイドライン2020、GEC-ESTRO勧告。</p>"""),
]

CARDS = [
  ["核医学", "抗アミロイドβ抗体薬の対象は？", "アルツハイマー病によるMCI〜軽度の認知症 ＋ アミロイドPETか髄液でAβを確認", "症状なし・中等度以上は×"],
  ["核医学", "ARIA-EとARIA-Hは何で見る？", "E（浮腫）＝FLAIR ／ H（微小出血・ヘモジデリン）＝T₂*・SWI", "MRIは1.5 T以上"],
  ["核医学", "ARIAのMRIはいつ？（レカネマブ／ドナネマブ）", "レカ＝5・7・14回目の前 ／ ドナ＝2・3・4・7回目の前、以後6か月ごと", "症状がなくても撮る"],
  ["核医学", "アミロイドPET・タウPETの保険の範囲は？", "抗体薬を使うかの判断だけ（アミロイドは原則1回、タウはドナネマブの補助）", "確定診断のための検査ではない"],
  ["核医学", "ルタテラの日、アミノ酸輸液はいつ・なぜ？", "30分前から開始・4時間 → 腎臓の被ばくを減らす", "L-リシンとL-アルギニン"],
  ["核医学", "ソマトスタチン受容体の確認に日本で使うのは？", "¹¹¹In-ペンテトレオチド（オクトレオスキャン）のSPECT", "⁶⁸Ga-DOTATATE PETは国内未承認"],
  ["核医学", "PSMA PET（⁶⁸Ga-ゴゼトチド）の保険の目的は？", "PSMA標的療法の適応判定の補助だけ", "院内の⁶⁸Ge/⁶⁸Gaジェネレータで標識"],
  ["核医学", "日本で未承認のPET薬3つは？", "⁶⁸Ga-DOTATATE（DOTATOC）・¹⁸F-FLT・¹¹C-メチオニン", "フルシクロビンは承認（初発の神経膠腫）"],
  ["核医学", "CTで減弱補正したときの誤り3つは？", "呼吸のずれ（横隔膜）・金属/造影剤で補正しすぎ・視野からはみ出し", "補正なし画像と見比べる"],
  ["核医学", "SUVが低く出る原因は？", "高血糖・血管外漏出・小さい病変（部分容積）・撮像が早い", "撮像が遅いと高く出る"],
  ["核医学", "TLGの式は？", "SUVmean × MTV", "SUVmaxではなく平均"],
  ["核医学", "ピロリン酸シンチでATTR陽性の基準は？", "Grade 2以上・H/CL比 1.5以上", "SPECTで心筋か確認、AL型は血液・尿で除外"],
  ["核医学", "心アミロイドーシスのMRIは？", "native T₁ 延長・ECV 上昇・心内膜下びまん性LGE", "細胞外にたまるから"],
  ["治療", "VMATは何を変えながら回る？", "MLCの形・線量率・ガントリの回転速度", "逆方向計画・患者ごとのQA"],
  ["治療", "V20とD95の意味は？", "V20＝20 Gy以上当たる体積 ／ D95＝95 %の体積に当たる線量", "Vは体積を、Dは線量を答える"],
  ["治療", "体幹部定位照射の保険の数字は？", "原発5 cm以下・オリゴ転移5個以内（転移性肺・肝は3個以内）", "脊椎転移も5 cm以下"],
  ["治療", "定位照射の位置精度は？ 呼吸性移動対策の対象は？", "頭頸部2 mm・体幹部5 mm ／ 呼吸で10 mm超動く肺・肝・腎", "照射中のずれ5 mm以内を確認"],
  ["治療", "呼吸性移動対策の3つの考え方は？", "止める（息止め・腹部圧迫）・待つ（同期）・追う（追尾）", "照射野を広げるのは対策ではない"],
  ["治療", "陽子線の保険で頭頸部から除かれるのは？ 肝細胞癌の条件は？", "口腔・咽喉頭の扁平上皮癌 ／ 長径4 cm以上・手術困難", "小児・前立腺（転移なし）も対象"],
  ["治療", "炭素線が低酸素の腫瘍に効く理由は？", "高LETでOERが小さい（RBEは大きい）", "細胞周期の差も小さい"],
  ["治療", "IGBTの評価指標は？", "腫瘍＝HR-CTV D90 ／ 直腸・膀胱＝D2cc", "A点線量も記録、線源は¹⁹²Ir"],
  ["治療", "MRリニアックの長所と注意点は？", "照射中も見える・その場で再計画 ／ 電子リターン効果", "磁場で二次電子が曲がる"],
  ["治療", "再照射の線量はどう足す？", "それぞれEQD2にしてから足す", "EQD2＝D×(d＋α/β)÷(2＋α/β)"],
  ["治療", "乳房温存術後の全乳房照射の標準は？", "42.56 Gy／16回（40 Gy／15回）", "昔は50 Gy／25回"],
]

body = ['<div class="wrap">', '  <a class="top" href="./">← 予想問題へ</a>', '  <p class="sub">第79回 予想問題</p>',
        f'  <h1>{TITLE}</h1>',
        '  <p class="lead">臨床の医師が問題を作るなら出しそうなのに、技師国試の過去問ではまだ薄いところ。<b>「どこまで承認・保険か」</b>の線引きが中心です。<b>表で見て → カードで思い出す</b>の順に使ってください。問題は予想問題の「㉑」から順に。</p>']
body.append('  <p class="bar">' + "".join(f'<a class="chip" style="text-decoration:none" href="#{sid}">{title.split("（")[0]}</a>' for sid, title, _ in SECTIONS) + '<a class="chip" style="text-decoration:none" href="#cards">暗記カード</a></p>')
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
assert "y79-cards-rinsho" in script and "ARIA-E" in script
open(os.path.join(ROOT, "yosou79/rinsho.html"), "w").write(head + "\n".join(body) + script)
print("rinsho.html", len(CARDS), "枚")
