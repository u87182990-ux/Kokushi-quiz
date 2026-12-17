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
