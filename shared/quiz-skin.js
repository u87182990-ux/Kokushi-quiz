/* 問題を解く画面にも「見た目」（マイページで選んだテーマ）の色と書体だけを当てる。
   並び・操作・判定の色（正解の緑／不正解の赤）は変えない。
   ページによって変数の名前がちがう（過去問系 --paper/--sub、先生ドリル系 --ground/--muted/--rule、暗記カード --bg/--card）ので、ぜんぶに同じ色を入れる。 */
(function () {
  var t = "";
  try { t = (((window.KQ && KQ.avatar.get()) || {}).look || {}).theme || ""; } catch (e) {}
  var MINCHO = '"Shippori Mincho B1","Hiragino Mincho ProN",serif', PLEX = '"IBM Plex Sans JP","Hiragino Sans",sans-serif';
  /* p=地 s=カード i=文字 u=補足 l=線 l2=濃い線 a=強調 ai=強調の上の文字 as=強調の薄い色 b=濃いパネル bi=その上の文字 g=光 */
  var SK = {
    a: { font: "Shippori+Mincho+B1:wght@600;800&family=IBM+Plex+Sans+JP:wght@400;500;700", fd: MINCHO, fb: PLEX,
      L: { p:"#eeece6", s:"#f7f6f1", i:"#151513", u:"#615e56", l:"#d3d0c6", l2:"#c9c5b9", a:"#151513", ai:"#f7f6f1", as:"#e3e0d6", b:"#151513", bi:"#f7f6f1", g:"#f1dc33" },
      D: { p:"#121211", s:"#1a1a18", i:"#efede6", u:"#a29f96", l:"#2f2e2a", l2:"#3a3934", a:"#efede6", ai:"#121211", as:"#26251f", b:"#0c0c0b", bi:"#efede6", g:"#cdb92a" } },
    b: { font: "Klee+One:wght@400;600", fd: '"Klee One","Hiragino Maru Gothic ProN",sans-serif',
      L: { p:"#f3f4ef", s:"#fffffb", i:"#1f2a44", u:"#5f6779", l:"#d9ddd3", l2:"#b9bfb2", a:"#2747b0", ai:"#fffffb", as:"#e3e8f6", b:"#1f2a44", bi:"#fffffb", g:"#f3cf4d" },
      D: { p:"#1b1e23", s:"#24282f", i:"#ebe8de", u:"#a3a8b3", l:"#343a44", l2:"#4a5160", a:"#8fa8ff", ai:"#141821", as:"#2a3248", b:"#141821", bi:"#ebe8de", g:"#f3cf4d" } },
    c: { font: "IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans+JP:wght@400;500;700", fd: PLEX, fb: PLEX,
      L: { p:"#fafafa", s:"#ffffff", i:"#0b0b0b", u:"#6e6e6e", l:"#e4e4e4", l2:"#cfcfcf", a:"#0b0b0b", ai:"#ffffff", as:"#f0f0f0", b:"#0b0b0b", bi:"#fafafa", g:"#fafafa" },
      D: { p:"#0a0a0a", s:"#111111", i:"#f2f2f2", u:"#8c8c8c", l:"#232323", l2:"#333333", a:"#f2f2f2", ai:"#0a0a0a", as:"#1a1a1a", b:"#161616", bi:"#f2f2f2", g:"#f2f2f2" } },
    d: { font: "Barlow+Condensed:wght@500;600;700",
      L: { p:"#e6ecf0", s:"#f6f9fb", i:"#0f1a20", u:"#56656f", l:"#c9d4db", l2:"#a9b8c2", a:"#0a7f9e", ai:"#f6f9fb", as:"#d5e8ee", b:"#0c1419", bi:"#e6f4f8", g:"#9fe6ff" },
      D: { p:"#05090c", s:"#0b1318", i:"#dfeef3", u:"#7f97a2", l:"#18252d", l2:"#243641", a:"#7fd8f2", ai:"#05090c", as:"#0f2129", b:"#0d171d", bi:"#e6f4f8", g:"#9fe6ff" } },
    e: { font: "Zen+Maru+Gothic:wght@500;700;900", fd: '"Zen Maru Gothic","Hiragino Maru Gothic ProN",sans-serif',
      L: { p:"#eef5fa", s:"#ffffff", i:"#1d3246", u:"#5b7186", l:"#d4e5f1", l2:"#b6d1e4", a:"#3b8ac4", ai:"#ffffff", as:"#e3f0f9", b:"#1d3246", bi:"#eef5fa", g:"#bfe3fa" },
      D: { p:"#0c1620", s:"#13212e", i:"#e3eef7", u:"#93abc0", l:"#20354a", l2:"#2d4861", a:"#86c4ee", ai:"#0c1620", as:"#18304a", b:"#1b3147", bi:"#e3eef7", g:"#bfe3fa" } },
    /* B案（りょうさん専用）。キャラは shared/ban.js が端末の中の絵から出す */
    f: { font: "M+PLUS+Rounded+1c:wght@500;700;800", fd: '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif',
      L: { p:"#f5f0fb", s:"#ffffff", i:"#2a1748", u:"#6b5a85", l:"#e6dbf3", l2:"#cfbbea", a:"#8a3fe0", ai:"#ffffff", as:"#f0e5fc", b:"#2a1748", bi:"#f5f0fb", g:"#e7d3fb" },
      D: { p:"#140d1f", s:"#1d1430", i:"#ede5f8", u:"#a796c0", l:"#2e2245", l2:"#3f2f5e", a:"#b98af5", ai:"#140d1f", as:"#2a1d42", b:"#241839", bi:"#ede5f8", g:"#e7d3fb" } },
    /* 春の校門（自分のキャラ）。正解・不正解の色もやわらかく */
    g: { font: "Zen+Maru+Gothic:wght@500;700;900", fd: '"Zen Maru Gothic","Hiragino Maru Gothic ProN",sans-serif',
      L: { p:"#eef9fb", s:"#ffffff", i:"#24344e", u:"#5b6b80", l:"#d6edf2", l2:"#b5dde6", a:"#1f97ab", ai:"#ffffff", as:"#e2f4f8", b:"#24344e", bi:"#eef9fb", g:"#f7b8c4", o:"#3f8f4a", os:"#e8f4e3", n:"#cf5b5b", ns:"#fbecec" },
      D: { p:"#0f1d2b", s:"#162737", i:"#e6f1f6", u:"#98aebf", l:"#22394c", l2:"#2e4b62", a:"#6fd0de", ai:"#0f1d2b", as:"#173447", b:"#1b3043", bi:"#e6f1f6", g:"#f7b8c4", o:"#7fc98a", os:"#173126", n:"#f08a8a", ns:"#3a1f24" } }
  };
  var s = SK[t];
  if (!s) return;
  function vars(c) {
    return [
      /* 過去問・対策問題集・治療クイズ */
      "--paper:" + c.p, "--sheet:" + c.s, "--ink:" + c.i, "--sub:" + c.u, "--line:" + c.l, "--line2:" + c.l2,
      "--accent:" + c.a, "--accent-ink:" + c.ai, "--accent-soft:" + c.as, "--mark:" + c.a, "--mark-soft:" + c.as,
      "--box:" + c.b, "--box-ink:" + c.bi, "--box-sub:" + c.u, "--glow:" + c.g,
      /* 先生ごとのドリル・分野別ドリル */
      "--ground:" + c.p, "--grid:" + c.l, "--muted:" + c.u, "--rule:" + c.l, "--chip:" + c.as, "--focus:" + c.a,
      /* 基礎医 暗記カード */
      "--bg:" + c.p, "--card:" + c.s, "--soft:" + c.as
    ].concat(c.o ? ["--ok:" + c.o, "--ok-soft:" + c.os, "--ng:" + c.n, "--ng-soft:" + c.ns, "--red:" + c.n] : []).join(";");
  }
  var fonts = (s.fd ? "--f-disp:" + s.fd + ";--f-display:" + s.fd + ";" : "") + (s.fb ? "--f-body:" + s.fb + ";" : "");
  var de = document.documentElement, r = ':root[data-skin="' + t + '"]';
  de.dataset.skin = t;
  var css = r + "{" + vars(s.L) + ";" + fonts + "}" +
    "@media (prefers-color-scheme:dark){" + r + ':not([data-theme="light"]){' + vars(s.D) + "}}" +
    r + '[data-theme="dark"]{' + vars(s.D) + "}";
  var st = document.createElement("style"); st.id = "quiz-skin"; st.textContent = css;
  document.head.appendChild(st);
  var l = document.createElement("link"); l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=" + s.font + "&display=swap";
  document.head.appendChild(l);
  if (t === "f" || t === "g") {   // B案：キャラ（端末の中の絵）
    var sc = document.createElement("script"); sc.defer = true;
    sc.src = ((document.currentScript && document.currentScript.src) || "").replace(/quiz-skin\.js.*$/, "ban.js?v=1798200000");
    document.head.appendChild(sc);
  }
})();
