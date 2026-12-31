#!/usr/bin/env python3
"""苦手の復習中は電卓ボタンを常に出す（2026-12-31）。
kakomon/prep/chiryo/chiryo-quiz の startQuiz に body.kq-weak を付ける行（/*cw*/）を入れ、
「解説だけ見る」で電卓を消していた CSS を外す。mksite で作り直したら他の add-*.py のあとに実行。"""
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
LINE = '  /*cw*/document.body.classList.toggle("kq-weak", !!opts.weak);   // 苦手の復習中は電卓ボタンを常に出す（shared/calc.js）\n'
for d in ["kakomon", "prep", "chiryo", "chiryo-quiz"]:
    p = ROOT / d / "index.html"; s = p.read_text()
    s = s.replace("body.rd-on .kqc-fab{display:none!important}\n", "")
    if "/*cw*/" not in s:
        m = re.search(r"\n  quiz = \{ seq: [^\n]*weak: !!opts\.weak[^\n]*\n", s)
        if not m: raise SystemExit(d + ": startQuiz が見つからない")
        s = s[:m.end()] + LINE + s[m.end():]
    p.write_text(s); print("ok", d)
