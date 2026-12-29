#!/usr/bin/env python3
"""苦手リスト・復習・卒業した問題を分野でしぼって解くとき、前回の出題順ごと覚えて続きから再開（/*snap*/ 目印）。
kakomon/prep/chiryo/chiryo-quiz に差しこむ。mksite で作り直したら add-srs.py などのあとに実行。"""
import sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ["kakomon", "prep", "chiryo", "chiryo-quiz"]
REP = [
('''  const pos = opts.pos && !opts.shuffle && !opts.unsolved ? opts.pos : null, from = pos ? qpAt(ids, pos) : 0;
  quiz = { seq: (quiz?.seq || 0) + 1, title, ids, i: from, from, pos, ''',
'''  let pos = opts.pos && !opts.shuffle && !opts.unsolved ? opts.pos : null, from = pos ? qpAt(ids, pos) : 0;
  /*snap*/// 苦手リスト・復習などのしぼりこみ（並びが毎回かわる）は、前回の出題順ごと覚えて続きから（今もその条件に入る問題だけ）
  if (!pos && !opts.snap && opts.pos && opts.shuffle && !opts.unsolved) opts.snap = "s" + opts.pos;   // シャッフルの分野・回も出題順ごと続きから
  if (!pos && opts.snap) { pos = opts.snap; const r = qpSnap(ids, pos); ids = r.ids; from = r.from; }
  quiz = { seq: (quiz?.seq || 0) + 1, title, ids, i: from, from, pos, snap: !!opts.snap, '''),
('''function qpSave(){''',
'''/*snap*/function qpSnap(ids, key){
  const p = qpAll()[key];
  if (!p?.id || !Array.isArray(p.ids)) return { ids, from: 0 };
  const cur = new Set(ids), j = p.ids.indexOf(p.id);
  if (j < 0 || !cur.has(p.id)) return { ids, from: 0 };
  const keep = p.ids.filter(id => cur.has(id)), seen = new Set(keep);
  return { ids: keep.concat(ids.filter(id => !seen.has(id))), from: p.ids.slice(0, j).filter(id => cur.has(id)).length };
}
const snapNote = (ids, key) => { const r = qpSnap(ids, key); return r.from ? `・${r.from + 1}問目から続き` : ""; };
function qpSave(){'''),
('''  all[quiz.pos] = id ? { id, i: at, at: Date.now() } : { at: Date.now() };''',
'''  all[quiz.pos] = id ? { id, i: at, at: Date.now(), ...(quiz.snap ? { ids: quiz.ids } : {}) } : { at: Date.now() };'''),
('''{ shuffle: true });
    }
    case "go-weak"''', '''{ shuffle: true, snap: "r:" + (t.id === "go-review" ? "" : f) });
    }
    case "go-weak"'''),
('''weak, crowdOf), { weak: true });''', '''weak, crowdOf), { weak: true, snap: "w:" + f });'''),
('''return startQuiz("卒業した問題", Q.filter(q => weak[q.id]?.out && (!f || q.field === f)).map(q => q.id), { shuffle: true });''',
'''return startQuiz("卒業した問題", Q.filter(q => weak[q.id]?.out && (!f || q.field === f)).map(q => q.id), { shuffle: true, snap: "g:" + f });'''),
('''`苦手リストを全部解く（${list.length}問）`;''', '''`苦手リストを全部解く（${list.length}問）${snapNote(list.map(q => q.id), "w:" + f)}`;'''),
('''`全部解き直す（${list.length}問）`;''', '''`全部解き直す（${list.length}問）${snapNote(list.map(q => q.id), "r:" + f)}`;'''),
('''$("#grad-start").disabled = !grad.length;''', '''$("#grad-start").disabled = !grad.length; $("#grad-start").textContent = `卒業した問題をもう一度解く${snapNote(grad.map(q => q.id), "g:" + f)}`;'''),
]
for pg in PAGES:
    p = ROOT / pg / "index.html"; s = p.read_text()
    if "/*snap*/" in s: print(pg, "済み"); continue
    for a, b in REP:
        if s.count(a) != 1: sys.exit(f"{pg}: 見つからない/複数 {a[:50]!r}")
        s = s.replace(a, b)
    p.write_text(s); print(pg, "OK")
