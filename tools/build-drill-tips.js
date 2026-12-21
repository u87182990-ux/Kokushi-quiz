// 追加ドリルの tips.js を作る（2026-12-06）
//   tools/tips/<ドリル>.json（そのドリル用に書いた「こう解く」）＋ 過去問と同じ問題は kakomon/tips.json を使う
//   （選択肢の並びが過去問と同じときだけ。番号がずれると手順の「→ 3」などが合わなくなるため）
// 使い方: node tools/build-drill-tips.js   → そのあと python3 tools/offline-list.py
const fs = require("fs"), path = require("path");
const ROOT = path.dirname(__dirname);
const RES = ["kisod", "chiryod", "houka", "keisoku", "yamauchi", "shinohara", "sugiura", "ikou-bunya", "yosou79", "shoken", "mri"];
const CQ = ["chiryo", "chiryo-quiz"];
const K = {}; for (const q of JSON.parse(fs.readFileSync(path.join(ROOT, "kakomon/questions.json"))).questions) K[q.id] = q;
const KT = JSON.parse(fs.readFileSync(path.join(ROOT, "kakomon/tips.json")));
const strip = s => String(s).replace(/<[^>]+>|\s/g, "");
const sameOpts = (a, b) => a.length === b.length && a.every((x, i) => strip(x) === strip(b[i]));
const own = d => { const p = path.join(ROOT, "tools/tips", d + ".json"); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : {}; };
const out = (d, ids, T) => {
  const o = {}; for (const id of ids) if (T[id]) o[id] = T[id];
  fs.writeFileSync(path.join(ROOT, d, "tips.js"), "// 💡 こう解く（tools/build-drill-tips.js で作成。直接いじらない）\nwindow.KQTIPS = " + JSON.stringify(o) + ";\n");
  return Object.keys(o).length;
};
for (const d of RES) {
  global.window = {}; eval(fs.readFileSync(path.join(ROOT, d, "data.js"), "utf8"));
  const Q = window.QUIZ, T = own(d); let reuse = 0;
  for (const q of Q) if (!T[q.id] && q.kk && q.kk.same && KT[q.kk.id] && K[q.kk.id] && sameOpts(q.o, K[q.kk.id].choices)) { T[q.id] = KT[q.kk.id]; reuse++; }
  console.log(d, Q.length + "問中", out(d, Q.map(q => q.id), T), "（過去問から", reuse + "）");
}
for (const d of CQ) {
  let Q = JSON.parse(fs.readFileSync(path.join(ROOT, d, "questions.json"))); Q = Q.questions || Q;
  const T = own(d); let reuse = 0;
  for (const q of Q) if (!T[q.id] && q.from && KT[q.from] && K[q.from] && sameOpts(q.choices, K[q.from].choices)) { T[q.id] = KT[q.from]; reuse++; }
  console.log(d, Q.length + "問中", out(d, Q.map(q => q.id), T), "（過去問から", reuse + "）");
}
