/* 見た目「B案」（html[data-skin="f"]）＝りょうさん専用。キャラの絵はサイトに置かず、
   この端末で読みこんだシート画像から1体ずつ切り抜いて、端末の中（IndexedDB）だけに保存する。
   ・「B案」の名前（ボタン）はみんなに出す。絵は各自が自分の端末で読みこむ（サイトには絵を置かない）。?ban=off で開いた端末はボタンを消す（localStorage kq-ban-on="0"）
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
    if (q === "off") localStorage.setItem(LS, "0");
  } catch (_) {}
  var ON = true; try { ON = localStorage.getItem(LS) !== "0"; } catch (_) {}
  // ホーム画面のアプリはSafariと保存場所が別。ログインしてB案を選んだ記録（クラウド）が届いた端末でも設定を出す
  try { if (((((window.KQ && KQ.avatar.get()) || {}).look) || {}).theme === "f") { ON = true; localStorage.setItem(LS, "1"); } } catch (_) {}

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
  var URLS = null, RATIO = {}, blobs = {};
  function load() {
    if (URLS) return URLS;
    URLS = db().then(function (d) {
      return new Promise(function (ok) {
        var out = {}, c = d.transaction("img").objectStore("img").openCursor();
        c.onsuccess = function () {
          var cur = c.result;
          if (cur) { out[cur.key] = URL.createObjectURL(cur.value); blobs[cur.key] = cur.value; cur.continue(); } else ok(out);
        };
        c.onerror = function () { ok(out); };
      });
    }).then(function (out) {   // 絵の横幅をはかる（文字にかぶらない場所えらびに使う）
      return Promise.all(Object.keys(out).map(function (k) {
        return new Promise(function (ok) { var im = new Image(); im.onload = function () { RATIO[k] = im.naturalWidth / im.naturalHeight; ok(); }; im.onerror = ok; im.src = out[k]; });
      })).then(function () { return out; });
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
    var lite = function (i) { var r = a[i * 4], gg = a[i * 4 + 1], b = a[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); return p[6] ? mx >= 232 && mx - mn <= 22 : mx >= 200 && mx - mn <= 48; };   // 自分の画像は肌色をぬかないように白に近い色だけ
    if (p[5] === "auto") {   // 自分の画像：まわりが白っぽい単色なら背景をぬく。もう透明ならそのまま。それ以外は角丸の小窓
      var ed = 0, tr = 0, en = 0;
      for (var q = 0; q < n; q++) { var qx = q % W, qy = (q - qx) / W; if (qx && qy && qx < W - 1 && qy < H - 1) continue; en++; if (a[q * 4 + 3] < 20) tr++; else if (lite(q)) ed++; }
      if (tr / en > 0.5) return c;
      if (ed / en < 0.7) return round(c);
    }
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
    if (sn && !p[6]) {   // （自分の画像では、肌など明るい色に穴があかないよう、この手順はしない）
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
      if (bg[i] || sizes[lab[i]] < big * (p[6] ? 0.04 : 0.015)) { a[i * 4 + 3] = 0; continue; }
      var x3 = i % W, y3 = (i - x3) / W;
      if (x3 < minx) minx = x3; if (x3 > maxx) maxx = x3; if (y3 < miny) miny = y3; if (y3 > maxy) maxy = y3;
    }
    // ふちをなめらかに：透明のとなりの点は半透明に（白っぽいふち＝もとの背景のにじみはさらに薄く）
    var al = new Uint8Array(n); for (i = 0; i < n; i++) al[i] = a[i * 4 + 3];
    for (i = 0; i < n; i++) {
      if (!al[i]) continue;
      var x4 = i % W, y4 = (i - x4) / W;
      var edge = (x4 > 0 && !al[i - 1]) || (x4 < W - 1 && !al[i + 1]) || (y4 > 0 && !al[i - W]) || (y4 < H - 1 && !al[i + W]);
      if (!edge) continue;
      var r4 = a[i * 4], g4 = a[i * 4 + 1], b4 = a[i * 4 + 2], mx4 = Math.max(r4, g4, b4), mn4 = Math.min(r4, g4, b4);
      a[i * 4 + 3] = mx4 >= 200 && mx4 - mn4 <= 48 ? 60 : 170;
    }
    g.putImageData(d, 0, 0);
    if (maxx <= minx) return c;
    var o = document.createElement("canvas"); o.width = maxx - minx + 1; o.height = maxy - miny + 1;
    o.getContext("2d").drawImage(c, minx, miny, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }
  function round(c) {   // 装置がうしろにある絵：角丸14pxの小窓に
    var o = document.createElement("canvas"); o.width = c.width; o.height = c.height; o.dataset.card = "1";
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
  // どのシートかを見分ける：縦長＝表情集、緑の枠が多い＝公式、うすむらさきの地が多い＝勉強、それ以外＝技師
  function guess(im) {
    if (im.naturalHeight > im.naturalWidth) return "hyojo";
    var c = document.createElement("canvas"); c.width = 96; c.height = 64;
    var g = c.getContext("2d"); g.drawImage(im, 0, 0, 96, 64);
    var a = g.getImageData(0, 0, 96, 64).data, n = 96 * 64, gr = 0, lv = 0;
    for (var i = 0; i < n; i++) {
      var r = a[i * 4], gg = a[i * 4 + 1], b = a[i * 4 + 2];
      if (gg > r + 25 && gg > b + 10) gr++;
      if (b > gg + 12 && r > gg + 4 && gg > 200) lv++;
    }
    return gr / n > 0.03 ? "koshiki" : lv / n > 0.08 ? "benkyo" : "gishi";
  }
  function addMany(files) {
    var done = [];
    return Array.prototype.reduce.call(files, function (pr, f) {
      return pr.then(function () { return readImg(f); }).then(function (im) { var id = guess(im); done.push(id); return addSheet(id, f); });
    }, Promise.resolve()).then(function () { return done; });
  }
  // 自分のキャラ：場面ごとに何枚でも。キーは g:<場面>:<時刻>（小窓のものは末尾 :c）
  var SCENES = [["all", "どの場面でも（ランダム）"], ["hi", "ホーム（あいさつ）"], ["think", "考え中（出題中）"], ["ok", "正解"], ["ng", "不正解"], ["exp", "解説"], ["mock", "模試の前"]];
  function addOwn(scene, files) {
    return Array.prototype.reduce.call(files, function (pr, f, i) {
      return pr.then(function () { return readImg(f); }).then(function (im) {
        var c = cutOne(im, { w: im.naturalWidth, h: im.naturalHeight }, [0, 0, 0, im.naturalWidth, im.naturalHeight, "auto", 1]);
        var key = "g:" + scene + ":" + Date.now() + i + (c.dataset && c.dataset.card ? ":c" : "");
        return blob(c).then(function (b) { return tx("readwrite", function (s) { s.put(b, key); }); });
      });
    }, Promise.resolve()).then(function () { URLS = null; });
  }
  function addBg(file) {
    return readImg(file).then(function (im) {
      var s = Math.min(1, 1600 / im.naturalWidth), c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      return new Promise(function (ok) { c.toBlob(ok, "image/jpeg", 0.85); });
    }).then(function (b) { return tx("readwrite", function (s) { s.put(b, "g:bg"); }); }).then(function () { URLS = null; });
  }
  // ミニキャラの表（りょうさんの表 859×2576 の割合）から1人ずつ切り抜く。表の形がちがうときは1枚ずつ入れてもらう
  var SHEET_G = { w: 859, h: 2576, cells: [
    [8, 12, 222, 372], [222, 12, 438, 372], [438, 12, 648, 372], [650, 12, 852, 372],
    [6, 525, 208, 918], [206, 525, 410, 918], [410, 525, 628, 918], [628, 525, 852, 918],
    [0, 1128, 206, 1492], [206, 1128, 418, 1492], [414, 1128, 652, 1492], [654, 1128, 856, 1492],
    [4, 1634, 210, 1952], [210, 1634, 436, 1952], [452, 1634, 642, 1952], [644, 1634, 842, 1952],
    [26, 2140, 294, 2518], [298, 2140, 572, 2518], [588, 2140, 846, 2518]] };
  function addOwnSheet(file) {
    return readImg(file).then(function (im) {
      var r = im.naturalHeight / im.naturalWidth;
      if (Math.abs(r - SHEET_G.h / SHEET_G.w) > 0.15) throw new Error("表の形がちがうみたいです（1枚ずつの欄から入れてください）");
      var t = Date.now();
      return Promise.all(SHEET_G.cells.map(function (c, i) {
        return blob(cutOne(im, SHEET_G, [0].concat(c).concat([1, 1]))).then(function (b) { return ["g:all:" + t + "-" + i, b]; });
      }));
    }).then(function (list) { return tx("readwrite", function (s) { list.forEach(function (x) { s.put(x[1], x[0]); }); }).then(function () { URLS = null; return list.length; }); });
  }
  function delKey(k) { return tx("readwrite", function (s) { s.delete(k); }).then(function () { URLS = null; }); }
  function clearAll() {   // B案の絵だけ消す（自分のキャラは残す）
    return load().then(function (u) { return tx("readwrite", function (s) { Object.keys(u).forEach(function (k) { if (k.indexOf("g:") !== 0) s.delete(k); }); }); }).then(function () { URLS = null; });
  }

  /* ---------- 共通 ---------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickOne(a) { return a[Math.floor(Math.random() * a.length)]; }
  // f＝B案（シートから切り抜き）、g＝自分のキャラ（場面ごとに好きな画像）
  function mode() { var t = document.documentElement.dataset.skin; return t === "f" || t === "g" ? t : null; }
  function isF() { return !!mode(); }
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
      ".ban{position:absolute;right:10px;top:-40px;height:56px;width:auto;max-width:110px;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none;z-index:1}" +
      ".ban.tl{right:auto;left:10px}.ban.br{top:auto;bottom:-16px}.ban.bl{top:auto;bottom:-16px;right:auto;left:10px}.ban.f{transform:scaleX(-1)}" +
      ".ban-scene{margin:4px 0 0;font-size:12px;color:var(--sub)}" +
      ".ban.in{top:50%;bottom:auto;right:8px;left:auto;transform:translateY(-50%)}" +
      ".ban.s40{height:40px}.ban.card{border:1px solid var(--line,#e4d9f2);border-radius:14px}" +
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
  // キャラの多さ。端末ごと。大＝ホーム5か所＋見出し・解く画面は出題中/判定/解説、中＝ホーム2か所＋見出し・出題中/判定、小＝見出しだけ・判定だけ
  // 出さないキャラ（設定の一覧でタップして切りかえ）。端末ごと
  function blocked() { try { return JSON.parse(localStorage.getItem("kq-ban-off") || "[]") || []; } catch (_) { return []; } }
  function usable(u) {
    var off = blocked(), o = {}, m = mode();
    Object.keys(u).forEach(function (k) {
      var own = k.indexOf("g:") === 0;
      if (off.indexOf(k) < 0 && (m === "g" ? own && k !== "g:bg" : !own)) o[k] = u[k];
    });
    return o;
  }
  // 自分のキャラの場面ごとの候補（その場面が空なら ホーム → ぜんぶ の順で代わりに）
  function ownPool(name, u) {
    var ks = Object.keys(u), c = ks.filter(function (k) { return k.indexOf("g:" + name + ":") === 0 || k.indexOf("g:all:") === 0; });   // 「どの場面でも」の子もまぜる
    if (!c.length) c = ks.filter(function (k) { return k.indexOf("g:hi:") === 0; });
    return c.length ? c : ks;
  }
  function isCard(k) { return POSES[k] ? !POSES[k][5] : /:c$/.test(k); }
  function amt() { try { return localStorage.getItem("kq-ban-amt") || "l"; } catch (_) { return "l"; } }
  // 場面ごとに合うポーズ。この中からランダム（同じ問題のあいだは同じ子）
  var POOL = { ok: ["joy", "yorokobu", "doya", "gokaku", "jump", "bigjump"], ng: ["shock", "kuyashii", "odoroku", "tired"], think: ["think", "desk", "kincho"], exp: ["point", "sign", "dosi", "doya"], mock: ["hachi", "kincho"], hi: ["wave", "stand", "jump", "bigjump"] };
  function pickFor(el, pool, u) {
    var c = mode() === "g" ? ownPool(pool, u) : POOL[pool].filter(function (k) { return u[k]; }); if (!c.length) return null;
    var key = "ban" + pool;
    if (el.dataset[key] && u[el.dataset[key]]) return el.dataset[key];
    return (el.dataset[key] = pickOne(c));
  }
  var DAY = ["stand", "jump", "bigjump", "doya", "yorokobu", "apron", "dosi", "sign", "point", "roll"], NIGHT = ["tired", "nemui", "stand", "doya", "apron", "think"];
  function pickScene(u) {
    if (scene) return scene;
    var last = {}; try { last = JSON.parse(localStorage.getItem("kq-ban-last") || "{}") || {}; } catch (_) {}
    var bg = pickOne(BG.filter(function (b) { return b.id !== last.bg; }));
    var h = new Date().getHours(), night = h >= 21 || h < 5;
    var cast = mode() === "g" ? shuffle(ownPool("hi", u).concat(ownPool("ok", u)).filter(function (k, i, a) { return a.indexOf(k) === i; })) : shuffle((night ? NIGHT : DAY).filter(function (k) { return u[k]; }));
    scene = { bg: bg, cast: cast, pos: shuffle(["tr", "tl", "br", "bl"]).concat(shuffle(["tr", "tl", "br", "bl"])), flip: cast.map(function () { return Math.random() < .3; }) };
    try { localStorage.setItem("kq-ban-last", JSON.stringify({ bg: bg.id })); } catch (_) {}
    return scene;
  }
  function wOf(k, h) { return Math.min(110, Math.round((h || 56) * (RATIO[k] || 1))); }
  function put(host, src, cls, box, texts) {
    var img = document.createElement("img");
    img.className = "ban " + cls; img.src = src; img.alt = ""; img.setAttribute("aria-hidden", "true"); img.decoding = "async";
    host.classList.add("ban-host"); host.appendChild(img); texts.push(box);
  }
  var again = 0;
  function paintHome(re) {
    if (re !== true) { clearTimeout(again); again = setTimeout(function () { paintHome(true); }, 1500); }   // あとから数字などが入って並びが変わっても、置きなおす
    clearHome();
    if (!isF()) return;
    css();
    load().then(function (u) {
      u = usable(u);
      if (!isF()) return;
      clearHome();
      var sc = pickScene(u);
      if (mode() === "f" && sc.bg.id !== "plain") document.documentElement.dataset.banBg = sc.bg.id;
      var view = Array.prototype.filter.call(document.querySelectorAll("section.view[id^=v-]"), function (v) { return !v.hidden; })[0];
      if (!view || !Object.keys(u).length) return;
      var id = view.id.slice(2);
      if (id === "home") {   // 先に入れてから測る（あとで入れると下のカードがずれる）
        var hero = view.querySelector(".hero p");
        if (hero && mode() === "f") { var p = document.createElement("p"); p.className = "ban-scene"; p.textContent = "きょうの背景：" + sc.bg.name; hero.after(p); }
      }
      var texts = textRects(view), heroOk = false;
      // タブごとの顔ぶれ（ホームは昼夜で変える）
      var SET = { mock: ["hachi", "kincho", "gokaku", "doya"], drill: ["desk", "think", "point", "apron", "dosi", "sign", "dokuei"], me: ["doya", "yorokobu", "stand", "gokaku", "roll", "jump"], stats: ["gokaku", "yorokobu", "doya", "point", "bigjump"], bm: ["point", "desk", "think", "stand"] };
      var OWN = { mock: ["mock", "hi"], drill: ["think", "exp"], me: ["hi", "ok"], stats: ["ok", "hi"], bm: ["exp", "think"] };
      var cast = id === "home" ? sc.cast : mode() === "g" ? shuffle((OWN[id] || ["hi"]).reduce(function (a, n) { return a.concat(ownPool(n, u)); }, []).filter(function (k, i, a) { return a.indexOf(k) === i; })) : shuffle((SET[id] || DAY).filter(function (k) { return u[k]; }));
      if (id === "home") {
        // 見出しのそばで手をふる
        var heroBox = view.querySelector(".hero");
        if (heroBox && !heroBox.hidden) {
          // （見出しに置けなかったら、小のときはカードに1つ置く）
          var hr = heroBox.getBoundingClientRect();
          var hk = pickFor(heroBox, "hi", u);
          if (hk) heroOk = ["tr", "br", "tl", "bl"].some(function (pp) { var b = spot(pp, hr, wOf(hk)); if (texts.some(function (t) { return hit(b, t); })) return false; put(heroBox, u[hk], pp + (isCard(hk) ? " card" : ""), b, texts); return true; });
        }
      }
      // 見えているカード（パネル・おすすめ・演習モード・今日やること）に1体ずつ。足りなければ顔ぶれをくり返す
      var cards = Array.prototype.filter.call(view.querySelectorAll(".panel, .reco, .mode, .todo"), function (c) { return !c.closest("[hidden]") && c.offsetParent !== null && !c.parentElement.closest(".panel, .reco, .mode, .todo"); });
      var want = { l: 5, m: 2, s: heroOk ? 0 : 1 }[amt()];   // 置けたカードがこの数になるまで、上から順に試す
      var k = 0;
      cards.forEach(function (h, i) {
        if (!cast.length || k >= want) return;
        var r = h.getBoundingClientRect(), p0 = sc.pos[i % sc.pos.length], order = [p0].concat(shuffle(["tr", "tl", "br", "bl"].filter(function (x) { return x !== p0; })));
        for (var j = 0; j < order.length; j++) {
          var ck = cast[k % cast.length], box = spot(order[j], r, wOf(ck));
          if (!texts.some(function (t) { return hit(box, t); })) { put(h, u[ck], order[j] + (sc.flip[k % sc.flip.length] && !isCard(ck) ? " f" : "") + (isCard(ck) ? " card" : ""), box, texts); k++; return; }
        }
      });
    });
  }

  /* ---------- 解く画面（固定しない：カードや判定の枠の角に置いて、画面といっしょに流れる） ---------- */
  var subj = null, lastSig = "";
  function vis(el) { return el && !el.closest("[hidden]") && el.offsetParent !== null; }
  function first(sel) { return Array.prototype.filter.call(document.querySelectorAll(sel), vis)[0]; }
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
  // [置く場所, 絵] のリスト
  function plan(u) {
    var out = [], a = amt(), verdict = first(".verdict.ok,.verdict.ng,.jres.ok,.jres.ng");
    if (verdict) {
      out.push([verdict, pickFor(verdict, verdict.classList.contains("ok") ? "ok" : "ng", u), ["in", "tr", "br"], verdict.querySelector(".big")]);
      var exp = first(".exp"); if (exp && a === "l") out.push([exp, pickFor(exp, "exp", u), ["tr", "br", "tl", "bl"]]);
      return out;
    }
    var mv = document.getElementById("view-mock");
    if (vis(mv) && !mv.classList.contains("exam")) {
      var mh = mv.querySelector(".mk-hero") || mv.querySelector(".panel") || mv;
      if (a !== "s") out.push([mh, pickFor(mh, "mock", u), ["tr", "br", "tl", "bl"]]);
      return out;
    }
    var ch = first(".choices, .opts");
    if (ch) { if (a !== "s") out.push([ch.parentElement, pickFor(ch, "think", u), ["tr", "br", "tl", "bl"]]); return out; }
    var top = first("h1"); top = top && (top.closest("header, section, .panel, .card, .hero") || top.parentElement);
    // 始める前の画面の技師ポーズは出さない（2026-12-10 りょうさん「全部−1」）
    return out;
  }
  function inBox(r, w, h) { h = h || 56; var top = r.top + (r.height - h) / 2; return { top: top, bottom: top + h, left: r.right - 8 - w, right: r.right - 8 }; }
  function paintQuiz() {
    if (!isF()) { document.querySelectorAll("img.ban").forEach(function (i) { i.remove(); }); return; }
    load().then(function (u) {
      u = usable(u);
      if (!Object.keys(u).length) return;
      css();
      var pl = plan(u).filter(function (x) { return x[0] && u[x[1]]; });
      var sig = pl.map(function (x) { return x[1]; }).join(","), still = pl.every(function (x) { var i = x[0].querySelector("img.ban"); return i && i.dataset.k === x[1]; });
      if (sig === lastSig && still) {   // 同じ絵がもう置いてあれば、あとから出た文字にかぶっていないかだけ見る
        var imgs = Array.prototype.slice.call(document.querySelectorAll("img.ban"));
        imgs.forEach(function (i) { i.style.display = "none"; });
        var tx = textRects(document.body);
        imgs.forEach(function (i) { i.style.display = ""; });
        var over = imgs.some(function (i) { var r = i.getBoundingClientRect(); return tx.some(function (t) { return hit({ top: r.top, bottom: r.bottom, left: r.left, right: r.right }, t); }); });
        if (!over) return;
      }
      lastSig = sig;
      document.querySelectorAll("img.ban").forEach(function (i) { i.remove(); });
      document.querySelectorAll(".ban-host").forEach(function (h) { h.classList.remove("ban-host"); });
      var texts = textRects(document.body);
      pl.forEach(function (x) {
        var k = x[1], w = wOf(k), tries = x[2].map(function (p) { return [x[0], p]; });
        if (x[3]) tries.push([x[3], "in2"]);   // 判定の枠に場所がなければ「正解！」の行の右に
        for (var j = 0; j < tries.length; j++) {
          var host = tries[j][0], p = tries[j][1], r = host.getBoundingClientRect(), box = p === "in" ? inBox(r, w) : p === "in2" ? inBox(r, Math.round(w * 40 / 56), 40) : spot(p, r, w);
          if (texts.some(function (t) { return hit(box, t); })) continue;
          put(host, u[k], (p === "in2" ? "in s40" : p) + (isCard(k) ? " card" : ""), box, texts);
          host.lastElementChild.dataset.k = k;
          return;
        }
      });
    });
  }
  var qT = 0;
  function quizLater(recs) {
    if (recs && recs.length && recs.every(function (r) { return r.type === "childList" ? Array.prototype.every.call(r.addedNodes, function (n) { return n.classList && n.classList.contains("ban"); }) && Array.prototype.every.call(r.removedNodes, function (n) { return n.classList && n.classList.contains("ban"); }) : r.target.classList && r.target.classList.contains("ban-host"); })) return;   // 自分で置いた絵の出し入れは無視
    clearTimeout(qT); qT = setTimeout(paintQuiz, 80);
  }
  function startQuiz() {
    if (!isF() || document.getElementById("v-home")) return;
    paintQuiz();
    new MutationObserver(quizLater).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    addEventListener("resize", function () { lastSig = ""; quizLater(); });
  }

  /* ---------- 設定（マイページの「見た目」の中。?ban=on の端末だけ） ---------- */
  function setupOwn(pick) {
    var box = document.getElementById("own-box");
    if (box) { box.hidden = mode() !== "g"; return; }
    box = document.createElement("div"); box.id = "own-box"; box.className = "ban-box";
    box.innerHTML = '<p class="ban-h"><b>自分のキャラ</b>（好きな画像を場面ごとに入れてね。この端末の中だけに保存され、サイトには上がりません。1枚に1人だと、白っぽい背景は自動でぬきます）</p>' +
      SCENES.map(function (x) { return '<div class="own-row"><label class="ban-in"><span><b>' + x[1] + '</b></span><input type="file" accept="image/*" multiple data-own="' + x[0] + '"></label><div class="ban-thumbs" data-list="' + x[0] + '"></div></div>'; }).join("") +
      '<div class="own-row"><label class="ban-in"><span><b>ミニキャラの表から切り抜く</b>（表を1枚えらぶと、1人ずつ「どの場面でも」に入ります）</span><input type="file" accept="image/*" data-own-sheet="1"></label></div>' +
      '<div class="own-row"><label class="ban-in"><span><b>背景画像</b>（なくてもOK。うすく重ねて読みやすくします）</span><input type="file" accept="image/*" data-own-bg="1"></label><div class="ban-thumbs" data-list="bg"></div></div>' +
      '<div class="ban-amt" role="group" aria-label="キャラの多さ"><span>キャラの多さ</span>' + [["l", "大"], ["m", "中"], ["s", "小"]].map(function (x) { return '<button type="button" class="btn" data-amt="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ban-note">キャラをタップすると「出さない」にできます（もう一度タップでもどる）。</p><div class="row-btns"><button class="btn" type="button" id="own-clear">自分のキャラを全部消す</button></div><p class="msg" id="own-msg" role="status" aria-live="polite"></p>';
    (document.getElementById("ban-box") || pick).after(box);
    box.hidden = mode() !== "g";
    var msg = box.querySelector("#own-msg");
    function list() {
      load().then(function (u) {
        SCENES.concat([["bg"]]).forEach(function (x) {
          var ks = Object.keys(u).filter(function (k) { return x[0] === "bg" ? k === "g:bg" : k.indexOf("g:" + x[0] + ":") === 0; });
          var off = blocked();
          box.querySelector('[data-list="' + x[0] + '"]').innerHTML = ks.map(function (k) {
            if (x[0] === "bg") return '<button type="button" class="ban-th" data-del="' + k + '"><img src="' + u[k] + '" alt="">消す</button>';
            var o = off.indexOf(k) >= 0;
            return '<button type="button" class="ban-th' + (o ? " off" : "") + '" data-blk="' + k + '" aria-pressed="' + !o + '"><img src="' + u[k] + '" alt="">' + (o ? "<small>出さない</small>" : "") + "</button>";
          }).join("");
        });
      });
      box.querySelectorAll("[data-amt]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.amt === amt())); });
    }
    box.addEventListener("change", function (e) {
      var inp = e.target.closest("input[data-own], input[data-own-bg], input[data-own-sheet]"); if (!inp || !inp.files.length) return;
      msg.textContent = "読みこみ中…";
      (inp.dataset.ownBg ? addBg(inp.files[0]) : inp.dataset.ownSheet ? addOwnSheet(inp.files[0]) : addOwn(inp.dataset.own, inp.files)).then(function () { msg.textContent = "保存しました。"; inp.value = ""; list(); scene = null; paintHome(); ownBg(); })
        .catch(function (er) { msg.textContent = "うまく読めませんでした：" + (er && er.message || er); });
    });
    box.addEventListener("click", function (e) {
      var bk = e.target.closest("[data-blk]");
      if (bk) {
        var off = blocked(), k = bk.dataset.blk, i = off.indexOf(k);
        if (i >= 0) off.splice(i, 1); else off.push(k);
        try { localStorage.setItem("kq-ban-off", JSON.stringify(off)); } catch (_) {}
        msg.textContent = i >= 0 ? "また出すようにしました。" : "出さないようにしました。"; scene = null; list(); return;
      }
      if (e.target.id === "own-clear") {
        if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "本当に全部消す"; return; }
        load().then(function (u) { return tx("readwrite", function (st) { Object.keys(u).forEach(function (k) { if (k.indexOf("g:") === 0) st.delete(k); }); }); })
          .then(function () { URLS = null; e.target.dataset.sure = ""; e.target.textContent = "自分のキャラを全部消す"; msg.textContent = "消しました。"; list(); scene = null; paintHome(); ownBg(); });
        return;
      }
      var d = e.target.closest("[data-del]");
      if (d) { delKey(d.dataset.del).then(function () { msg.textContent = "消しました。"; list(); scene = null; paintHome(); ownBg(); }); return; }
      var b = e.target.closest("[data-amt]"); if (!b) return;
      try { localStorage.setItem("kq-ban-amt", b.dataset.amt); } catch (_) {}
      list(); paintHome(); msg.textContent = "キャラの多さを「" + b.textContent + "」にしました。";
    });
    list();
  }
  function setup() {
    var pk = document.getElementById("look-theme");
    if (pk) { var gb = pk.querySelector('button[data-theme="g"]'); if (gb) gb.hidden = false; setupOwn(pk); }
    try { if (!ON && ((((window.KQ && KQ.avatar.get()) || {}).look) || {}).theme === "f") { ON = true; localStorage.setItem(LS, "1"); } } catch (_) {}
    var pick = document.getElementById("look-theme"); if (!pick) return;
    var btn = pick.querySelector('button[data-theme="f"]');
    if (!ON) { if (btn) btn.remove(); return; }
    if (btn) btn.hidden = false;
    var old = document.getElementById("ban-box");
    if (old) { old.hidden = !isF(); return; }   // 読みこみ欄はB案を選んでいるときだけ
    var box = document.createElement("div"); box.id = "ban-box"; box.className = "ban-box";
    box.innerHTML = '<p class="ban-h"><b>B案の絵</b>（自分で持っているシート画像を選んでね。この端末の中だけに保存され、サイトには上がりません）</p>' +
      '<label class="ban-in"><span><b>4枚まとめて選ぶ</b>（どれがどのシートかは自動で見分けます）</span><input type="file" accept="image/*" multiple data-many="1"></label>' +
      '<details class="ban-one"><summary>1枚ずつ選ぶ</summary>' +
      SHEETS.map(function (s) { return '<label class="ban-in"><span>' + s.name + '</span><input type="file" accept="image/*" data-sheet="' + s.id + '"></label>'; }).join("") + '</details>' +
      '<div class="ban-amt" role="group" aria-label="キャラの多さ"><span>キャラの多さ</span>' + [["l", "大"], ["m", "中"], ["s", "小"]].map(function (x) { return '<button type="button" class="btn" data-amt="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ban-note" id="ban-note" hidden>タップすると「出さない」にできます（もう一度タップでもどる）</p><div class="ban-thumbs" id="ban-thumbs"></div><div class="row-btns"><button class="btn" type="button" id="ban-clear">読みこんだ絵を消す</button></div><p class="msg" id="ban-msg" role="status" aria-live="polite"></p>';
    pick.after(box); box.hidden = !isF();
    var st = document.createElement("style");
    st.textContent = ".own-row{margin:0 0 8px}.ban-box{margin:0 0 16px;padding:10px 16px;border:1px solid var(--line);border-radius:14px}.ban-h{margin:0 0 8px;font-size:13px;color:var(--sub)}.ban-h b{color:var(--ink);font-size:15px}" +
      ".ban-amt{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:13px}.ban-amt span{color:var(--sub);margin-right:4px}.ban-amt button{min-width:48px;padding:4px 10px}.ban-amt button[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}" +
      ".ban-one{margin:0 0 8px;font-size:13px}.ban-one summary{cursor:pointer;color:var(--sub);margin-bottom:8px}.ban-in{display:grid;gap:4px;margin:0 0 8px;font-size:13px}.ban-in input{font:inherit;font-size:12px}" +
      ".ban-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;margin:8px 0}.ban-note{margin:8px 0 0;font-size:12px;color:var(--sub)}.ban-th{margin:0;padding:4px 0;border:0;background:none;font:inherit;text-align:center;font-size:10px;color:var(--sub);cursor:pointer}.ban-th small{display:block;font-size:10px;color:var(--ng,#d23c3c)}.ban-th.off img{opacity:.25}.ban-thumbs img{height:56px;max-width:100%;object-fit:contain;display:block;margin:0 auto 4px;background:var(--paper);border-radius:10px}";
    document.head.appendChild(st);
    var msg = box.querySelector("#ban-msg");
    function thumbs() {
      load().then(function (u) {
        var ks = Object.keys(POSES).filter(function (k) { return u[k]; });
        var off = blocked();
        box.querySelector("#ban-thumbs").innerHTML = ks.map(function (k) { var o = off.indexOf(k) >= 0; return '<button type="button" class="ban-th' + (o ? " off" : "") + '" data-k="' + k + '" aria-pressed="' + !o + '"><img src="' + u[k] + '" alt="">' + NAMES[k] + (o ? "<small>出さない</small>" : "") + "</button>"; }).join("");
        box.querySelector("#ban-note").hidden = !ks.length;
        if (!ks.length) msg.textContent = "シート画像（4枚）を選ぶと、1体ずつ切り抜いてこの端末に保存します。";
      });
    }
    box.addEventListener("change", function (e) {
      var many = e.target.closest("input[data-many]");
      if (many && many.files.length) {
        msg.textContent = "切り抜き中…";
        addMany(many.files).then(function (ids) {
          var nm = ids.map(function (id) { return SHEETS.filter(function (x) { return x.id === id; })[0].name; });
          msg.textContent = nm.join("・") + " を読みこみました。" + (ids.length < 4 ? "（のこりも選んでね）" : "");
          many.value = ""; thumbs(); scene = null; paintHome();
        }).catch(function (er) { msg.textContent = "うまく読めませんでした：" + (er && er.message || er); });
        return;
      }
      var inp = e.target.closest("input[data-sheet]"); if (!inp || !inp.files[0]) return;
      msg.textContent = "切り抜き中…";
      addSheet(inp.dataset.sheet, inp.files[0]).then(function (n) { msg.textContent = n + "体を保存しました。"; inp.value = ""; thumbs(); scene = null; paintHome(); })
        .catch(function (er) { msg.textContent = "うまく読めませんでした：" + (er && er.message || er); });
    });
    function amtPaint() { box.querySelectorAll("[data-amt]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.amt === amt())); }); }
    box.addEventListener("click", function (e) {
      var th = e.target.closest(".ban-th");
      if (th) {
        var off = blocked(), k = th.dataset.k, i = off.indexOf(k);
        if (i >= 0) off.splice(i, 1); else off.push(k);
        try { localStorage.setItem("kq-ban-off", JSON.stringify(off)); } catch (_) {}
        msg.textContent = "「" + NAMES[k] + "」を" + (i >= 0 ? "また出すようにしました。" : "出さないようにしました。");
        scene = null; thumbs(); return;
      }
      var b = e.target.closest("[data-amt]"); if (!b) return;
      try { localStorage.setItem("kq-ban-amt", b.dataset.amt); } catch (_) {}
      amtPaint(); paintHome(); msg.textContent = "キャラの多さを「" + b.textContent + "」にしました（大＝いちばん多い）。";
    });
    amtPaint();
    box.querySelector("#ban-clear").onclick = function () { clearAll().then(function () { msg.textContent = "消しました。"; thumbs(); paintHome(); }); };
    thumbs();
  }

  // 自分のキャラ：背景画像（端末の中だけ）。読みやすいように上から白っぽい空色を重ねる
  function ownBg() {
    var st = document.getElementById("kq-own-bg");
    if (mode() !== "g") { if (st) st.remove(); return; }
    load().then(function (u) {
      if (!u["g:bg"]) { if (st) st.remove(); return; }
      if (!st) { st = document.createElement("style"); st.id = "kq-own-bg"; document.head.appendChild(st); }
      st.textContent = 'html[data-skin="g"] body{background:linear-gradient(rgba(238,249,251,.82),rgba(238,249,251,.82)) fixed,url("' + u["g:bg"] + '") center/cover no-repeat fixed}' +
        '@media (prefers-color-scheme:dark){html[data-skin="g"] body{background:linear-gradient(rgba(16,30,44,.86),rgba(16,30,44,.86)) fixed,url("' + u["g:bg"] + '") center/cover no-repeat fixed}}';
    });
  }
  function paint() {
    ownBg(); if (document.getElementById("v-home")) { setup(); paintHome(); } else paintQuiz(); }
  addEventListener("hashchange", function () { if (document.getElementById("v-home")) setTimeout(paintHome, 50); });
  window.KQBan = { paint: paint, addSheet: addSheet, clear: clearAll, _poses: POSES };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setup(); ownBg(); startQuiz(); });
  else { setup(); ownBg(); startQuiz(); }
})();
