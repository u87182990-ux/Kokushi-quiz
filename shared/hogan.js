/* 方眼の学習ツール（2026-12-22 りょうさん「方眼の12案と方眼デザインを全部入れて」）
 * どのページでも読む共通部品（問題ページは ui.js のあと、ホームは palette.js のあと）。
 *  1. 紙の種類（見た目が「方眼ノート」のときだけ。look.paper）… 背景と計算メモの柄だけ変える。問題カードは無地のまま
 *       ""=5mm方眼（今まで通り）／dot=ドット／cornell=コーネル（解説を キーワード｜解説｜1行まとめ に）／genko=原稿用紙
 *       keisen=罫線ノート／kokuban=黒板（深緑の地にうすい方眼）／graph=グラフ用紙（細かい目＋5マスごとの太線）／semilog=片対数
 *  2. （2026-12-23 停止・計算メモは手書きだけ）計算メモに「マス」「3段」「グラフ」を足す（手書きはそのまま。マス＝1マス1文字で桁・小数点・＝をそろえる、
 *     3段＝公式→代入→答え、グラフ＝T1・T2・半減期・PDDを目盛りつきの方眼に描く）
 *  3. KQHogan.graph(箱) … グラフの下じき（方眼ツールのページでも使う）
 * 設定：その他の「方眼の学習ツール」で、計算メモの方眼モード・復習マスを切れる（localStorage kq-hg-opt-v1）。
 */
(function () {
  if (window.KQHogan) return;
  var de = document.documentElement;
  var PAPERS = [
    ["", "5mm方眼", "今まで通りの方眼"], ["dot", "ドット", "線のかわりに点。長い文でもうるさくない"],
    ["cornell", "コーネル", "解説が キーワード｜解説｜1行まとめ に。復習向き"], ["keisen", "罫線ノート", "横線だけ。ふつうのノート"],
    ["genko", "原稿用紙", "マスがならぶ。誌面らしさ"], ["graph", "グラフ用紙", "細かい目＋5マスごとの太線"],
    ["semilog", "片対数", "縦が対数の目盛り。減衰・半減期のグラフ向き"], ["kokuban", "黒板", "深緑の地にうすい方眼。夜の集中に"]
  ];
  var OPT_K = "kq-hg-opt-v1";
  function opts() { try { return JSON.parse(localStorage.getItem(OPT_K) || "{}") || {}; } catch (e) { return {}; } }
  function opt(k) { return opts()[k] !== 0; }
  function setOpt(k, v) { var o = opts(); o[k] = v ? 1 : 0; try { localStorage.setItem(OPT_K, JSON.stringify(o)); } catch (e) {} }
  function look() { try { return (((window.KQ && KQ.avatar.get()) || {}).look) || {}; } catch (e) { return {}; } }
  function eff(l) { try { if (window.KQPal) return KQPal.eff(l); } catch (e) {} return l.theme || ""; }
  function paperOf(l) {
    l = l || look(); var t = eff(l);
    if (t !== "b" && t !== "g") return "";
    for (var i = 0; i < PAPERS.length; i++) if (PAPERS[i][0] && PAPERS[i][0] === l.paper) return l.paper;
    return "";
  }
  function apply(l) { var p = paperOf(l); if (p) de.dataset.paper = p; else delete de.dataset.paper; scanCornell(); }

  /* ---------- 紙の柄（背景・計算メモ・見本） ---------- */
  var G = "var(--paper,var(--ground,var(--bg,#f3f4ef)))";
  function semilog(H) {   // 片対数：1けた＝240px（見本は H）。1〜10の対数の位置に横線（10の線は濃く）
    var st = []; H = H || 240;
    for (var k = 1; k <= 9; k++) {
      var y = (H * (1 - Math.log(k) / Math.LN10)).toFixed(1), c = k === 1 ? "var(--hg-l3)" : k === 5 ? "var(--hg-l2)" : "var(--hg-l)";
      var y0 = (y - 1).toFixed(1);
      st.push("transparent " + y0 + "px", c + " " + y0 + "px", c + " " + y + "px", "transparent " + y + "px");
    }
    return "linear-gradient(to top," + st.join(",") + ")";
  }
  var PAT = {
    dot: ["radial-gradient(circle,var(--hg-l3) 1.1px,transparent 1.5px)", "20px 20px", "10px 10px"],
    cornell: ["linear-gradient(90deg,transparent 47px,var(--hg-m) 47px,var(--hg-m) 49px,transparent 49px),linear-gradient(var(--hg-l2) 1px,transparent 1px)", "100% 100%,100% 28px", "0 0,0 -1px"],
    keisen: ["linear-gradient(90deg,transparent 31px,var(--hg-l2) 31px,var(--hg-l2) 32px,transparent 32px),linear-gradient(var(--hg-l2) 1px,transparent 1px)", "100% 100%,100% 28px", "0 0,0 -1px"],
    genko: ["linear-gradient(var(--hg-l3) 1px,transparent 1px,transparent 23px,var(--hg-l3) 23px,var(--hg-l3) 24px,transparent 24px),linear-gradient(transparent 24px," + G + " 24px),linear-gradient(90deg,var(--hg-l3) 1px,transparent 1px)", "24px 30px,24px 30px,24px 30px", "-1px 0,-1px 0,-1px 0"],
    graph: ["linear-gradient(var(--hg-l2) 1px,transparent 1px),linear-gradient(90deg,var(--hg-l2) 1px,transparent 1px),linear-gradient(var(--hg-f) 1px,transparent 1px),linear-gradient(90deg,var(--hg-f) 1px,transparent 1px)", "30px 30px,30px 30px,6px 6px,6px 6px", "-1px -1px"],
    semilog: ["", "100% 240px,24px 100%", "0 0"],
    kokuban: ["linear-gradient(var(--hg-k) 1px,transparent 1px),linear-gradient(90deg,var(--hg-k) 1px,transparent 1px)", "24px 24px", "-1px -1px"]
  };
  PAT.semilog[0] = semilog() + ",linear-gradient(90deg,var(--hg-l) 1px,transparent 1px)";
  var CSS = 'html{--hg-a:var(--accent,var(--focus,#2747b0));--hg-l:color-mix(in srgb,var(--hg-a) 12%,transparent);--hg-l2:color-mix(in srgb,var(--hg-a) 22%,transparent);' +
    '--hg-l3:color-mix(in srgb,var(--hg-a) 34%,transparent);--hg-f:color-mix(in srgb,var(--hg-a) 7%,transparent);--hg-m:color-mix(in srgb,var(--hg-a) 45%,transparent);--hg-k:color-mix(in srgb,var(--ink,#eee) 11%,transparent);' +
    '--hg-mono:"JetBrains Mono",ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace}';
  Object.keys(PAT).forEach(function (k) {
    var p = PAT[k], decl = "background-image:" + p[0] + ";background-size:" + p[1] + ";background-position:" + p[2];
    CSS += 'html:root[data-paper="' + k + '"] body{' + decl + "}" +
      'html:root[data-paper="' + k + '"] .kqm-pad,html:root[data-paper="' + k + '"] .memo-pad{background-color:var(--sheet,#fff);' + decl + "}" +
      '.hg-sw[data-p="' + k + '"]{' + decl + "}";
  });
  CSS += '.hg-sw[data-p="semilog"]{background-image:' + semilog(46) + ',linear-gradient(90deg,var(--hg-l2) 1px,transparent 1px);background-size:100% 46px,12px 100%}' +
    '.hg-sw[data-p=""]{background-image:linear-gradient(var(--hg-l2) 1px,transparent 1px),linear-gradient(90deg,var(--hg-l2) 1px,transparent 1px);background-size:12px 12px}' +
    '.hg-sw[data-p="kokuban"],.pp-row .hg-sw[data-p="kokuban"]{background-color:#14342A!important;--hg-k:rgba(255,255,255,.12)}' +
    /* コーネル式の解説：左にキーワード、右に解説、下に1行まとめ */
    '.exp.hg-cn{display:grid;grid-template-columns:minmax(84px,26%) minmax(0,1fr);padding:0!important;overflow:hidden}' +
    '.hg-cn-kw{padding:16px 8px 16px 10px;border-right:2px solid var(--hg-m);font-size:13px;line-height:1.5;display:flex;flex-direction:column;gap:8px;min-width:0}' +
    '.hg-cn-kw b{font-size:11px;color:var(--sub,var(--muted));font-weight:700}' +
    '.hg-cn-kw span{display:block;padding:4px 8px;border:1px solid var(--hg-l3);border-radius:8px;background:var(--sheet,#fff);overflow-wrap:anywhere;font-weight:700}' +
    '.hg-cn-main{padding:16px;min-width:0}.hg-cn-main>:first-child{margin-top:0}' +
    '.hg-cn-sum{grid-column:1/-1;border-top:2px solid var(--hg-m);padding:10px 16px;font-size:14px;line-height:1.6}' +
    '.hg-cn-sum b{display:block;font-size:11px;color:var(--sub,var(--muted))}' +
    '@media (max-width:359px){.exp.hg-cn{grid-template-columns:1fr}.hg-cn-kw{border-right:0;border-bottom:2px solid var(--hg-m);flex-direction:row;flex-wrap:wrap}}' +
    /* 計算メモの種類（手書き・マス・3段・グラフ） */
    '.hg-seg{order:9;flex:1 1 100%;display:flex;gap:4px;padding:4px;border:1px solid var(--line,var(--rule,#cfd6de));border-radius:999px;background:var(--paper,var(--ground,transparent))}' +
    '.hg-sb{flex:1;min-width:0;height:36px;border:0;border-radius:999px;background:transparent;color:var(--sub,var(--muted));font:inherit;font-size:13px;font-weight:700;cursor:pointer;touch-action:manipulation}' +
    '.hg-sb[aria-pressed="true"]{background:var(--hg-a);color:var(--accent-ink,#fff)}' +
    '.kqm.off .hg-seg,.memo.off .hg-seg,.kqm.off .hg-panels,.memo.off .hg-panels{display:none}' +
    '.hg-m .kqm-pad,.hg-m .memo-pad,.hg-m .kqm-tool,.hg-m .mt.tool{display:none!important}' +
    '.hg-panels{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column}.hg-panels>[hidden]{display:none!important}' +
    '.hg-p{display:flex;flex-direction:column;gap:8px;padding:8px 10px 10px}' +
    '.hg-keys{display:flex;flex-wrap:wrap;gap:4px}' +
    '.hg-k{min-width:36px;height:36px;padding:0 8px;border:1px solid var(--line2,var(--rule,#c9d3de));border-radius:8px;background:var(--sheet,#fff);color:var(--ink);font:500 15px/1 var(--hg-mono);cursor:pointer;touch-action:manipulation}' +
    '.hg-k.w{font-family:inherit;font-size:13px;font-weight:700}' +
    '.hg-ta{display:block;box-sizing:border-box;width:100%;min-height:196px;margin:0;resize:vertical;border:1px solid var(--line,var(--rule,#cfd6de));border-radius:8px;' +
    'padding:0 1ch;font:500 18px/28px var(--hg-mono);letter-spacing:0;color:var(--ink);white-space:pre;overflow:auto;tab-size:4;' +
    'background-color:var(--sheet,#fff);background-image:linear-gradient(var(--hg-l2) 1px,transparent 1px),linear-gradient(90deg,var(--hg-l) 1px,transparent 1px);' +
    'background-size:1ch 28px;background-position:1ch -1px;background-attachment:local}' +
    '.hg-ta:focus{outline:2px solid var(--hg-a);outline-offset:1px}' +
    '.hg-ta.s{min-height:58px}' +
    '.hg-row{display:flex;flex-direction:column;gap:4px}.hg-row>b{font-size:13px}.hg-row>b small{font-weight:400;color:var(--sub,var(--muted));margin-left:4px}' +
    '.hg-chk{font-size:12px;color:var(--sub,var(--muted))}.hg-chk.on{color:var(--hg-a);font-weight:700}' +
    '.hg-note{margin:0;font-size:12px;line-height:1.6;color:var(--sub,var(--muted))}' +
    /* グラフの下じき */
    '.hg-gr{display:flex;flex-direction:column;gap:8px}' +
    '.hg-gr .hg-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px}' +
    '.hg-gr select,.hg-gr input[type=number]{font:inherit;font-size:16px;height:36px;padding:0 8px;border:1px solid var(--line2,var(--rule,#c9d3de));border-radius:8px;background:var(--sheet,#fff);color:var(--ink);max-width:100%}' +
    '.hg-gr input[type=number]{width:92px}' +
    '.hg-gr label{display:inline-flex;align-items:center;gap:4px}' +
    '.hg-gr svg{display:block;width:100%;height:auto;background:var(--sheet,#fff);border:1px solid var(--line,var(--rule,#cfd6de));border-radius:8px;touch-action:none}' +
    '.hg-gr .hg-read{font:500 14px/1.6 var(--hg-mono);min-height:22px}' +
    '.hg-lg{display:flex;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--sub,var(--muted))}.hg-lg i{display:inline-block;width:16px;height:3px;vertical-align:middle;margin-right:4px}';

  function addCss() { if (document.getElementById("hg-css")) return; var s = document.createElement("style"); s.id = "hg-css"; s.textContent = CSS; (document.head || de).appendChild(s); }
  addCss();
  apply();
  window.addEventListener("kq-avatar", function () { apply(); });

  /* ---------- コーネル式の解説 ---------- */
  var STOP = /^(正しい|選択肢|問題|以下|以上|場合|計算|答え|ここ|これ|それ|ため|よう|こと|もの|とき|ほう|ほか|まちがい|間違い|よくある間違い|解説|正解|不正解)$/;
  function keywords(txt) {
    var seen = {}, out = [], add = function (w, sc) { w = w.trim(); if (w.length < 2 || w.length > 14 || STOP.test(w)) return; if (!seen[w]) { seen[w] = { w: w, s: 0, i: out.length }; out.push(seen[w]); } seen[w].s += sc; };
    var m, re1 = /「([^」]{2,14})」/g; while ((m = re1.exec(txt))) add(m[1], 3);
    var re2 = /[ァ-ヶー・]{3,}/g; while ((m = re2.exec(txt))) add(m[0].replace(/^・|・$/g, ""), 2);
    var re3 = /[A-Za-z][A-Za-z0-9₀-₉⁰-⁹ᵐ\-\/]*[A-Za-z0-9₀-₉⁰-⁹]/g; while ((m = re3.exec(txt))) { var w0 = m[0]; if (w0.length >= 2 && !/^[a-z]{1,3}$/.test(w0) && !/^(k|M|G|T|m|μ|n|c)?(m|s|g|Hz|eV|Gy|Sv|Bq|Ci|J|W|V|A|T|L|Pa|Vp|As|h)(\/(k|M|m|μ)?(m|s|g|T|h|eV|kg|cm|min))?$/.test(w0)) add(w0, 2); }
    var re4 = /[一-龥々]{3,8}/g; while ((m = re4.exec(txt))) if (!/[約的等]$/.test(m[0])) add(m[0], 1);
    return out.sort(function (a, b) { return b.s - a.s || a.i - b.i; }).slice(0, 5).sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.w; });
  }
  function cornell(ex) {
    if (ex.classList.contains("hg-cn")) return;
    var main = document.createElement("div"); main.className = "hg-cn-main";
    while (ex.firstChild) main.appendChild(ex.firstChild);
    var p = main.querySelector(":scope>p") || main.querySelector("p:not(.zk *)") || main, raw = (p.textContent || "").replace(/\s+/g, " ").trim();
    var sum = (raw.match(/^[^。]*。?/) || [""])[0]; if (sum.length > 70) sum = sum.slice(0, 68) + "…";
    var src = main.cloneNode(true); src.querySelectorAll(".zk,figure,svg,.trap,.tip,.exp-h,h3,h4,b.mk").forEach(function (x) { x.remove(); });
    var kw = keywords(src.textContent || "");
    var a = document.createElement("div"); a.className = "hg-cn-kw"; a.setAttribute("aria-label", "キーワード");
    a.innerHTML = "<b>キーワード</b>" + (kw.length ? kw.map(function (w) { return "<span>" + esc(w) + "</span>"; }).join("") : "<span>—</span>");
    var s = document.createElement("div"); s.className = "hg-cn-sum"; s.innerHTML = "<b>1行まとめ</b>" + esc(sum || "—");
    ex.appendChild(a); ex.appendChild(main); ex.appendChild(s); ex.classList.add("hg-cn");
  }
  function uncornell(ex) {
    var main = ex.querySelector(":scope>.hg-cn-main"); if (!main) return;
    ex.querySelectorAll(":scope>.hg-cn-kw,:scope>.hg-cn-sum").forEach(function (x) { x.remove(); });
    while (main.firstChild) ex.insertBefore(main.firstChild, main);
    main.remove(); ex.classList.remove("hg-cn");
  }
  var busy = false;
  function scanCornell() {
    if (!document.body) return;
    busy = true;
    var on = de.dataset.paper === "cornell";
    document.querySelectorAll(on ? ".exp:not(.hg-cn)" : ".exp.hg-cn").forEach(function (ex) {
      if (!on) return uncornell(ex);
      if (!ex.textContent.trim() || ex.closest(".kqm,.memo")) return;
      cornell(ex);
    });
    busy = false;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- 計算メモ：マス・3段・グラフ ---------- */
  var MODES = [["pen", "手書き"], ["grid", "マス"], ["three", "3段"], ["graph", "グラフ"]];
  var MK = "kq-hg-memo-mode";
  var KEYS = ["×", "÷", "^", "√", "≒", "²", "³", "⁻", "π", "(", ")", "."];
  var wch = function (c) { return /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(c) ? 2 : 1; };
  function width(s) { var w = 0; for (var i = 0; i < s.length; i++) w += wch(s[i]); return w; }
  /* そろえる：「＝」なら ＝/≒ の位置、「小数点」なら最初の数の小数点（なければ数の終わり）を縦にそろえる */
  function align(text, by) {
    var lines = text.split("\n").map(function (l) { return l.replace(/^[ \u3000]+/, ""); });
    var pos = lines.map(function (l) {
      var i = -1;
      if (by === "=") i = l.search(/[=＝≒]/);
      else { var m = l.match(/\d+(\.\d+)?/); if (m) i = m.index + (m[1] ? m[0].indexOf(".") : m[0].length); }
      return i < 0 ? -1 : width(l.slice(0, i));
    });
    var mx = Math.max.apply(null, [-1].concat(pos)); if (mx < 0) return text;
    return lines.map(function (l, i) { return pos[i] < 0 ? l : new Array(mx - pos[i] + 1).join(" ") + l; }).join("\n");
  }
  function insert(ta, s) {
    ta.focus();
    var a = ta.selectionStart, b = ta.selectionEnd;
    if (ta.setRangeText) ta.setRangeText(s, a, b, "end"); else ta.value = ta.value.slice(0, a) + s + ta.value.slice(b);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function memoAugment(box) {
    if (box.dataset.hg) return;
    var bar = box.querySelector(".kqm-bar,.memo-bar"), pad = box.querySelector(".kqm-pad,.memo-pad");
    if (!bar || !pad) return;
    box.dataset.hg = "1";
    var seg = document.createElement("div"); seg.className = "hg-seg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "メモの種類");
    seg.innerHTML = MODES.map(function (m) { return '<button type="button" class="hg-sb" data-hgm="' + m[0] + '">' + m[1] + "</button>"; }).join("");
    bar.appendChild(seg);
    var wrap = document.createElement("div"); wrap.className = "hg-panels";
    var keys = '<div class="hg-keys">' + KEYS.map(function (k) { return '<button type="button" class="hg-k" data-ins="' + k + '">' + k + "</button>"; }).join("") + "</div>";
    wrap.innerHTML =
      '<div class="hg-p" data-p="grid" hidden>' + keys +
      '<textarea class="hg-ta" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="マスの計算メモ" placeholder="1マスに1文字。例\n f＝42.58×1.5\n  ＝63.87 MHz"></textarea>' +
      '<div class="hg-keys"><button type="button" class="hg-k w" data-al="=">＝をそろえる</button><button type="button" class="hg-k w" data-al=".">小数点をそろえる</button><button type="button" class="hg-k w" data-clr>全部消す</button></div>' +
      '<p class="hg-note">数字は1マスに1つ。「そろえる」を押すと、＝や小数点が縦一列になって、けたのまちがいに気づきやすくなります。</p></div>' +
      '<div class="hg-p" data-p="three" hidden>' + keys +
      '<div class="hg-row"><b>① 公式<small>文字のまま</small></b><textarea class="hg-ta s" wrap="off" spellcheck="false" data-r="0" aria-label="公式" placeholder="例 f＝γ×B×δ"></textarea></div>' +
      '<div class="hg-row"><b>② 代入<small>数字と単位を入れる</small></b><textarea class="hg-ta s" wrap="off" spellcheck="false" data-r="1" aria-label="代入" placeholder="例 ＝42.58MHz/T×1.5T×3.5ppm"></textarea></div>' +
      '<div class="hg-row"><b>③ 答え<small>単位まで書く</small></b><textarea class="hg-ta s" wrap="off" spellcheck="false" data-r="2" aria-label="答え" placeholder="例 ＝224 Hz"></textarea><span class="hg-chk" aria-live="polite">単位も書こう</span></div>' +
      '<div class="hg-keys"><button type="button" class="hg-k w" data-clr>全部消す</button></div></div>' +
      '<div class="hg-p" data-p="graph" hidden></div>';
    pad.parentNode.insertBefore(wrap, pad.nextSibling);
    var last = null, gBuilt = false;
    wrap.addEventListener("focusin", function (e) { if (e.target.matches("textarea")) last = e.target; });
    wrap.addEventListener("keydown", function (e) { e.stopPropagation(); });
    wrap.addEventListener("keyup", function (e) { e.stopPropagation(); });
    wrap.addEventListener("pointerdown", function (e) { if (e.target.closest(".hg-k")) e.preventDefault(); });   // ボタンでキーボードが閉じないように
    wrap.addEventListener("input", function (e) {
      if (e.target.dataset.r === "2") { var c = wrap.querySelector(".hg-chk"), ok = /[A-Za-zΩμ%℃]/.test(e.target.value); c.textContent = ok ? "✓ 単位あり" : "単位も書こう"; c.classList.toggle("on", ok); }
    });
    wrap.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      e.stopPropagation();
      var p = b.closest(".hg-p"), ta = (last && p.contains(last)) ? last : p.querySelector("textarea");
      if (b.dataset.ins) insert(ta, b.dataset.ins);
      if (b.dataset.al) { var t = p.querySelector("textarea"); t.value = align(t.value, b.dataset.al); }
      if (b.hasAttribute("data-clr")) { p.querySelectorAll("textarea").forEach(function (x) { x.value = ""; }); var c = p.querySelector(".hg-chk"); if (c) { c.textContent = "単位も書こう"; c.classList.remove("on"); } }
    });
    function set(m) {
      if (!MODES.some(function (x) { return x[0] === m; })) m = "pen";
      seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.hgm === m)); });
      wrap.querySelectorAll(".hg-p").forEach(function (p) { p.hidden = p.dataset.p !== m; });
      wrap.hidden = m === "pen";
      box.classList.toggle("hg-m", m !== "pen");
      if (m === "graph" && !gBuilt) { gBuilt = true; graph(wrap.querySelector('[data-p="graph"]'), { compact: 1 }); }
      try { localStorage.setItem(MK, m); } catch (e) {}
      if (m === "pen") window.dispatchEvent(new Event("resize"));
    }
    seg.addEventListener("click", function (e) { var b = e.target.closest("button[data-hgm]"); if (!b) return; e.stopPropagation(); set(b.dataset.hgm); });
    box.addEventListener("kq-memo-new", function () { wrap.querySelectorAll("textarea").forEach(function (x) { x.value = ""; }); var c = wrap.querySelector(".hg-chk"); if (c) { c.textContent = "単位も書こう"; c.classList.remove("on"); } });
    var m0 = "pen"; try { m0 = localStorage.getItem(MK) || "pen"; } catch (e) {}
    set(m0);
  }
  /* 2026-12-23 りょうさん「計算メモは今まで通りの手書きだけに」→ マス・3段・グラフは計算メモに出さない（全員）。
     memoAugment は残すが呼ばない。グラフの下じきは方眼ツール（hogan/）で使える */
  function scanMemo() {}

  /* ---------- グラフの下じき ---------- */
  var TIS = [["脂肪", 260, 80], ["肝臓", 500, 40], ["筋肉", 870, 45], ["白質", 780, 90], ["灰白質", 900, 100], ["脳脊髄液", 3000, 1500]];
  var NUC = [["⁹⁹ᵐTc", 6.01, "時間"], ["¹⁸F", 110, "分"], ["¹²³I", 13.2, "時間"], ["¹³¹I", 8.02, "日"], ["²⁰¹Tl", 73, "時間"], ["⁶⁷Ga", 78.3, "時間"], ["¹⁹²Ir", 73.8, "日"], ["⁶⁰Co", 5.27, "年"], ["¹³⁷Cs", 30.1, "年"]];
  /* PDD（光子線・10×10 cm・SSD 100 cm）の目安。教科書の表のおおよその値をつないだもの */
  var PDD = { "6MV": [[0, 20], [0.5, 75], [1, 95], [1.5, 100], [2, 99], [3, 95], [5, 86.5], [10, 67], [15, 51], [20, 38.5], [25, 29.5], [30, 22.5]],
    "10MV": [[0, 14], [0.5, 55], [1, 80], [1.5, 92], [2, 98], [2.5, 100], [3, 99], [5, 92], [10, 74], [15, 58], [20, 45.5], [25, 35.5], [30, 27.5]] };
  function lerp(tb, x) { for (var i = 1; i < tb.length; i++) if (x <= tb[i][0]) { var a = tb[i - 1], b = tb[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return tb[tb.length - 1][1]; }
  function nice(v) { var e = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  function fmtN(v) { return Math.abs(v) >= 100 ? String(Math.round(v)) : Math.abs(v) >= 10 ? v.toFixed(1).replace(/\.0$/, "") : v.toFixed(2).replace(/0$/, "").replace(/\.0$/, ""); }
  function graph(host, o) {
    o = o || {};
    host.classList.add("hg-gr");
    host.innerHTML =
      '<div class="hg-ctl"><label>グラフ <select data-g="kind"><option value="t1">T1回復（MRI）</option><option value="t2">T2減衰（MRI）</option><option value="hl">半減期（減衰）</option><option value="pdd">PDD（光子線）</option></select></label>' +
      '<label data-for="log"><input type="checkbox" data-g="log"> 片対数</label></div>' +
      '<div class="hg-ctl" data-g="params"></div>' +
      '<svg viewBox="0 0 340 240" role="img" aria-label="グラフ"></svg>' +
      '<div class="hg-read" aria-live="polite">グラフをタップ（なぞる）と、その点の値が出ます</div>' +
      '<div class="hg-lg"></div><p class="hg-note"></p>';
    var $ = function (s) { return host.querySelector(s); }, svg = $("svg"), st = { kind: "t1", a: 3, b: 5, n: 0, e: "6MV", e2: "10MV", log: false, va: null, vb: null };
    var X0 = 44, Y0 = 12, PW = 284, PH = 196;
    function tisOpts(sel) { return TIS.map(function (t, i) { return '<option value="' + i + '"' + (i === sel ? " selected" : "") + ">" + t[0] + "</option>"; }).join(""); }
    function params() {
      var p = $('[data-g="params"]'), k = st.kind;
      $('[data-for="log"]').hidden = !(k === "t2" || k === "hl");
      if (k === "t1" || k === "t2") p.innerHTML = '<label>A <select data-g="a">' + tisOpts(st.a) + '</select></label><label>B <select data-g="b"><option value="-1">なし</option>' + tisOpts(st.b) + "</select></label>" +
        '<label>または <input type="number" inputmode="decimal" min="1" data-g="va" placeholder="ms"> ms</label>';
      if (k === "hl") p.innerHTML = '<label>核種 <select data-g="n">' + NUC.map(function (x, i) { return '<option value="' + i + '"' + (i === st.n ? " selected" : "") + ">" + x[0] + "（" + x[1] + x[2] + "）</option>"; }).join("") + "</select></label>";
      if (k === "pdd") p.innerHTML = '<label>A <select data-g="e"><option>6MV</option><option>10MV</option></select></label><label>B <select data-g="e2"><option value="">なし</option><option>6MV</option><option>10MV</option></select></label>';
      if (k === "pdd") { $('[data-g="e"]').value = st.e; $('[data-g="e2"]').value = st.e2; }
    }
    function model() {
      var k = st.kind, cs = [], xmax, xu, marks = [], note = "";
      if (k === "t1" || k === "t2") {
        var A = st.va ? ["入力", st.va, st.va] : TIS[st.a], B = st.b >= 0 && !st.va ? TIS[st.b] : null, i = k === "t1" ? 1 : 2;
        var T = [A].concat(B ? [B] : []), mx = Math.max.apply(null, T.map(function (t) { return t[i]; }));
        xmax = nice(Math.min(k === "t1" ? 5000 : 3000, mx * 3)); xu = "ms";
        T.forEach(function (t) { var tc = t[i]; cs.push({ n: t[0] + (k === "t1" ? " T1=" : " T2=") + tc + "ms", f: k === "t1" ? function (x) { return 100 * (1 - Math.exp(-x / tc)); } : function (x) { return 100 * Math.exp(-x / tc); }, tc: tc }); });
        marks.push({ y: k === "t1" ? 63.2 : 36.8, x: cs[0].tc, t: k === "t1" ? "t＝T1で63%" : "t＝T2で37%" });
        note = k === "t1" ? "縦はもとにもどった縦磁化（%）。T1＝63%までもどる時間。T1が短い組織ほど早く上がる＝T1強調で白い。値は1.5Tの目安で、教科書によって少しちがいます。"
          : "縦は残っている横磁化（%）。T2＝37%まで減る時間。T2が長い組織ほどゆっくり減る＝T2強調で白い。片対数にすると、まっすぐな線になります。値は1.5Tの目安です。";
      } else if (k === "hl") {
        var N = NUC[st.n], h = N[1]; xmax = nice(h * 5); xu = N[2];
        cs.push({ n: N[0] + " 半減期 " + h + N[2], f: function (x) { return 100 * Math.pow(2, -x / h); } });
        marks.push({ y: 50, x: h, t: "半減期で50%" }); marks.push({ y: 25, x: 2 * h, t: "2倍で25%" });
        note = "縦は残っている放射能（%）。半減期ごとに半分になります。片対数にすると、まっすぐな線（かたむき＝崩壊定数λ）になります。";
      } else {
        xmax = 30; xu = "cm";
        [st.e].concat(st.e2 && st.e2 !== st.e ? [st.e2] : []).forEach(function (e) { cs.push({ n: e + "（10×10cm・SSD100cm）", f: function (x) { return lerp(PDD[e], x); } }); });
        marks.push({ y: lerp(PDD[st.e], 10), x: 10, t: "深さ10cmで約" + Math.round(lerp(PDD[st.e], 10)) + "%" });
        note = "縦は深部量百分率（PDD・%）。エネルギーが高いほど最大線量の深さ（dmax）が深く、深い所まで届きます。値はおおよその目安です。";
      }
      return { cs: cs, xmax: xmax, xu: xu, marks: marks, note: note, log: st.log && (k === "t2" || k === "hl") };
    }
    var M;
    function sx(x) { return X0 + x / M.xmax * PW; }
    function sy(v) { if (M.log) { var l = Math.log(Math.max(0.1, v)) / Math.LN10 + 1; return Y0 + PH - l / 3 * PH; } return Y0 + PH - v / 100 * PH; }
    var COL = ["var(--hg-a)", "var(--ink,#333)"];
    function draw() {
      M = model();
      var g = [], i, x, v;
      for (i = 0; i <= 20; i++) { x = X0 + PW * i / 20; g.push('<line x1="' + x + '" y1="' + Y0 + '" x2="' + x + '" y2="' + (Y0 + PH) + '" stroke="var(' + (i % 4 ? "--hg-l" : "--hg-l3") + ')"/>'); }
      if (M.log) { for (var d = 0; d < 3; d++) for (var k = 1; k <= 10; k++) { v = k * Math.pow(10, d - 1); var y = sy(v); g.push('<line x1="' + X0 + '" y1="' + y + '" x2="' + (X0 + PW) + '" y2="' + y + '" stroke="var(' + (k === 1 || k === 10 ? "--hg-l3" : "--hg-l") + ')"/>'); } }
      else for (i = 0; i <= 20; i++) { var yy = Y0 + PH * i / 20; g.push('<line x1="' + X0 + '" y1="' + yy + '" x2="' + (X0 + PW) + '" y2="' + yy + '" stroke="var(' + (i % 4 ? "--hg-l" : "--hg-l3") + ')"/>'); }
      var lab = [], T = 'font-size="10" fill="var(--sub,var(--muted,#666))" font-family="var(--hg-mono)"';
      (M.log ? [0.1, 0.5, 1, 5, 10, 50, 100] : [0, 20, 40, 60, 80, 100]).forEach(function (v) { lab.push("<text " + T + ' x="' + (X0 - 4) + '" y="' + (sy(v) + 3) + '" text-anchor="end">' + v + "</text>"); });
      for (i = 0; i <= 5; i++) lab.push("<text " + T + ' x="' + sx(M.xmax * i / 5) + '" y="' + (Y0 + PH + 14) + '" text-anchor="middle">' + fmtN(M.xmax * i / 5) + "</text>");
      lab.push("<text " + T + ' x="' + (X0 + PW) + '" y="' + (Y0 + PH + 26) + '" text-anchor="end">' + M.xu + "</text>");
      lab.push("<text " + T + ' x="4" y="' + (Y0 + 8) + '">%</text>');
      var ln = M.cs.map(function (c, j) { var pts = []; for (var s = 0; s <= 140; s++) { var xx = M.xmax * s / 140; pts.push(sx(xx).toFixed(1) + "," + sy(c.f(xx)).toFixed(1)); } return '<polyline fill="none" stroke="' + COL[j] + '" stroke-width="2.4"' + (j ? ' stroke-dasharray="6 4"' : "") + ' points="' + pts.join(" ") + '"/>'; });
      var mk = M.marks.filter(function (m) { return m.x <= M.xmax; }).map(function (m) { return '<line x1="' + X0 + '" y1="' + sy(m.y) + '" x2="' + sx(m.x) + '" y2="' + sy(m.y) + '" stroke="var(--hg-m)" stroke-dasharray="3 3"/><line x1="' + sx(m.x) + '" y1="' + sy(m.y) + '" x2="' + sx(m.x) + '" y2="' + (Y0 + PH) + '" stroke="var(--hg-m)" stroke-dasharray="3 3"/><circle cx="' + sx(m.x) + '" cy="' + sy(m.y) + '" r="3.5" fill="var(--hg-a)"/>'; });
      svg.innerHTML = g.join("") + '<rect x="' + X0 + '" y="' + Y0 + '" width="' + PW + '" height="' + PH + '" fill="none" stroke="var(--hg-m)"/>' + mk.join("") + ln.join("") + lab.join("") + '<g data-cur></g>';
      $(".hg-lg").innerHTML = M.cs.map(function (c, j) { return '<span><i style="background:' + COL[j] + (j ? ";background:repeating-linear-gradient(90deg," + COL[j] + " 0 6px,transparent 6px 10px)" : "") + '"></i>' + esc(c.n) + "</span>"; }).join("") + M.marks.map(function (m) { return "<span>● " + m.t + "</span>"; }).join("");
      $(".hg-note").textContent = M.note;
      $(".hg-read").textContent = "グラフをタップ（なぞる）と、その点の値が出ます";
    }
    function read(e) {
      var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 340;
      if (px < X0 || px > X0 + PW) return;
      var x = (px - X0) / PW * M.xmax, cur = svg.querySelector("[data-cur]");
      cur.innerHTML = '<line x1="' + px + '" y1="' + Y0 + '" x2="' + px + '" y2="' + (Y0 + PH) + '" stroke="var(--ink,#333)" stroke-width="1"/>' +
        M.cs.map(function (c, j) { return '<circle cx="' + px + '" cy="' + sy(c.f(x)) + '" r="4" fill="var(--sheet,#fff)" stroke="' + COL[j] + '" stroke-width="2"/>'; }).join("");
      $(".hg-read").textContent = fmtN(x) + " " + M.xu + "： " + M.cs.map(function (c, j) { return (M.cs.length > 1 ? "ABCD"[j] + " " : "") + fmtN(c.f(x)) + "%"; }).join("　");
    }
    var down = false;
    svg.addEventListener("pointerdown", function (e) { down = true; try { svg.setPointerCapture(e.pointerId); } catch (x) {} read(e); });
    svg.addEventListener("pointermove", function (e) { if (down || e.pointerType === "mouse") read(e); });
    svg.addEventListener("pointerup", function () { down = false; });
    svg.addEventListener("pointercancel", function () { down = false; });
    host.addEventListener("change", function (e) {
      var k = e.target.dataset.g; if (!k) return;
      if (k === "kind") { st.kind = e.target.value; st.va = null; params(); }
      else if (k === "log") st.log = e.target.checked;
      else if (k === "va") st.va = +e.target.value > 0 ? +e.target.value : null;
      else if (k === "e" || k === "e2") st[k] = e.target.value;
      else st[k] = +e.target.value;
      draw();
    });
    params(); draw();
    return { set: function (k) { $('[data-g="kind"]').value = k; st.kind = k; params(); draw(); } };
  }

  /* ---------- ページの変化を見て、メモとコーネルを足す ---------- */
  var tm = 0;
  function scan() { tm = 0; scanMemo(); if (de.dataset.paper === "cornell") scanCornell(); }
  function boot() {
    scan();
    new MutationObserver(function () { if (busy || tm) return; tm = requestAnimationFrame(scan); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) boot(); else document.addEventListener("DOMContentLoaded", boot);

  window.KQHogan = { PAPERS: PAPERS, apply: apply, paperOf: paperOf, opt: opt, setOpt: setOpt, graph: graph, align: align, keywords: keywords };
})();
