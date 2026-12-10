/* 見た目「B案」（html[data-skin="f"]）＝りょうさん専用。キャラの絵はサイトに置かず、
   この端末で読みこんだシート画像から1体ずつ切り抜いて、端末の中（IndexedDB）だけに保存する。
   ・設定ボタンは ?ban=on で開いた端末だけに出る（localStorage kq-ban-on）。?ban=off で消える
   ・ホーム：見出しのそばで手をふる＋カードの端にランダム（文字にかぶらない角だけ）、背景もランダム
   ・解く画面：右下に小さく。出題中＝考え中／正解＝よろこぶ＋丸／不正解＝ショック・悔しい／
     解説を読んでいる（判定より下までスクロール）＝指さし／模試の前＝ハチマキ・緊張／
     問題を始める前の画面＝分野に合わせた技師ポーズ
   ・飾りなので読み上げない・タップのじゃまをしない（pointer-events:none）・動かない */
(function () {
  if (window.KQBan) return;
  var LS = "kq-ban-on";
  try {
    var q = new URLSearchParams(location.search).get("ban");
    if (q === "on") localStorage.setItem(LS, "1");
    if (q === "off") localStorage.removeItem(LS);
  } catch (_) {}
  var ON = false; try { ON = localStorage.getItem(LS) === "1"; } catch (_) {}

  /* ---------- シートと切り抜き位置（シートの幅・高さに対する割合。どの解像度でも同じ） ---------- */
  var SHEETS = [
    { id: "koshiki", name: "公式ポーズ集", w: 1920, h: 1280 },
    { id: "benkyo", name: "勉強ポーズ集", w: 1920, h: 1280 },
    { id: "gishi", name: "放射線技師ポーズ集", w: 1920, h: 1280 },
    { id: "hyojo", name: "表情集", w: 1280, h: 1920 }
  ];
  // [シート, x0, y0, x1, y1（px、上のw・h基準）, 背景を抜くか]。抜かないもの（装置がうしろにある絵）は角丸の小窓で出す
  var POSES = {
    jump:     ["koshiki", 690, 185, 1235, 598, 1],
    roll:     ["koshiki", 1300, 185, 1845, 598, 1],
    wave:     ["koshiki", 75, 718, 622, 1142, 1],
    stand:    ["koshiki", 688, 718, 1235, 1142, 1],
    bigjump:  ["koshiki", 1300, 718, 1845, 1142, 1],
    desk:     ["benkyo", 62, 206, 622, 598, 0],
    point:    ["benkyo", 686, 206, 1248, 604, 1],
    think:    ["benkyo", 1312, 206, 1860, 604, 1],
    joy:      ["benkyo", 62, 750, 622, 1158, 1],
    hachi:    ["benkyo", 686, 750, 1248, 1158, 1],
    tired:    ["benkyo", 1312, 750, 1860, 1158, 1],
    apron:    ["gishi", 62, 160, 610, 605, 1],
    dokuei:   ["gishi", 664, 158, 1256, 607, 0],
    xray:     ["gishi", 1300, 158, 1866, 607, 0],
    dosi:     ["gishi", 62, 718, 610, 1188, 1],
    ct:       ["gishi", 658, 716, 1262, 1192, 0],
    sign:     ["gishi", 1306, 718, 1860, 1188, 1],
    yorokobu: ["hyojo", 86, 226, 604, 528, 1],
    odoroku:  ["hyojo", 676, 226, 1194, 528, 1],
    shock:    ["hyojo", 86, 640, 604, 942, 1],
    kuyashii: ["hyojo", 676, 640, 1194, 942, 1],
    nemui:    ["hyojo", 86, 1054, 604, 1354, 1],
    kincho:   ["hyojo", 676, 1054, 1194, 1354, 1],
    doya:     ["hyojo", 86, 1467, 604, 1780, 1],
    gokaku:   ["hyojo", 676, 1467, 1194, 1780, 1]
  };
  var NAMES = { jump: "キラキラジャンプ", roll: "ころがる", wave: "手をふる", stand: "正面", bigjump: "大ジャンプ", desk: "机で勉強", point: "指さし", think: "考え中", joy: "正解の丸", hachi: "ハチマキ", tired: "つかれた", apron: "エプロン", dokuei: "読影", xray: "X線装置", dosi: "線量計", ct: "CT", sign: "放射線マーク", yorokobu: "よろこぶ", odoroku: "おどろく", shock: "ショック", kuyashii: "悔しい", nemui: "ねむい", kincho: "緊張", doya: "ドヤ顔", gokaku: "合格" };

  /* ---------- 端末の中の保存（IndexedDB） ---------- */
  var DB = null;
  function db() {
    if (DB) return DB;
    DB = new Promise(function (ok, ng) {
      if (!window.indexedDB) return ng(new Error("no idb"));
      var r = indexedDB.open("kq-ban", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("img"); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ng(r.error); };
    });
    return DB;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, ng) {
        var t = d.transaction("img", mode), s = t.objectStore("img"), out = fn(s);
        t.oncomplete = function () { ok(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { ng(t.error); };
      });
    });
  }
  var URLS = null;
  function load() {
    if (URLS) return URLS;
    URLS = db().then(function (d) {
      return new Promise(function (ok) {
        var out = {}, c = d.transaction("img").objectStore("img").openCursor();
        c.onsuccess = function () {
          var cur = c.result;
          if (cur) { out[cur.key] = URL.createObjectURL(cur.value); cur.continue(); } else ok(out);
        };
        c.onerror = function () { ok(out); };
      });
    }).catch(function () { return {}; });
    return URLS;
  }

  /* ---------- 切り抜き ---------- */
  function readImg(file) {
    return new Promise(function (ok, ng) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ng(new Error("画像を読めませんでした")); };
      im.src = u;
    });
  }
  function cutOne(im, sh, p) {
    var sx = im.naturalWidth / sh.w, sy = im.naturalHeight / sh.h;
    var x = p[1] * sx, y = p[2] * sy, w = (p[3] - p[1]) * sx, h = (p[4] - p[2]) * sy;
    var H = 300, s = Math.min(1, H / h), W = Math.round(w * s); H = Math.round(h * s);
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var g = c.getContext("2d"); g.drawImage(im, x, y, w, h, 0, 0, W, H);
    if (!p[5]) return round(c);
    var d = g.getImageData(0, 0, W, H), a = d.data, n = W * H;
    var lite = function (i) { var r = a[i * 4], gg = a[i * 4 + 1], b = a[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); return mx >= 200 && mx - mn <= 48; };
    // 1) まわりから、明るくて色のうすい所（＝パネルの地）をぬりつぶして消す。顔の白は黒い線に囲まれているので残る
    var bg = new Uint8Array(n), st = [], i, k;
    for (i = 0; i < W; i++) { st.push(i, (H - 1) * W + i); }
    for (i = 0; i < H; i++) { st.push(i * W, i * W + W - 1); }
    var sr = 0, sg = 0, sb = 0, sn = 0;
    while (st.length) {
      k = st.pop(); if (bg[k] || !lite(k)) continue;
      bg[k] = 1; sr += a[k * 4]; sg += a[k * 4 + 1]; sb += a[k * 4 + 2]; sn++;
      var xx = k % W, yy = (k - xx) / W;
      if (xx > 0) st.push(k - 1); if (xx < W - 1) st.push(k + 1); if (yy > 0) st.push(k - W); if (yy < H - 1) st.push(k + W);
    }
    // 2) 腕と体のすき間など、閉じこめられた地も、地と同じ色なら消す（白い顔は色がちがうので残る）
    if (sn) {
      sr /= sn; sg /= sn; sb /= sn;
      for (i = 0; i < n; i++) if (!bg[i]) { var dr = a[i * 4] - sr, dg = a[i * 4 + 1] - sg, db2 = a[i * 4 + 2] - sb; if (dr * dr + dg * dg + db2 * db2 < 140) bg[i] = 1; }
    }
    // 3) 小さなキラキラ・紙ふぶき・点は消す（いちばん大きいかたまりの1.5%未満）
    var lab = new Int32Array(n), sizes = [0], L = 0;
    for (i = 0; i < n; i++) {
      if (bg[i] || lab[i]) continue;
      L++; var cnt = 0; st = [i]; lab[i] = L;
      while (st.length) {
        k = st.pop(); cnt++;
        var x2 = k % W, y2 = (k - x2) / W, nb = [x2 > 0 ? k - 1 : -1, x2 < W - 1 ? k + 1 : -1, y2 > 0 ? k - W : -1, y2 < H - 1 ? k + W : -1];
        for (var j = 0; j < 4; j++) { var m = nb[j]; if (m >= 0 && !bg[m] && !lab[m]) { lab[m] = L; st.push(m); } }
      }
      sizes.push(cnt);
    }
    var big = Math.max.apply(null, sizes), minx = W, miny = H, maxx = 0, maxy = 0;
    for (i = 0; i < n; i++) {
      if (bg[i] || sizes[lab[i]] < big * 0.015) { a[i * 4 + 3] = 0; continue; }
      var x3 = i % W, y3 = (i - x3) / W;
      if (x3 < minx) minx = x3; if (x3 > maxx) maxx = x3; if (y3 < miny) miny = y3; if (y3 > maxy) maxy = y3;
    }
    g.putImageData(d, 0, 0);
    if (maxx <= minx) return c;
    var o = document.createElement("canvas"); o.width = maxx - minx + 1; o.height = maxy - miny + 1;
    o.getContext("2d").drawImage(c, minx, miny, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }
  function round(c) {   // 装置がうしろにある絵：角丸14pxの小窓に
    var o = document.createElement("canvas"); o.width = c.width; o.height = c.height;
    var g = o.getContext("2d"), r = 14 * c.width / 120;
    g.beginPath(); g.moveTo(r, 0); g.arcTo(c.width, 0, c.width, c.height, r); g.arcTo(c.width, c.height, 0, c.height, r); g.arcTo(0, c.height, 0, 0, r); g.arcTo(0, 0, c.width, 0, r); g.closePath();
    g.clip(); g.drawImage(c, 0, 0); return o;
  }
  function blob(c) { return new Promise(function (ok) { c.toBlob(ok, "image/png"); }); }
  function addSheet(sheetId, file) {
    var sh = SHEETS.filter(function (s) { return s.id === sheetId; })[0];
    return readImg(file).then(function (im) {
      var keys = Object.keys(POSES).filter(function (k) { return POSES[k][0] === sheetId; });
      return Promise.all(keys.map(function (k) { return blob(cutOne(im, sh, POSES[k])).then(function (b) { return [k, b]; }); }));
    }).then(function (list) {
      return tx("readwrite", function (s) { list.forEach(function (x) { s.put(x[1], x[0]); }); }).then(function () { URLS = null; return list.length; });
    });
  }
  function clearAll() { return tx("readwrite", function (s) { s.clear(); }).then(function () { URLS = null; }); }

  /* ---------- 共通 ---------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickOne(a) { return a[Math.floor(Math.random() * a.length)]; }
  function isF() { return document.documentElement.dataset.skin === "f"; }
  var BG = [{ id: "dot", name: "水玉" }, { id: "tile", name: "検査室のタイル" }, { id: "kira", name: "キラキラ" }, { id: "plain", name: "むらさき無地" }];
  function star(c) { return "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10z' fill='" + c.replace("#", "%23") + "'/%3E%3C/svg%3E\")"; }
  function bgCss(dot, line, st1, st2) {
    var E = 'html[data-skin="f"][data-ban-bg=';
    return E + '"dot"] body{background:radial-gradient(circle,' + dot + ' 2px,transparent 2.6px) 0 0/28px 28px fixed,var(--paper)}' +
      E + '"tile"] body{background:linear-gradient(' + line + ' 1px,transparent 1px) 0 0/32px 32px fixed,linear-gradient(90deg,' + line + ' 1px,transparent 1px) 0 0/32px 32px fixed,var(--paper)}' +
      E + '"kira"] body{background:' + star(st1) + ' right 16px top 120px/28px no-repeat fixed,' + star(st2) + ' left 10px top 46%/20px no-repeat fixed,' + star(st1) + ' right 40px bottom 140px/16px no-repeat fixed,' + star(st2) + ' left 40px bottom 60px/24px no-repeat fixed,var(--paper)}';
  }
  function css() {
    if (document.getElementById("kq-ban-css")) return;
    var s = document.createElement("style"); s.id = "kq-ban-css";
    s.textContent =
      ".ban-host{position:relative}" +
      ".ban{position:absolute;right:10px;top:-40px;height:56px;width:auto;max-width:96px;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none;z-index:1}" +
      ".ban.tl{right:auto;left:10px}.ban.br{top:auto;bottom:-16px}.ban.bl{top:auto;bottom:-16px;right:auto;left:10px}.ban.f{transform:scaleX(-1)}" +
      ".ban-scene{margin:4px 0 0;font-size:12px;color:var(--sub)}" +
      ".ban-fix{position:fixed;right:16px;z-index:40;height:72px;width:auto;max-width:96px;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none;transition:opacity .2s}" +
      ".ban-fix.card{height:64px;border:1px solid var(--line,#e4d9f2);border-radius:14px}" +
      bgCss("rgba(155,76,240,.12)", "rgba(155,76,240,.07)", "#e7d3fb", "#f2e6b8") +
      "@media (prefers-color-scheme:dark){" + bgCss("rgba(185,138,245,.10)", "rgba(185,138,245,.06)", "#3a2a5a", "#4a4126") + "}";
    document.head.appendChild(s);
  }

  /* ---------- ホーム ---------- */
  var scene = null;
  function textRects(root) {
    var out = []; if (!root) return out;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, rg = document.createRange();
    while ((n = tw.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      var el = n.parentElement; if (!el || el.closest("[hidden]")) continue;
      rg.selectNodeContents(n);
      Array.prototype.forEach.call(rg.getClientRects(), function (r) { if (r.width && r.height) out.push(r); });
    }
    root.querySelectorAll("button, input, select, .btn, .go, .ic, svg, canvas, .meter, .pc-bg, .rc-grid button").forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width && r.height) out.push(r); });
    return out;
  }
  function hit(a, b) { var m = 2; return a.left < b.right + m && a.right > b.left - m && a.top < b.bottom + m && a.bottom > b.top - m; }
  function spot(p, r, w) {
    var top = p[0] === "t" ? r.top - 40 : r.bottom + 16 - 56, left = p[1] === "r" ? r.right - 10 - w : r.left + 10;
    return { top: top, left: left, bottom: top + 56, right: left + w };
  }
  function clearHome() {
    document.querySelectorAll("img.ban, .ban-scene").forEach(function (i) { i.remove(); });
    document.querySelectorAll(".ban-host").forEach(function (h) { h.classList.remove("ban-host"); });
    delete document.documentElement.dataset.banBg;
  }
  var DAY = ["stand", "jump", "bigjump", "doya", "yorokobu", "apron", "dosi", "sign", "point", "roll"], NIGHT = ["tired", "nemui", "stand", "doya", "apron", "think"];
  function pickScene(u) {
    if (scene) return scene;
    var last = {}; try { last = JSON.parse(localStorage.getItem("kq-ban-last") || "{}") || {}; } catch (_) {}
    var bg = pickOne(BG.filter(function (b) { return b.id !== last.bg; }));
    var h = new Date().getHours(), night = h >= 21 || h < 5;
    var cast = shuffle((night ? NIGHT : DAY).filter(function (k) { return u[k]; }));
    scene = { bg: bg, cast: cast, pos: shuffle(["tr", "tl", "br", "bl"]).concat(shuffle(["tr", "tl", "br", "bl"])), flip: cast.map(function () { return Math.random() < .3; }) };
    try { localStorage.setItem("kq-ban-last", JSON.stringify({ bg: bg.id })); } catch (_) {}
    return scene;
  }
  function put(host, src, cls, box, texts) {
    var img = document.createElement("img");
    img.className = "ban " + cls; img.src = src; img.alt = ""; img.setAttribute("aria-hidden", "true"); img.decoding = "async";
    host.classList.add("ban-host"); host.appendChild(img); texts.push(box);
  }
  function paintHome() {
    clearHome();
    if (!isF()) return;
    css();
    load().then(function (u) {
      if (!isF()) return;
      clearHome();
      var sc = pickScene(u);
      if (sc.bg.id !== "plain") document.documentElement.dataset.banBg = sc.bg.id;
      var view = document.querySelector("#v-home:not([hidden])") || document.querySelector("#v-mock:not([hidden])");
      if (!view || !Object.keys(u).length) return;
      var texts = textRects(view);
      // 模試タブ：ハチマキで応援
      if (view.id === "v-mock") {
        var mc = view.querySelector(".panel"), k2 = u.hachi ? "hachi" : u.kincho ? "kincho" : null;
        if (mc && k2) { var r0 = mc.getBoundingClientRect(); ["tr", "tl"].some(function (p) { var b = spot(p, r0, 56); if (texts.some(function (t) { return hit(b, t); })) return false; put(mc, u[k2], p, b, texts); return true; }); }
        return;
      }
      var hero = view.querySelector(".hero p");
      if (hero) { var p = document.createElement("p"); p.className = "ban-scene"; p.textContent = "きょうの背景：" + sc.bg.name; hero.after(p); }
      // 見出しのそばで手をふる
      var heroBox = view.querySelector(".hero");
      if (heroBox && !heroBox.hidden && u.wave) {
        var hr = heroBox.getBoundingClientRect();
        ["tr", "br"].some(function (pp) { var b = spot(pp, hr, 64); if (texts.some(function (t) { return hit(b, t); })) return false; put(heroBox, u.wave, pp, b, texts); return true; });
      }
      var cards = Array.prototype.filter.call(view.querySelectorAll(".blk.panel, .reco, .blk[data-blk=modes] .mode:nth-child(2), .blk[data-blk=modes] .mode.wide:last-child"), function (c) { return !c.hidden && !c.closest("[hidden]") && c.offsetParent !== null; }).slice(0, 5);
      var k = 0;
      cards.forEach(function (h, i) {
        if (k >= sc.cast.length) return;
        var r = h.getBoundingClientRect(), order = [sc.pos[i]].concat(shuffle(["tr", "tl", "br", "bl"].filter(function (x) { return x !== sc.pos[i]; })));
        for (var j = 0; j < order.length; j++) {
          var box = spot(order[j], r, 60);
          if (!texts.some(function (t) { return hit(box, t); })) { put(h, u[sc.cast[k]], order[j] + (sc.flip[k] ? " f" : ""), box, texts); k++; return; }
        }
      });
    });
  }

  /* ---------- 解く画面 ---------- */
  var fix = null, lastKey = "", ngPick = {}, subj = null;
  function vis(el) { return el && !el.closest("[hidden]") && el.offsetParent !== null; }
  function subject(u) {
    if (subj) return subj;
    var path = location.pathname, f = "";
    try { f = new URLSearchParams(location.search).get("field") || ""; } catch (_) {}
    var c;
    if (/keisoku/.test(path) || /計測/.test(f)) c = ["dosi"];
    else if (/sugiura|shinohara|kiso[di]/.test(path) || /画像|解剖|基礎医/.test(f)) c = ["dokuei"];
    else if (/ikou/.test(path) || /医用工学/.test(f)) c = ["xray"];
    else if (/撮影|装置/.test(f)) c = ["xray", "ct"];
    else if (/chiryo|yamauchi|houka/.test(path) || /治療|核医学|安全|法|物理|化学/.test(f)) c = ["sign"];
    else c = ["apron", "dosi", "sign", "xray", "ct", "dokuei"];
    c = c.filter(function (k) { return u[k]; });
    subj = c.length ? pickOne(c) : (u.apron ? "apron" : "stand");
    return subj;
  }
  function state(u) {
    var mv = document.getElementById("view-mock");
    var verdict = Array.prototype.filter.call(document.querySelectorAll(".verdict.ok,.verdict.ng,.jres.ok,.jres.ng"), vis)[0];
    if (verdict) {
      var r = verdict.getBoundingClientRect();
      if (r.bottom < 0) return "point";
      if (verdict.classList.contains("ok")) return "joy";
      if (!ngPick[verdict.dataset.banId || (verdict.dataset.banId = Math.random().toString(36).slice(2))]) ngPick[verdict.dataset.banId] = pickOne(["shock", "kuyashii"]);
      return ngPick[verdict.dataset.banId];
    }
    if (vis(mv) && !mv.classList.contains("exam") && mv.querySelector(".mk-form")) return pickMock();
    var ch = Array.prototype.filter.call(document.querySelectorAll(".choices, .opts, .opt, .choice"), vis)[0];
    if (ch) return "think";
    return subject(u);
  }
  var mockK = null; function pickMock() { return mockK || (mockK = pickOne(["hachi", "kincho"])); }
  function bottom() {
    var b = 16, kt = document.querySelector(".kt");
    if (kt && vis(kt)) b += kt.getBoundingClientRect().height;
    var g = document.querySelector(".kqg"); if (g && vis(g)) { var gr = g.getBoundingClientRect(); if (gr.left > innerWidth / 2 && gr.top > innerHeight / 2) b = Math.max(b, innerHeight - gr.top + 8); }
    return b;
  }
  function paintQuiz() {
    if (!isF()) { if (fix) fix.remove(); fix = null; return; }
    load().then(function (u) {
      if (!Object.keys(u).length) return;
      css();
      var k = state(u); if (!u[k]) k = u.stand ? "stand" : Object.keys(u)[0];
      if (!fix) { fix = document.createElement("img"); fix.className = "ban-fix"; fix.alt = ""; fix.setAttribute("aria-hidden", "true"); document.body.appendChild(fix); }
      fix.style.bottom = bottom() + "px";
      if (k !== lastKey) { lastKey = k; fix.src = u[k]; fix.classList.toggle("card", POSES[k] && !POSES[k][5]); }
    });
  }
  var qT = 0;
  function quizLater() { clearTimeout(qT); qT = setTimeout(paintQuiz, 60); }
  function startQuiz() {
    if (!isF() || document.getElementById("v-home")) return;
    paintQuiz();
    new MutationObserver(quizLater).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    addEventListener("scroll", quizLater, { passive: true });
    addEventListener("resize", quizLater);
  }

  /* ---------- 設定（マイページの「見た目」の中。?ban=on の端末だけ） ---------- */
  function setup() {
    var pick = document.getElementById("look-theme"); if (!pick) return;
    var btn = pick.querySelector('button[data-theme="f"]');
    if (!ON) { if (btn) btn.remove(); return; }
    if (btn) btn.hidden = false;
    if (document.getElementById("ban-box")) return;
    var box = document.createElement("div"); box.id = "ban-box"; box.className = "ban-box";
    box.innerHTML = '<p class="ban-h"><b>B案の絵</b>（この端末の中だけに保存。サイトには上がりません）</p>' +
      SHEETS.map(function (s) { return '<label class="ban-in"><span>' + s.name + '</span><input type="file" accept="image/*" data-sheet="' + s.id + '"></label>'; }).join("") +
      '<div class="ban-thumbs" id="ban-thumbs"></div><div class="row-btns"><button class="btn" type="button" id="ban-clear">読みこんだ絵を消す</button></div><p class="msg" id="ban-msg" role="status" aria-live="polite"></p>';
    pick.after(box);
    var st = document.createElement("style");
    st.textContent = ".ban-box{margin:0 0 16px;padding:10px 16px;border:1px solid var(--line);border-radius:14px}.ban-h{margin:0 0 8px;font-size:13px;color:var(--sub)}.ban-h b{color:var(--ink);font-size:15px}" +
      ".ban-in{display:grid;gap:4px;margin:0 0 8px;font-size:13px}.ban-in input{font:inherit;font-size:12px}" +
      ".ban-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;margin:8px 0}.ban-thumbs figure{margin:0;text-align:center;font-size:10px;color:var(--sub)}.ban-thumbs img{height:56px;max-width:100%;object-fit:contain;display:block;margin:0 auto 4px;background:var(--paper);border-radius:10px}";
    document.head.appendChild(st);
    var msg = box.querySelector("#ban-msg");
    function thumbs() {
      load().then(function (u) {
        var ks = Object.keys(POSES).filter(function (k) { return u[k]; });
        box.querySelector("#ban-thumbs").innerHTML = ks.map(function (k) { return '<figure><img src="' + u[k] + '" alt="">' + NAMES[k] + "</figure>"; }).join("");
        if (!ks.length) msg.textContent = "シート画像を選ぶと、1体ずつ切り抜いてこの端末に保存します。";
      });
    }
    box.addEventListener("change", function (e) {
      var inp = e.target.closest("input[data-sheet]"); if (!inp || !inp.files[0]) return;
      msg.textContent = "切り抜き中…";
      addSheet(inp.dataset.sheet, inp.files[0]).then(function (n) { msg.textContent = n + "体を保存しました。"; inp.value = ""; thumbs(); scene = null; paintHome(); })
        .catch(function (er) { msg.textContent = "うまく読めませんでした：" + (er && er.message || er); });
    });
    box.querySelector("#ban-clear").onclick = function () { clearAll().then(function () { msg.textContent = "消しました。"; thumbs(); paintHome(); }); };
    thumbs();
  }

  function paint() { if (document.getElementById("v-home")) { setup(); paintHome(); } else paintQuiz(); }
  window.KQBan = { paint: paint, addSheet: addSheet, clear: clearAll, _poses: POSES };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setup(); startQuiz(); });
  else { setup(); startQuiz(); }
})();
