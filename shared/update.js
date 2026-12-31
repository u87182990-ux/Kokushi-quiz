/* いつも最新版を出すためのしくみ（全ページ共通）
   1) サービスワーカー（sw.js）を登録 … ひらくたびにネットから最新を取る
   2) ホーム画面のアプリにもどってきた時・30分ごとに、サイトが更新されていないか確かめる
      ・区切り（ホーム・一覧など）にいる時 → 自動で読みこみ直して、上に小さく「最新版になりました」
      ・問題を解いている途中 → 上に小さく知らせるだけ（ボタンなし）。ホームにもどった時に自動で入れかえる
      ※ページが自分で「いま途中」と言いたい時は window.KQBusy = () => true を用意する
   記録は localStorage とクラウドに入っているので、読みこみ直しても消えません。 */
(function () {
  "use strict";
  var me = document.currentScript;
  var root = new URL("../", me ? me.src : location.href); // サイトのいちばん上（/Kokushi-quiz/）

  // ホーム画面のアイコン（トップページで選べる。e〜n は内臓・細胞キャラ。はじめは C）
  var ICONS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n"];
  function applyIcon(k) {
    if (ICONS.indexOf(k) < 0) k = "c";
    var t = document.querySelector('link[rel="apple-touch-icon"]');
    if (t) t.href = new URL("icons/" + k + "/apple-touch-icon.png", root).href;
    var m = document.querySelector('link[rel="manifest"]');
    if (m) m.href = new URL(k === "c" ? "manifest.webmanifest" : "manifest-" + k + ".webmanifest", root).href;
  }
  var picked = "c";
  try { picked = localStorage.getItem("kq-icon") || "c"; } catch (_) {}
  applyIcon(picked);
  window.KQIcon = {
    list: ICONS,
    get: function () { try { return localStorage.getItem("kq-icon") || "c"; } catch (_) { return "c"; } },
    set: function (k) { try { localStorage.setItem("kq-icon", k); } catch (_) {} applyIcon(k); },
    url: function (k) { return new URL("icons/" + k + "/icon-192.png", root).href; }
  };

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(new URL("sw.js", root).href, { scope: root.pathname })
      .then(function (reg) { reg.update && reg.update(); })
      .catch(function () {});
  }

  // オフラインで使うしくみ（shared/offline.js）
  var off = document.createElement("script");
  off.src = new URL("shared/offline.js", root).href;
  off.async = true;
  (document.head || document.documentElement).appendChild(off);

  // 関数電卓（shared/calc.js）… 問題を解く画面の左下にボタン
  var calc = document.createElement("script");
  calc.src = new URL("shared/calc.js", root).href;
  calc.async = true;
  (document.head || document.documentElement).appendChild(calc);

  // 勉強タイマー・BGM（shared/timer.js）… 2026-12-10 からみんなに公開。?timer=off で開いた端末では読みこまない（?timer=on でもどる）
  //   小さい表示を消したい人は「その他」→「勉強タイマー・BGM」→「小さい表示を消す」
  try {
    var tm = /[?&]timer=(on|off)\b/.exec(location.search);
    if (tm) { if (tm[1] === "on") localStorage.setItem("kq-timer-on", "1"); else localStorage.setItem("kq-timer-on", "0"); }
    if (localStorage.getItem("kq-timer-on") !== "0") {
      var tmr = document.createElement("script");
      tmr.src = new URL("shared/timer.js", root).href;
      tmr.async = true;
      (document.head || document.documentElement).appendChild(tmr);
    }
  } catch (_) {}

  // 育成＋塔ゲーム（shared/game.js）… ホームの「🥚 育成と塔ゲームをためす」を押した端末だけ読みこむ（2026-12-18）
  try {
    if (localStorage.getItem("kq-game-on") === "1" && !window.KQGame && !document.querySelector('script[src*="shared/game.js"]')) {
      var gm = document.createElement("script");
      gm.src = new URL("shared/game.js?v=10", root).href;
      (document.head || document.documentElement).appendChild(gm);
    }
  } catch (_) {}

  // 左下の電卓・タイマーのボタンが、長いページで下の文字やボタンに重なって押しにくい（2026-12-17 予想問題のテーマ㉟㊱）
  //   → 下へスクロールしている間はそっと隠し、上へ少し戻す・ページの上や いちばん下に着くと また出す（ホームは下のタブがあるので対象外）
  try {
    var fst = document.createElement("style");
    // 苦手の復習の間（html.kq-calc-pin、shared/calc.js がつける）は電卓ボタンを隠さず常に出す（2026-12-31 りょうさん「常に」）
    fst.textContent = "html.kq-fab-away:not(.kq-calc-pin) .kqc-fab{opacity:0;visibility:hidden;pointer-events:none}" +
      ".kqc-fab,.kqt-mini{transition:opacity .2s,visibility .2s}";
    (document.head || document.documentElement).appendChild(fst);
    var fy = window.scrollY || 0, de0 = document.documentElement;
    var fShow = function () { de0.classList.remove("kq-fab-away"); };
    window.addEventListener("scroll", function () {
      if (document.getElementById("v-home")) return;
      var y = window.scrollY || 0, d = y - fy;
      var atEnd = y + window.innerHeight >= de0.scrollHeight - 8;
      if (y < 80 || atEnd || d < -24) { fShow(); fy = y; }
      else if (d > 24) { de0.classList.add("kq-fab-away"); fy = y; }
    }, { passive: true });

    // 止まっているときでも、ボタンの真下に「前へ」「次へ」などの押せる物が来たら隠す（2026-12-21 MRIドリルで「← 前へ」に重なった）
    fst.textContent += "html.kq-fab-cover:not(.kq-calc-pin) .kqc-fab{opacity:0;visibility:hidden;pointer-events:none}";
    var TAP = "button,a[href],input,select,textarea,summary,label,[role=button],[onclick]";
    var fixedUp = function (el) {
      for (var i = 0; el && el !== document.body && i < 8; i++, el = el.parentElement) {
        if (getComputedStyle(el).position === "fixed") return true;
      }
      return false;
    };
    // 真下に押せる物・文字・画像が少しでもあれば隠す（何もない所の上でだけ出す。ページのいちばん下には余白があるので、そこで必ず出る）
    var meet = function (r, f) { return r.right > f.left + 2 && r.left < f.right - 2 && r.bottom > f.top + 2 && r.top < f.bottom - 2; };
    var textHit = function (el, f, deep) {
      for (var n = el.firstChild; n; n = n.nextSibling) {
        // 中の小さな文字（<b> の数字など）も見る
        if (n.nodeType === 1 && !deep && /^(inline|inline-block)$/.test(getComputedStyle(n).display) && textHit(n, f, 1)) return true;
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        var rg = document.createRange(); rg.selectNodeContents(n);
        var rs = rg.getClientRects();
        for (var q = 0; q < rs.length; q++) if (meet(rs[q], f)) return true;
      }
      return false;
    };
    var under = function (x, y, f) {
      var a = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
      for (var i = 0; i < a.length; i++) {
        var el = a[i];
        if (el === de0 || el === document.body) return false;
        if (el.closest(".kqc-fab,.kqt-mini")) continue;
        if (fixedUp(el)) continue;
        var t = el.closest(TAP);
        if (t) return true;
        if (/^(IMG|SVG|CANVAS|VIDEO|svg)$/.test(el.tagName) || el.closest("svg")) return true;
        if (textHit(el, f)) return true;
        return false;
      }
      return false;
    };
    var fCheck = function () {
      fRaf = 0;
      if (de0.classList.contains("kqc-open")) { de0.classList.remove("kq-fab-cover"); return; }
      var fabs = document.querySelectorAll(".kqc-fab"), hit = false;
      for (var i = 0; i < fabs.length && !hit; i++) {
        var r = fabs[i].getBoundingClientRect();
        if (!r.width || !r.height) continue;
        // 10px おきに調べる（1文字の小さな字も見落とさない）
        var nx = Math.ceil((r.width - 2) / 10), ny = Math.ceil((r.height - 2) / 10);
        for (var j = 0; j <= ny && !hit; j++) for (var k = 0; k <= nx && !hit; k++) hit = under(r.left + 1 + (r.width - 2) * k / nx, r.top + 1 + (r.height - 2) * j / ny, r);
      }
      de0.classList.toggle("kq-fab-cover", hit);
    };
    var fRaf = 0, fSoon = function () { if (!fRaf) fRaf = requestAnimationFrame(fCheck); };
    window.addEventListener("scroll", fSoon, { passive: true });
    window.addEventListener("resize", fSoon);
    document.addEventListener("click", function () { setTimeout(fSoon, 80); setTimeout(fSoon, 450); }, true);
    var fMo = 0;
    new MutationObserver(function () { clearTimeout(fMo); fMo = setTimeout(fSoon, 120); })
      .observe(de0, { childList: true, subtree: true });
    setTimeout(fSoon, 800);
  } catch (_) {}

  if (!window.fetch || !window.performance || !performance.getEntriesByType) return;

  var CHECK_EVERY_MS = 30 * 60 * 1000;
  var stamps = null;   // { url: "ETag か Last-Modified" }
  var hiddenAt = 0, lastCheck = 0, busy = false;

  function watchList() {
    var urls = [location.href.split("#")[0]];
    performance.getEntriesByType("resource").forEach(function (e) {
      if (!/^(script|fetch|xmlhttprequest|link|css)$/.test(e.initiatorType)) return;
      var u;
      try { u = new URL(e.name); } catch (_) { return; }
      if (u.origin !== location.origin || u.pathname.indexOf(root.pathname) !== 0) return;
      if (/\/sw\.js$|\.webmanifest$/.test(u.pathname)) return;
      if (urls.indexOf(u.href) < 0) urls.push(u.href);
    });
    return urls.slice(0, 12);
  }

  function stampOf(url) {
    return fetch(url, { method: "HEAD", cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.ok ? (r.headers.get("etag") || r.headers.get("last-modified") || "") : ""; })
      .catch(function () { return ""; });
  }

  function takeStamps(urls) {
    return Promise.all(urls.map(stampOf)).then(function (vals) {
      var o = {};
      urls.forEach(function (u, i) { o[u] = vals[i]; });
      return o;
    });
  }

  // いま「区切り」にいるか（＝読みこみ直しても、解いている途中の問題が消えない所か）
  //  ・トップページ … ふだんはOK（入力中・ひらいた小窓がある時だけ待つ）
  //  ・演習ページ（過去問・治療など）… ホーム／一覧の画面にいる時だけOK
  //  ・1ページで解くドリル（医用工学など）… ページにいる間は待つ（次にひらいた時は最新が出る）
  var SAFE_VIEWS = { "view-home": 1, "view-list": 1, "view-tags": 1 };
  function isSafe() {
    var b = document.body;
    if (!b) return false;
    if (window.KQBusy && window.KQBusy()) return false;
    if (window.KQBgm && window.KQBgm.playing && window.KQBgm.playing()) return false;   // BGMを流している間は読みこみ直さない（音が止まるため。次にページを移った時に最新になる）
    if (b.classList.contains("in-quiz")) return false;
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    if (document.querySelector("dialog[open], [role=dialog]:not([hidden]), [aria-modal=true]:not([hidden])")) return false;
    var views = document.querySelectorAll("section.view");
    if (views.length) {
      for (var i = 0; i < views.length; i++) if (!views[i].hidden) return !!SAFE_VIEWS[views[i].id];
      return false;
    }
    if (document.getElementById("card") || document.getElementById("stage")) return false;
    return true;
  }

  var pending = false;   // 新しい版が見つかって、区切りを待っているところ
  function check() {
    if (busy || pending || !stamps || !navigator.onLine) return;
    busy = true; lastCheck = Date.now();
    var urls = Object.keys(stamps);
    takeStamps(urls).then(function (now) {
      busy = false;
      var changed = urls.some(function (u) { return stamps[u] && now[u] && stamps[u] !== now[u]; });
      if (!changed) return;
      pending = true;
      if (isSafe()) reloadNow();
      else { note("更新中…"); waitSafe(); }
    });
  }

  // 区切り（ホームにもどった時など）になったら、そっと入れかえる
  function waitSafe() {
    var t = setInterval(function () {
      if (document.visibilityState === "visible" && isSafe()) { clearInterval(t); setTimeout(function () { if (isSafe()) reloadNow(); else waitSafe(); }, 600); }
    }, 1000);
  }

  var FLAG = "kq-updated";
  function reloadNow() {
    // 読みこみ直したあと、同じ場所（スクロール位置）にもどす
    try { sessionStorage.setItem(FLAG, JSON.stringify({ url: location.href, y: window.scrollY || 0 })); } catch (_) {}
    var go = function () { location.reload(); };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (r) {
        if (r && r.update) r.update().then(go, go); else go();
      }, go);
    } else go();
  }

  // 上に小さく出す（ボタンなし・さわれない・3秒で消える）
  function note(msg) {
    function put() {
      var box = document.createElement("div");
      box.setAttribute("role", "status");
      box.textContent = msg;
      box.style.cssText = "position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:99999;" +
        "pointer-events:none;max-width:calc(100% - 32px);box-sizing:border-box;padding:4px 10px;border-radius:14px;" +
        "background:rgba(15,27,45,.86);color:#e8f1fb;border:1px solid rgba(232,241,251,.16);font:600 12px/1.5 system-ui,-apple-system,sans-serif;" +
        "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transition:opacity .2s";
      document.body.appendChild(box);
      requestAnimationFrame(function () { box.style.opacity = "1"; });
      setTimeout(function () { box.style.opacity = "0"; setTimeout(function () { box.remove(); }, 250); }, 3000);
    }
    if (document.body) put(); else document.addEventListener("DOMContentLoaded", put);
  }

  // 更新して読みこみ直した直後：スクロール位置をもどして「最新版になりました」
  (function () {
    var f = null;
    try { f = JSON.parse(sessionStorage.getItem(FLAG) || "null"); sessionStorage.removeItem(FLAG); } catch (_) {}
    if (!f) return;
    window.addEventListener("load", function () {
      if (f.url === location.href && f.y) setTimeout(function () { window.scrollTo(0, f.y); }, 50);
      note("✓ 最新版になりました");
    });
  })();

  function onBack() {
    if (!stamps) return;
    check();
  }

  window.addEventListener("load", function () {
    // データ（questions.json など）を読み終わるのを少し待ってから、今の版を記録する
    setTimeout(function () {
      var urls = watchList();
      takeStamps(urls).then(function (o) { stamps = o; });
    }, 4000);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") hiddenAt = Date.now();
    else if (hiddenAt) { hiddenAt = 0; onBack(); }
  });
  // iPhone/iPad で、前の画面がそのまま出てきた時
  window.addEventListener("pageshow", function (e) { if (e.persisted) onBack(); });
  // ひらきっぱなしの時も、30分ごとにそっと確認
  setInterval(function () {
    if (document.visibilityState === "visible" && Date.now() - lastCheck >= CHECK_EVERY_MS) check();
  }, 60 * 1000);
})();
