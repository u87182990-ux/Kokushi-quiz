/* 問題を解く画面にも「見た目」（マイページで選んだテーマ）の色と書体だけを当てる。
   並び・操作・判定の色（正解の緑／不正解の赤）は変えない。
   試作：いまは「誌面」(a) だけ。ほかのテーマはこれまでどおり。 */
(function () {
  var t = "";
  try { t = (((window.KQ && KQ.avatar.get()) || {}).look || {}).theme || ""; } catch (e) {}
  var SK = {
    a: {
      font: "Shippori+Mincho+B1:wght@600;800&family=IBM+Plex+Sans+JP:wght@400;500;700",
      light: "--paper:#eeece6;--sheet:#f7f6f1;--ink:#151513;--sub:#615e56;--line:#d3d0c6;--line2:#c9c5b9;" +
             "--accent:#151513;--accent-ink:#f7f6f1;--accent-soft:#e3e0d6;--mark:#151513;--mark-soft:#ebe8df;" +
             "--box:#151513;--box-ink:#f7f6f1;--box-sub:#a29f96;--glow:#f1dc33;--bar:rgba(238,236,230,.94);" +
             "--f-disp:\"Shippori Mincho B1\",\"Hiragino Mincho ProN\",serif;--f-body:\"IBM Plex Sans JP\",\"Hiragino Sans\",sans-serif;--f-num:\"Shippori Mincho B1\",serif",
      dark:  "--paper:#121211;--sheet:#1a1a18;--ink:#efede6;--sub:#a29f96;--line:#2f2e2a;--line2:#3a3934;" +
             "--accent:#efede6;--accent-ink:#121211;--accent-soft:#26251f;--mark:#efede6;--mark-soft:#22211d;" +
             "--box:#0c0c0b;--box-ink:#efede6;--box-sub:#a29f96;--glow:#cdb92a;--bar:rgba(18,18,17,.94)"
    }
  };
  var s = SK[t];
  if (!s) return;
  var de = document.documentElement, r = ':root[data-skin="' + t + '"]';
  de.dataset.skin = t;
  var css = r + "{" + s.light + "}" +
    "@media (prefers-color-scheme:dark){" + r + ':not([data-theme="light"]){' + s.dark + "}}" +
    r + '[data-theme="dark"]{' + s.dark + "}";
  var st = document.createElement("style"); st.id = "quiz-skin"; st.textContent = css;
  document.head.appendChild(st);
  var l = document.createElement("link"); l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=" + s.font + "&display=swap";
  document.head.appendChild(l);
})();
