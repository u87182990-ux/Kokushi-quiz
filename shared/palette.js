/* 色テーマ（2026-12-22 りょうさん・島田さん）。見た目が「標準」か「シンプル」のときだけ効く。
   ・look.pal  … 色（下の PALS の id。なし＝old 青（いつもの標準・色を当てない）。2026-12-22 りょうさん「にぎやかは青を標準に」）
   ・look.subj … 科目ごとの色（なし/true＝オン）。オンなら各ドリルは SUBJ の色、ホームと過去問は選んだ色
   正解の緑・不正解の赤・計算メモの青ペンはどの色でも同じ。ダークは選んだ色から自動で作る。夜の2色は昼も暗い。
   ホーム（index.html）と問題ページ（quiz-skin.js の前で読む）の両方で使う。 */
(function () {
  var PALS = [
    { id: "sage", g: "落ち着き", n: "セージ×クリーム", bg: "#E8F0E6", a: "#2F6B4F", s: "#C9A227" },
    { id: "slate", g: "落ち着き", n: "スレート×琥珀", bg: "#E9ECF0", a: "#3D5266", s: "#D99A2B" },
    { id: "kinari", g: "落ち着き", n: "生成り×茶×朱", bg: "#F7EDE3", a: "#8A5A3B", s: "#C24B2E" },
    { id: "odo", g: "落ち着き", n: "黄土×チャコール", bg: "#F4EEDC", a: "#8A6D1F", s: "#3A3A36" },
    { id: "shu", g: "落ち着き", n: "原稿用紙の朱", bg: "#FDF6EE", a: "#C24B2E", s: "#E8B49A" },
    { id: "momo", g: "落ち着き", n: "桃×クリーム", bg: "#FBEDE6", a: "#B85C4A", s: "#8A6A4F" },
    { id: "sakura", g: "かわいい", n: "さくらミルク", bg: "#FDEEF2", a: "#C25577", s: "#F2B8C6" },
    { id: "peach", g: "かわいい", n: "ピーチソーダ", bg: "#FFF0E6", a: "#C85A38", s: "#F6C39A" },
    { id: "lavender", g: "かわいい", n: "ラベンダーミルク", bg: "#F1EBFA", a: "#7A5FA8", s: "#CBB8E8" },
    { id: "mint", g: "かわいい", n: "ミントマシュマロ", bg: "#E6F6F0", a: "#2E8B74", s: "#F2A9B8" },
    { id: "old", g: "青", n: "青（標準）", bg: "#EEF2F6", a: "#1D6FD8", s: "#7FD3FF" },
    { id: "sky", g: "青", n: "スカイミルク", bg: "#E8F3FC", a: "#2F6FAE", s: "#A8CFEF" },
    { id: "ice", g: "青", n: "アイスブルー", bg: "#EAF6FA", a: "#1F7A9B", s: "#8FD0DE" },
    { id: "royal", g: "青", n: "ロイヤルブルー", bg: "#E9ECFA", a: "#3B4FA0", s: "#9AA8E0" },
    /* 「方眼ノート・セージ」（見た目 g）専用。色の丸には出さない */
    { id: "hogan", g: "", n: "方眼ノート・セージ", bg: "#F7FAF3", a: "#4E7D66", s: "#8DB39E", hide: 1 },
    { id: "deep", g: "夜", n: "深緑×黄", bg: "#14342A", a: "#E9C46A", s: "#7FB69E", night: 1 },
    { id: "navy", g: "夜", n: "ネイビー×金", bg: "#16283F", a: "#E9C46A", s: "#6FA8D8", night: 1 }
  ];
  /* 科目ごとの色（背景・強調）。フォルダ名で決まる */
  var SUBJ = {
    mri: ["#ECE7F5", "#5B3E8A"], houka: ["#E0F2F0", "#0F766E"],
    chiryo: ["#F3E8EC", "#7A3352"], "chiryo-quiz": ["#F3E8EC", "#7A3352"], chiryod: ["#F3E8EC", "#7A3352"],
    "ikou-bunya": ["#E9ECF0", "#3D5266"], shinohara: ["#E9ECF0", "#3D5266"],
    sugiura: ["#E6EAF7", "#3B4FA0"], shoken: ["#E6EAF7", "#3B4FA0"],
    kisod: ["#FBEDE6", "#B85C4A"], kisoi: ["#FBEDE6", "#B85C4A"],
    yosou79: ["#F7EDE3", "#C24B2E"], keisoku: ["#F4EEDC", "#8A6D1F"]
  };
  var hx = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  var mix = function (a, b, w) { var x = hx(a), y = hx(b); return "#" + x.map(function (v, i) { return ("0" + Math.round(v * (1 - w) + y[i] * w).toString(16)).slice(-2); }).join(""); };
  var rgba = function (h, o) { return "rgba(" + hx(h).join(",") + "," + o + ")"; };
  /* 明るさ（OKLCH の L、0〜1）。ダークの強調色を全部の色で同じ明るさにそろえるのに使う */
  function okL(h) {
    var c = hx(h).map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    var l = Math.cbrt(.4122214708 * c[0] + .5363325363 * c[1] + .0514459929 * c[2]), m = Math.cbrt(.2119034982 * c[0] + .6806995451 * c[1] + .1073969566 * c[2]), s = Math.cbrt(.0883024619 * c[0] + .2817188376 * c[1] + .6299787005 * c[2]);
    return .2104542553 * l + .793617785 * m - .0040720468 * s;
  }
  /* 白をまぜて明るさ L になるまで上げる（2026-12-22 りょうさん：ダークで緑が暗く見えた→どの色も同じ明るさに） */
  function lift(A, L) { for (var w = 0; w < .9; w += .02) { var x = mix(A, "#ffffff", w); if (okL(x) >= L) return x; } return mix(A, "#ffffff", .9); }
  var DK = "#121614", DS = "#1a1f1c";
  /* p=地 s=カード i=文字 u=補足 l=線 l2=濃い線 a=強調 ai=強調の上の文字 as=強調の薄い色 b=濃いパネル g=差し色 w=温かい数字 h0-h4=カレンダー */
  /* 白い文字をのせても読める濃さ（明暗差4.5以上）まで、強調色を少しだけ濃くする（2026-12-22：さくら・ピーチ・ミントが4.2〜4.3だった） */
  function lumY(h) { var c = hx(h).map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function ink45(A) { for (var w = 0; w < .5; w += .02) { var x = mix(A, "#000000", w); if (1.05 / (lumY(x) + .05) >= 4.6) return x; } return mix(A, "#000000", .5); }
  function light(B, A, S) {
    A = ink45(A);
    return { p: B, s: "#FFFDF8", i: "#1d2521", u: "#5c6660", l: mix(A, B, .82), l2: mix(A, B, .68), a: A, ai: "#ffffff", as: mix(A, "#ffffff", .86),
      b: mix(A, "#000000", .25), g: S, w: mix(S, "#000000", .15), pb: "#1d6fd8",
      h: [mix(A, B, .88), mix(A, "#ffffff", .7), mix(A, "#ffffff", .45), mix(A, "#ffffff", .15), mix(A, "#000000", .2)], bar: "rgba(255,253,248,.92)", dark: 0 };
  }
  function dark(B, A, S) {
    return { p: mix(A, DK, .88), s: mix(A, DS, .86), i: "#e7ece9", u: "#a0aaa4", l: mix(A, DS, .7), l2: mix(A, DS, .6), a: lift(A, .78), ai: DK, as: mix(A, DS, .72),
      b: mix(A, DK, .55), g: S, w: mix(S, "#ffffff", .25), pb: "#7fb2ff",
      h: [mix(A, DS, .8), mix(A, DS, .55), mix(A, DS, .3), mix(A, "#ffffff", .2), mix(A, "#ffffff", .45)], bar: rgba(mix(A, DK, .88), .9), dark: 1 };
  }
  function night(B, A, S) {   // 昼も暗い：地そのものが濃い色
    return { p: B, s: mix(B, "#ffffff", .07), i: "#eef2ee", u: mix(S, "#ffffff", .35), l: mix(B, "#ffffff", .16), l2: mix(B, "#ffffff", .26), a: A, ai: B, as: mix(A, B, .78),
      b: mix(B, "#000000", .3), g: S, w: A, pb: "#7fb2ff",
      h: [mix(B, "#ffffff", .1), mix(A, B, .7), mix(A, B, .5), mix(A, B, .25), A], bar: rgba(B, .92), dark: 1 };
  }
  function homeVars(c) {
    return ["--paper:" + c.p, "--sheet:" + c.s, "--ink:" + c.i, "--sub:" + c.u, "--line:" + c.l, "--line2:" + c.l2, "--accent:" + c.a, "--accent-ink:" + c.ai,
      "--accent-soft:" + c.as, "--box:" + c.b, "--glow:" + c.g, "--warm:" + c.w, "--bar:" + c.bar,
      "--h0:" + c.h[0], "--h1:" + c.h[1], "--h2:" + c.h[2], "--h3:" + c.h[3], "--h4:" + c.h[4]].join(";");
  }
  function quizVars(c) {
    return ["--paper:" + c.p, "--sheet:" + c.s, "--ink:" + c.i, "--sub:" + c.u, "--line:" + c.l, "--line2:" + c.l2,
      "--accent:" + c.a, "--accent-ink:" + c.ai, "--accent-soft:" + c.as, "--mark:" + c.a, "--mark-soft:" + c.as, "--pen-blue:" + c.pb,
      "--box:" + c.b, "--box-ink:#ffffff", "--box-sub:" + mix(c.b, "#ffffff", .65), "--glow:" + c.g, "--u-accent:" + c.a, "--u-accent-soft:" + c.as,
      "--ground:" + c.p, "--grid:" + c.l, "--muted:" + c.u, "--rule:" + c.l, "--chip:" + c.as, "--focus:" + c.a,
      "--bg:" + c.p, "--card:" + c.s, "--soft:" + c.as,
      "--u-ink:" + c.i, "--u-muted:" + c.u, "--u-surface:" + c.s, "--u-line:" + c.l, "--u-soft:" + c.as].join(";");
  }
  function tabVars(c) { return "--kt-bg:" + rgba(c.s, .94) + ";--kt-line:" + c.l + ";--kt-sub:" + c.u + ";--kt-on:" + c.a + ";--kt-on-bg:" + c.as + ";--kt-shadow:none"; }

  /* 方眼ノート・セージ（見た目 g、2026-12-22 りょうさん・comparison.png の1番を直したもの）
     色はセージだけ（主色 #4E7D66・白文字4.7:1）。金・橙は使わない。ほかに残る色は 正解の緑・不正解の赤・計算メモの赤ペン青ペン だけ。
     柄は背景と計算メモだけで、どちらも同じ方眼（24pxマス＋5マスごとに少し濃い線）。問題カードは無地。 */
  var HL = { p: "#F7FAF3", s: "#FFFFFF", i: "#1F2A24", u: "#56625B", l: "#D3DED5", l2: "#B5C7BA", a: "#4E7D66", ai: "#FFFFFF", as: "#E7F0E9",
    b: "#46705B", g: "#8DB39E", w: "#4E7D66", pb: "#1d6fd8", h: ["#E4ECE5", "#C9DCCF", "#9DBFAA", "#6E9C82", "#46705B"], bar: "rgba(247,250,243,.92)", dark: 0 };
  var HD = { p: "#141A17", s: "#1D2521", i: "#E8EEEA", u: "#B4C1B9", l: "#3A4841", l2: "#4C5D54", a: "#9CC5AE", ai: "#141A17", as: "#263630", b: "#22302A", g: "#7FA893", w: "#9CC5AE", pb: "#7fb2ff",
    h: ["#26302B", "#2F4A3C", "#3F6A55", "#6E9C82", "#9CC5AE"], bar: "rgba(20,26,23,.92)", dark: 1 };
  var GRID = "background-image:linear-gradient(var(--hg2) 1px,transparent 1px),linear-gradient(90deg,var(--hg2) 1px,transparent 1px),linear-gradient(var(--hg) 1px,transparent 1px),linear-gradient(90deg,var(--hg) 1px,transparent 1px);background-size:120px 120px,120px 120px,24px 24px,24px 24px;background-position:-1px -1px";
  /* 方眼の線と★の濃さは、えらんだ色の主色から作る（セージなら前と同じ見え方） */
  var HOGAN = "html.kq-hogan{--hg:color-mix(in srgb,var(--accent) 8%,transparent);--hg2:color-mix(in srgb,var(--accent) 15%,transparent);--lv1:color-mix(in srgb,var(--accent) 55%,var(--sheet));--lv2:color-mix(in srgb,var(--accent) 80%,var(--sheet));--lv3:var(--accent)}" +
    'html.kq-hogan[data-theme="dark"]{--hg:color-mix(in srgb,var(--accent) 7%,transparent);--hg2:color-mix(in srgb,var(--accent) 13%,transparent)}' +
    "html.kq-hogan body{background-color:var(--paper,var(--ground,var(--bg)));" + GRID + "}" +
    /* 計算メモ：背景と同じ方眼。案内の文字は地を敷いて読めるように */
    "html.kq-hogan .kqm-pad,html.kq-hogan .memo-pad{background-color:var(--sheet);" + GRID + "}" +
    "html.kq-hogan .kqm-hint,html.kq-hogan .memo-hint{left:50%;right:auto;transform:translateX(-50%);width:max-content;max-width:90%;padding:4px 8px;border-radius:8px;background:var(--sheet);color:var(--sub)}" +
    /* 今日やること：塗りつぶしをやめて、うすいセージの地＋左の線（ダークでも反転しない） */
    "html.kq-hogan .todo:not(.night):not(.done){background:var(--accent-soft);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line2),inset 4px 0 0 var(--accent)}" +
    "html.kq-hogan .todo:not(.night):not(.done) .ic{background:var(--accent);color:var(--accent-ink)}" +
    "html.kq-hogan .todo:not(.night):not(.done) small{opacity:1;color:var(--sub)}" +
    "html.kq-hogan .todo:not(.night):not(.done)::after{color:var(--accent);opacity:1}" +
    /* 選んだだけの選択肢は「枠だけ」（塗りは正解の緑だけにして、見分けやすく） */
    /* 選んだ選択肢：うすいセージの地（主色14%）＋枠＋左の太い線。正解の緑の塗り・不正解の赤とは、左の線と「✓正解」札の有無で見分けられる */
    'html.kq-hogan .choice[aria-pressed="true"]:not(.correct):not(.wrongpick){background:color-mix(in srgb,var(--accent) 14%,var(--sheet));border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent),inset 6px 0 0 var(--accent)}' +
    /* 「ひっかけ」の箱（橙・黄）もセージに。点線のわくで「注意」だと分かるように */
    "html.kq-hogan .trap{background:var(--accent-soft);border:1px dashed var(--line2);border-left:4px solid var(--accent)}html.kq-hogan .trap b{color:var(--accent)}" +
    /* 押せないボタン：うすくせず、点線のわくと補足の色で「まだ押せない」と読めるように */
    "html.kq-hogan .btn:disabled,html.kq-hogan .mt:disabled{opacity:1;background:var(--sheet);border:1px dashed var(--line2);color:var(--sub);filter:none}";
  /* 方眼ノート×色（2026-12-22 りょうさん「デザインと色を分ける。方眼は1つにして色だけ変える」）。セージは上の HL/HD（#4E7D66） */
  function hoganL(P) {
    var A = ink45(P.a), p = mix(P.bg, "#ffffff", .55);
    return { p: p, s: "#FFFFFF", i: "#1E2522", u: "#56605B", l: mix(A, "#ffffff", .8), l2: mix(A, "#ffffff", .66), a: A, ai: "#FFFFFF", as: mix(A, "#ffffff", .88),
      b: mix(A, "#000000", .1), g: mix(A, "#ffffff", .45), w: A, pb: "#1d6fd8", h: [mix(A, "#ffffff", .9), mix(A, "#ffffff", .72), mix(A, "#ffffff", .5), mix(A, "#ffffff", .25), A], bar: rgba(p, .92), dark: 0 };
  }
  function hoganD(P) {
    var c = dark(P.bg, P.a, P.s), DC = "#1D2521";
    c.s = mix(P.a, DC, .9); c.p = mix(P.a, "#141A17", .92); c.u = "#B6BFBA"; c.i = "#E8EEEA"; c.l = mix(P.a, DC, .74); c.l2 = mix(P.a, DC, .64); c.as = mix(P.a, DC, .8); c.bar = rgba(c.p, .92);
    return c;
  }
  /* 見た目ごとの色：にぎやか・シンプル＝look.pal（なし＝青）、誌面＝look.palA、方眼ノート＝look.palB（なし＝元の色 "orig"）。
     見た目 g（方眼ノート・セージ、12/22 公開）は「方眼ノート×セージ」としてあつかう */
  function norm(l) {
    l = l || {}; var t = l.theme || "";
    if (t === "blue") return { t: "", pal: "old" };
    if (t === "g") return { t: "b", pal: l.palB && l.palB !== "orig" ? l.palB : "sage" };
    if (t === "a") return { t: "a", pal: l.palA || "orig" };
    if (t === "b") return { t: "b", pal: l.palB || "orig" };
    return { t: t, pal: l.pal || "old" };
  }
  /* 書体・飾りのための見た目。方眼ノートで元の色以外を選んだら、方眼ノート・セージと同じ作り（kq-hogan）にする */
  function eff(l) { var n = norm(l || look()); return n.t === "b" && n.pal !== "orig" ? "g" : (l || look()).theme === "blue" ? "" : n.t; }
  function look() { try { return (((window.KQ && KQ.avatar.get()) || {}).look) || {}; } catch (e) { return {}; } }
  function find(id) { for (var i = 0; i < PALS.length; i++) if (PALS[i].id === id) return PALS[i]; for (var j = 0; j < PALS.length; j++) if (PALS[j].id === "old") return PALS[j]; }
  function folder() { var seg = location.pathname.split("/").filter(Boolean); for (var k = seg.length - 1; k >= 0; k--) if (SUBJ[seg[k]] || /^(kakomon|prep|yamauchi)$/.test(seg[k])) return seg[k]; return ""; }

  /* 今のページに当てる色。null＝何もしない（テーマを選んでいる・青（前の標準）） */
  function pick(l) {
    l = l || look();
    var n = norm(l), t = n.t, P;
    if (t === "b") {
      if (n.pal === "orig") return null;
      if (n.pal === "sage") return { L: HL, D: HD, hogan: 1 };
      P = find(n.pal);
      if (P.night) { var nh = night(P.bg, P.a, P.s); return { L: nh, D: nh, night: 1, hogan: 1 }; }
      return { L: hoganL(P), D: hoganD(P), hogan: 1 };
    }
    if (t === "a") {
      if (n.pal === "orig") return null;
      P = find(n.pal);
      if (P.night) { var na = night(P.bg, P.a, P.s); return { L: na, D: na, night: 1, skin: "a" }; }
      return { L: light(P.bg, P.a, P.s), D: dark(P.bg, P.a, P.s), skin: "a" };
    }
    if (t !== "" && t !== "simple") return null;
    var f = folder(), subj = l.subj !== false, sj = subj && SUBJ[f];
    if (sj) return { L: light(sj[0], sj[1], mix(sj[1], "#ffffff", .5)), D: dark(sj[0], sj[1], mix(sj[1], "#ffffff", .5)) };
    P = find(n.pal); if (P.id === "old") return null;
    if (P.night) { var ng = night(P.bg, P.a, P.s); return { L: ng, D: ng, night: 1 }; }
    return { L: light(P.bg, P.a, P.s), D: dark(P.bg, P.a, P.s) };
  }
  function apply(l) {
    var c = pick(l), home = !!document.getElementById("v-home") || !folder();
    var el = document.getElementById("kq-pal");
    var de = document.documentElement;
    /* 夜の色は、ページのダーク用の色（正解の背景など）も全部使いたいので、明るさを「ダーク」あつかいにする（mode.js） */
    var nt = c && c.night ? 1 : 0;
    if (window.KQMode) { if (KQMode.night !== nt) { KQMode.night = nt; KQMode.apply(); } }
    else if (nt) de.dataset.theme = "dark";
    de.classList.toggle("kq-hogan", !!(c && c.hogan));
    if (c && c.skin) de.dataset.kqpal = c.skin; else delete de.dataset.kqpal;
    if (!c) { if (el) el.remove(); return; }
    /* 誌面×色：誌面の書体・罫線はそのまま、色だけ。線（line2）・大きな数字（warm）・蛍光ペン（hi）も選んだ色に */
    var V0 = home ? homeVars : quizVars, V = c.skin ? function (x) { return V0(x) + ";--line2:" + x.a + ";--warm:" + x.a + ";--hi:" + x.g; } : V0;
    var r = c.skin ? 'html:root[data-skin="' + c.skin + '"][data-kqpal]' : ":root:not([data-skin])";
    var css = r + "{" + V(c.L) + "}" + r + " .kt{" + tabVars(c.L) + "}" +
      "@media (prefers-color-scheme:dark){" + r + ':not([data-theme="light"]){' + V(c.D) + "}" + r + ':not([data-theme="light"]) .kt{' + tabVars(c.D) + "}}" +
      r + '[data-theme="dark"]{' + V(c.D) + "}" + r + '[data-theme="dark"] .kt{' + tabVars(c.D) + "}" + (c.hogan ? HOGAN : "");
    if (!el) { el = document.createElement("style"); el.id = "kq-pal"; (document.head || document.documentElement).appendChild(el); }
    el.textContent = css;
  }
  /* 色えらびの見本用：その色のいまの明るさ（ライト／ダーク）での 地・カード・文字・補足・強調 */
  var ORIG = { a: { L: { p: "#eeece6", s: "#f7f6f1", i: "#151513", u: "#615e56", a: "#151513", ai: "#f7f6f1", l: "#d3d0c6" }, D: { p: "#121211", s: "#1a1a18", i: "#efede6", u: "#a29f96", a: "#efede6", ai: "#121211", l: "#2f2e2a" } },
    b: { L: { p: "#f3f4ef", s: "#fffffb", i: "#1f2a44", u: "#5f6779", a: "#2747b0", ai: "#fffffb", l: "#d9ddd3" }, D: { p: "#1b1e23", s: "#24282f", i: "#ebe8de", u: "#a3a8b3", a: "#8fa8ff", ai: "#141821", l: "#343a44" } } };
  function colors(id, dk, st) {
    if (id === "orig") return ORIG[st || "a"][dk ? "D" : "L"];
    var P = find(id);
    if (st === "b") { if (P.night) return night(P.bg, P.a, P.s); if (P.id === "sage") return dk ? HD : HL; return dk ? hoganD(P) : hoganL(P); }
    if (P.id === "old") return dk ? { p: "#0b111a", s: "#121b27", i: "#e6edf5", u: "#9fb0c2", a: "#7fb2ff", ai: "#0b111a", l: "#243246" } : { p: "#EEF2F6", s: "#FFFFFF", i: "#152033", u: "#5d6876", a: "#1D6FD8", ai: "#FFFFFF", l: "#d5dde6" };
    if (P.night) return night(P.bg, P.a, P.s);
    return dk ? dark(P.bg, P.a, P.s) : light(P.bg, P.a, P.s);
  }
  window.KQPal = { PALS: PALS, SUBJ: SUBJ, apply: apply, pick: pick, find: find, colors: colors, norm: norm, eff: eff };
  apply();
})();
