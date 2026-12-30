/* 勉強用BGM（shared/timer.js が読みこむ。タイマーと同じく、みんなに公開）
   ・曲は bgm/01.m4a〜27.m4a（元の音源からAAC 160kbps・高音そのままで作りなおし、約110MB。12・13は環境音、14〜27はおうちクリスマス）。ページを開いただけでは読みこまない（再生した曲だけ取る）
   ・単曲ループ（トグル）／おまかせ再生（入れた曲だけランダム・同じ曲が続かない）／音量
   ・どの曲をおまかせに入れるか・音量などは端末に保存（localStorage kq-bgm-v1）
   ・画面を消しても止まらないよう <audio> で鳴らす。ロック画面・コントロールセンターから再生／停止（Media Session）
   ・サイトを開いた時は必ず止まった状態（再生ボタンを押した時だけ流れる）。
   ・このサイトはページが分かれているので、ページを移ると音がいったん切れる。
     移った先で、続きの位置から自動で再生しなおす（ブラウザが自動再生を止めた時は、画面のどこかを1回さわると続きから）
   ・7〜11はフリー音源（CC BY）。クレジットはパネル下の「曲のクレジット」（たたみ）
   ・オフライン：流した曲はそのまま端末に保存（sw.js の箱 kq-bgm-v1）。全曲は「オフライン用に全曲保存」ボタンで。
     Wi-Fi だと分かる端末（Android の Chrome など）は、Wi-Fi の間だけうらで自動保存。
     iPhone のようにWi-Fiか分からない端末は、BGMを1回でも流したことがある人だけ自動で保存（2026-12-10 りょうさん） */
(function () {
  "use strict";
  if (window.KQBgm) return;
  var KEY = "kq-bgm-v1";
  var meS = document.currentScript || document.querySelector('script[src*="shared/bgm.js"]');
  var ROOT = new URL("../", meS && meS.src ? meS.src : location.href);
  var TRACKS = [
    "雨のローファイ1", "雨のローファイ2", "暖炉ジャズ1", "暖炉ジャズ2", "海辺のボサノバ1", "海辺のボサノバ2",
    "カフェジャズ", "まったりジャズ", "ベースジャズ", "ほんわかピアノ", "ローファイビート",
    "環境音：図書館の静けさ", "環境音：流氷の海",
    "おうちクリスマス1", "おうちクリスマス2", "おうちクリスマス3", "おうちクリスマス4", "おうちクリスマス5", "おうちクリスマス6", "おうちクリスマス7",
    "おうちクリスマス8", "おうちクリスマス9", "おうちクリスマス10", "おうちクリスマス11", "おうちクリスマス12", "おうちクリスマス13", "おうちクリスマス14"
  ];
  // ジャンル（曲を選ぶの中でまとめて表示。ジャンルごとにおまかせのオン・オフ）。新しい曲を足したら、どれかに番号（0から）を入れる
  var GENRES = [
    ["ローファイ", [0, 1, 10]],
    ["ジャズ・ピアノ", [2, 3, 6, 7, 8, 9]],
    ["ボサノバ", [4, 5]],
    ["環境音", [11, 12]],
    ["おうちクリスマス", [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]]
  ];
  var CREDITS = [
    ["カフェジャズ", "\"Airport Lounge\" by Kevin MacLeod (incompetech.com)", "CC BY 4.0", "http://creativecommons.org/licenses/by/4.0/"],
    ["まったりジャズ", "\"Backed Vibes Clean\" by Kevin MacLeod (incompetech.com)", "CC BY 4.0", "http://creativecommons.org/licenses/by/4.0/"],
    ["ベースジャズ", "\"Bass Vibes\" by Kevin MacLeod (incompetech.com)", "CC BY 4.0", "http://creativecommons.org/licenses/by/4.0/"],
    ["ほんわかピアノ", "\"Almost Bliss\" by Kevin MacLeod (incompetech.com)", "CC BY 4.0", "http://creativecommons.org/licenses/by/4.0/"],
    ["ローファイビート", "\"Perspective\" by Sappheiros", "CC BY 3.0", "https://creativecommons.org/licenses/by/3.0/"]
  ];
  // 曲の頭とおしりの無音（秒）。曲と曲のすき間をなくすため、頭は飛ばして、おしりの無音に入ったら次の曲へ。
  // 音源を作りなおしたら測りなおす（-50dB より小さい所。0.2秒未満は書かない）
  var SIL = { 0: [0, 0.32], 1: [0.2, 1.6], 6: [0, 4.74], 7: [0, 4.66], 8: [0, 3.03], 9: [1.1, 14.63], 10: [0.75, 0.73], 26: [0, 3.1] };   // 2番・27番のおしりには、無音のあとに別の音が0.3〜2.5秒入っているので飛ばす
  function head(i) { return SIL[i] ? SIL[i][0] : 0; }
  function tail(i) { return SIL[i] ? SIL[i][1] : 0; }
  var BASE = TRACKS.length;   // ここから先は「自分の曲」（この端末だけ。サイトには置かない）
  var url = function (i) { return i >= BASE ? (OWNURL[i] || "") : new URL("bgm/" + (i < 9 ? "0" : "") + (i + 1) + ".m4a", ROOT).href; };

  /* ---------- 自分の曲（スマホの中の曲・動画を選ぶ → この端末の IndexedDB だけに保存。オフラインでも流れる） ---------- */
  var OWN_KEY = "kq-bgm-own", OWNURL = {}, GBASE = GENRES.length;
  var OWN = (function () { try { var v = JSON.parse(localStorage.getItem(OWN_KEY) || "[]"); return Array.isArray(v) ? v.filter(function (o) { return o && o.id && o.name && !o.del; }) : []; } catch (_) { return []; } })();
  // 同じジャンルの中は名前の順（「01 …」「02 …」の番号どおり）。iPhone はファイルを選んだ順に渡さないため
  var byName = function (a, b) { return String(a).localeCompare(String(b), "ja", { numeric: true }); };
  (function () {
    var gs = []; OWN.forEach(function (o) { var g = o.genre || "自分の曲"; if (gs.indexOf(g) < 0) gs.push(g); });
    OWN = OWN.map(function (o, k) { return { o: o, k: k }; }).sort(function (a, b) {
      var ga = gs.indexOf(a.o.genre || "自分の曲"), gb = gs.indexOf(b.o.genre || "自分の曲");
      return ga - gb || byName(a.o.name, b.o.name) || a.k - b.k;
    }).map(function (x) { return x.o; });
  })();
  function isOwn(i) { return i >= BASE; }
  function ownGenres() {
    GENRES.length = GBASE;
    var og = {}, order = [];
    OWN.forEach(function (o, k) { if (o.del) return; var g = o.genre || "自分の曲"; if (!og[g]) { og[g] = []; order.push(g); } og[g].push(BASE + k); });
    order.forEach(function (g) { GENRES.push([g, og[g].sort(function (a, b) { return byName(TRACKS[a], TRACKS[b]) || a - b; }), 1]); });
  }
  OWN.forEach(function (o) { TRACKS.push(o.name); });
  ownGenres();
  function idb() {
    return new Promise(function (ok, ng) {
      if (!window.indexedDB) return ng();
      var r = indexedDB.open("kq-bgm-own", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("f"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ng(r.error); };
    });
  }
  function idbDo(mode, fn) {
    return idb().then(function (db) { return new Promise(function (ok, ng) { var tx = db.transaction("f", mode), st = tx.objectStore("f"), out = fn(st); tx.oncomplete = function () { ok(out && out.result); }; tx.onerror = function () { ng(tx.error); }; }); });
  }
  if (OWN.length) try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {}
  var ownReady = !OWN.length ? Promise.resolve() : Promise.all(OWN.map(function (o, k) {
    return idbDo("readonly", function (st) { return st.get(o.id); }).then(function (b) {
      // 新しい形 {b: ArrayBuffer, t: 種類}／前の形 Blob。中身が読めるかも確かめる（iPhone で zip から入れた曲が読めなくなっていた）
      var bl = b && b.b ? new Blob([b.b], { type: b.t || "audio/mp4" }) : b;
      if (!bl || !bl.size) { o.bad = 1; return; }
      return bl.slice(0, 16).arrayBuffer().then(function () { OWNURL[BASE + k] = URL.createObjectURL(bl); }, function () { o.bad = 1; });
    }).catch(function () { o.bad = 1; });
  })).then(function () {   // 読めない曲は一覧で分かるように
    var any = 0; OWN.forEach(function (o, k) { if (o.bad) { TRACKS[BASE + k] = o.name + "（読めない・入れなおしてね）"; any = 1; } });
    if (any) setTimeout(function () { try { rebuild(); } catch (_) {} }, 0);
  });

  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v && typeof v === "object") return v; } catch (_) {} return {}; }
  var S = Object.assign({ off: false, on: false, cur: 0, pos: 0, loop: false, shuffle: false, pick: TRACKS.map(function () { return 1; }), vol: 0.7, last: -1 }, load());
  if (!Array.isArray(S.pick)) S.pick = [];
  S.pick = TRACKS.map(function (_, i) { return i < S.pick.length ? (S.pick[i] ? 1 : 0) : 1; });   // 曲が増えたら、新しい曲は「入れる」で足す（前の選び方はそのまま）
  if (!(S.cur >= 0 && S.cur < TRACKS.length)) S.cur = 0;
  // くり返し（Spotify と同じ3段階）：all＝曲が終わったら次へ（ずっと続く）／one＝いまの曲をくり返す／off＝いまの曲が終わったら止まる
  if (S.rep !== "all" && S.rep !== "one" && S.rep !== "off") S.rep = S.loop ? "one" : "all";
  S.loop = S.rep === "one";
  if (!Array.isArray(S.done)) S.done = [];   // この1周でもう流した曲（Spotify と同じ：オフは1周で止まる・全部くり返しは1周したらまた次の1周）
  // いらない曲を「かくす」（曲を選ぶ → 編集）。かくした曲は一覧・おまかせ・次の曲・全部保存に出ない
  S.hide = TRACKS.map(function (_, i) { return Array.isArray(S.hide) && S.hide[i] ? 1 : 0; });
  OWN.forEach(function (o, k) { var x = S.own && S.own[o.id]; if (x) { S.pick[BASE + k] = x[0] ? 1 : 0; S.hide[BASE + k] = x[1] ? 1 : 0; } });
  if (S.curId) { var ck = OWN.map(function (o) { return o.id; }).indexOf(S.curId); S.cur = ck >= 0 ? BASE + ck : (S.cur >= BASE ? 0 : S.cur); }
  S.done = S.done.filter(function (i) { return i >= 0 && i < TRACKS.length; });
  function shown(i) { return !S.hide[i]; }

  /* ---------- プレイリスト（自分で作る・並べかえ。この端末だけに保存） ---------- */
  // 曲は "s:番号"（サイトの曲）／"o:id"（自分の曲）で覚える。自分の曲を消したらリストからも自然に消える
  var PL_KEY = "kq-bgm-pl";
  var PL = (function () { try { var v = JSON.parse(localStorage.getItem(PL_KEY) || "[]"); return Array.isArray(v) ? v.filter(function (q) { return q && q.id && Array.isArray(q.items); }) : []; } catch (_) { return []; } })();
  function plSave() { try { localStorage.setItem(PL_KEY, JSON.stringify(PL)); } catch (_) {} }
  function keyOf(i) { return isOwn(i) ? "o:" + ((OWN[i - BASE] || {}).id || "") : "s:" + i; }
  function idxOf(k) {
    if (k.charAt(0) === "s") { var n = +k.slice(2); return n >= 0 && n < BASE ? n : -1; }
    var id = k.slice(2); for (var j = 0; j < OWN.length; j++) if (OWN[j].id === id && !OWN[j].del) return BASE + j;
    return -1;
  }
  function plGet(id) { for (var j = 0; j < PL.length; j++) if (PL[j].id === id) return PL[j]; return null; }
  function plTracks(q) { return q ? q.items.map(idxOf).filter(function (i) { return i >= 0; }) : []; }
  function activeList() { var q = S.pl && plGet(S.pl), a = plTracks(q).filter(shown); return a.length ? a : null; }
  if (S.pl && !plGet(S.pl)) S.pl = null;
  if (!shown(S.cur)) S.cur = seqNext();   // かくした曲が「いまの曲」に残っていたら、次の曲にしておく
  var editing = false;
  function save() {
    S.own = {}; OWN.forEach(function (o, k) { S.own[o.id] = [S.pick[BASE + k] ? 1 : 0, S.hide[BASE + k] ? 1 : 0]; });
    S.curId = isOwn(S.cur) && OWN[S.cur - BASE] ? OWN[S.cur - BASE].id : "";
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {}
    try { if (S.on) sessionStorage.setItem("kq-bgm-live", String(Date.now())); else sessionStorage.removeItem("kq-bgm-live"); } catch (_) {}
  }
  // サイトを開きなおした時は、前に流していても止まった状態から（音が急に出る事故をふせぐ）。
  // 続きから自動で流すのは、流している最中にページを移った時だけ（同じタブ・30秒以内）。
  (function () {
    var live = 0; try { live = +sessionStorage.getItem("kq-bgm-live") || 0; } catch (_) {}
    if (S.on && !(live && Date.now() - live < 30000)) { S.on = false; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} }
  })();

  var au = new Audio();
  au.preload = "none";
  au.setAttribute("playsinline", "");
  au.volume = S.vol;
  var volWorks = (function () { try { var a = new Audio(); a.volume = 0.5; return Math.abs(a.volume - 0.5) < 0.01; } catch (_) { return false; } })();
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) volWorks = false;  // iPhone/iPad は本体の音量だけ

  function setSrc(i) {
    if (au.getAttribute("data-i") === String(i) || !url(i)) return;
    au.setAttribute("data-i", String(i));
    au.src = url(i);
  }
  function play(i, from) {
    if (i == null && !shown(S.cur)) i = seqNext();   // いまの曲をかくしていたら、次のかくしていない曲から
    if (i != null && i !== S.cur) { S.last = S.cur; S.cur = i; S.pos = 0; from = 0; }
    if (from === 0) from = head(S.cur);   // 頭の無音は飛ばす
    if (isOwn(S.cur) && !OWNURL[S.cur]) {   // 自分の曲：端末の中から読み出すのを待つ（読めなければ次の曲）
      var ci = S.cur, cf = from;
      ownReady.then(function () { if (S.cur !== ci) return; if (OWNURL[ci]) play(null, cf); else { var o = OWN[ci - BASE]; ownMsg("「" + (o ? o.name : "") + "」は読みこめませんでした。編集で消して、もう一度入れてね"); if (++skips <= 3) next(); else { skips = 0; S.on = false; save(); draw(); } } });
      S.on = true; save(); draw(); return;
    }
    if (S.done.indexOf(S.cur) < 0) S.done.push(S.cur);
    setSrc(S.cur);
    au.loop = false;   // 単曲ループは ended で自分で頭にもどす（iPhone で loop がまれに止まるため）
    if (from == null && !(au.currentTime > 0) && S.pos > 0) from = S.pos;   // 止めた所・前のページの続きから
    if (from != null) seek(from);
    try { var as = navigator.audioSession; if (as && as.type !== "auto" && as.type !== "playback") as.type = "auto"; } catch (_) {}   // 前の版で "ambient" にされた端末を元にもどす
    handlers();
    var first = !S.used; S.on = true; S.used = 1; save();
    if (first) setTimeout(function () { if (autoOK()) saveAll(false); }, 5000);   // はじめて流した時から保存を始める
    var p = au.play();
    if (p && p.catch) p.catch(playNG);
    meta(); draw();
  }
  // 飛ばしたい位置を覚えておき、流れ始めてからもう一度合わせる
  // （iPhone はページを移ってタップで流し始めた時、先に入れた位置を無視して頭から流すことがあるため）
  var wantT = null, wantFor = -1;
  function seek(t) {
    wantT = t > 0.5 ? t : null; wantFor = S.cur; wantN = 0;
    var go = function () { try { au.currentTime = t; } catch (_) {} };
    if (au.readyState >= 1) go(); else au.addEventListener("loadedmetadata", go, { once: true });
  }
  function pause() { au.pause(); S.on = false; S.pos = au.currentTime || S.pos; save(); draw(); }
  // おまかせ：入れた曲から、いまの曲以外をランダム。1曲しか入れていなければその曲
  function inList(i) { var a = activeList(); if (a) return a.indexOf(i) >= 0; return shown(i) && (S.pick[i] || !S.pick.some(function (v, j) { return v && shown(j); })); }
  function pickNext() {   // この1周でまだ流していない曲から。なければ -1（1周おわり）
    var c = []; S.pick.forEach(function (_, i) { if (inList(i) && i !== S.cur && S.done.indexOf(i) < 0) c.push(i); });
    return c.length ? c[Math.floor(Math.random() * c.length)] : -1;
  }
  // 次の曲。1周おわった時：全部くり返し（または手で「次」）→ 新しい1周、オフ → -1（止まる）
  function passNext(keepGoing) {
    var n = S.shuffle ? pickNext() : seqNext();
    if (n >= 0 && !(S.done.indexOf(n) >= 0)) return n;
    if (S.rep === "off" && !keepGoing) return -1;
    S.done = [S.cur];
    n = S.shuffle ? pickNext() : seqNext();
    return n >= 0 ? n : S.cur;   // 1曲しか入れていない時はその曲
  }
  // 次に流す曲を先に決めて、先に端末へ取っておく（曲の終わりで読みこみ待ちにならない。
  // iPhone は画面を消している時に読みこみが長いと、次の曲へ進めないことがあるため）
  var nx = -1, nxFor = -1;
  function seqNext() {   // 番号順で次の曲。「流す曲」に入れた曲だけを順番に（1曲も入れていなければ、かくしていない全部）
    var k, j, a = activeList();
    if (a) { k = a.indexOf(S.cur); return a[(k + 1) % a.length]; }   // プレイリスト：並べた順に
    for (k = 1; k <= TRACKS.length; k++) { j = (S.cur + k) % TRACKS.length; if (shown(j) && S.pick[j]) return j; }
    for (k = 1; k <= TRACKS.length; k++) { j = (S.cur + k) % TRACKS.length; if (shown(j)) return j; }
    return S.cur;
  }
  function upNext() {
    if (nxFor !== S.cur || nx < 0 || !shown(nx) || (S.shuffle && !inList(nx) && nx !== S.cur)) {
      nx = passNext(false); nxFor = S.cur;
    }
    return nx;
  }
  function prefetchNext() {
    if (S.loop || !navigator.serviceWorker || !navigator.serviceWorker.controller || !navigator.onLine) return;
    var n = upNext(); if (n < 0 || n === S.cur || isOwn(n)) return;
    try { fetch(url(n) + "?save=1").catch(function () {}); } catch (_) {}
  }
  function next() {   // 「次」ボタン・曲の終わり。手で押した時は、オフで1周おわっていても次の1周へ
    var n = upNext(); nxFor = -1;
    if (n < 0) n = passNext(true);
    if (n === S.cur) { S.pos = 0; play(null, 0); } else play(n);
  }
  function prev() {
    if ((au.currentTime || 0) > 3 || S.last < 0) { play(null, 0); return; }
    if (!shown(S.last)) { play(null, 0); return; }   // 前の曲をかくしていたら、いまの曲の頭へ
    play(S.last);
  }
  var endAt = 0;
  function onEnded() {
    if (Date.now() - endAt < 1500) return; endAt = Date.now();   // ended と「終わりで固まった」の両方から呼ばれても1回だけ
    if (S.rep !== "one") {
      if (upNext() < 0) { S.on = false; S.pos = 0; S.done = []; try { au.currentTime = 0; } catch (_) {} nxFor = -1; save(); return draw(); }   // オフ：1周おわったら止まる
      return next();
    }
    S.pos = head(S.cur); try { au.currentTime = S.pos; } catch (_) {}
    var p = au.play(); if (p && p.catch) p.catch(function () { play(null, 0); });
  }
  au.addEventListener("ended", onEnded);
  // 曲の最後はフェード・無音なので、音が終わる0.35秒前に次の曲へ切りかえる（ended を待つと、無音と読みこみの分すき間があく）
  au.addEventListener("timeupdate", function () {
    var d = au.duration;
    if (!S.on || au.paused || !d || !isFinite(d) || d < 10) return;
    if (d - tail(S.cur) - au.currentTime <= 0.35) onEnded();
  });
  // 読みこみの失敗・止まったままを直す（通信が切れた・保存した曲がこわれた時など）
  var fails = 0, skips = 0, lastT = -1, still = 0;
  function reload() {
    var at = au.currentTime || S.pos || 0;
    au.removeAttribute("data-i"); setSrc(S.cur); seek(at);
    var p = au.play(); if (p && p.catch) p.catch(playNG);
  }
  // 再生できなかった理由で分ける：自動再生を止められた時だけ「画面をさわると続き」。曲の中身が読めない時は error の方で読みなおし→次の曲
  function playNG(e) { var n = e && e.name; if (n === "NotSupportedError" || n === "AbortError") return; waitTap(); }
  au.addEventListener("error", function () {
    if (!S.on) return;
    if (++fails <= 2) setTimeout(function () { if (S.on) reload(); }, 1500);
    else if (++skips <= 3) { fails = 0; next(); }
    else { fails = 0; skips = 0; S.on = false; save(); draw(); }   // 3曲続けて読めない（電波なし・未保存など）→ 止めておく
  });
  au.addEventListener("playing", function () { fails = 0; skips = 0; fixSeek(); });
  function fixSeek() {
    if (wantT == null) return;
    if (wantFor !== S.cur) { wantT = null; return; }
    var t = wantT, c = au.currentTime || 0;
    if (c >= t - 1.5) { if (!au.paused) wantT = null; return; }   // 合っている
    if (++wantN > 6) { wantT = null; return; }
    try { au.currentTime = t; } catch (_) {}
  }
  var wantN = 0;
  au.addEventListener("timeupdate", function () { if (wantT != null && !au.paused) fixSeek(); });
  au.addEventListener("loadedmetadata", fixSeek);
  au.addEventListener("canplay", fixSeek);
  au.addEventListener("play", function () { setState("playing"); draw(); });
  au.addEventListener("playing", function () { setTimeout(prefetchNext, 3000); });
  document.addEventListener("visibilitychange", function () {   // 画面を消している間に止められていた時も
    if (document.visibilityState === "visible" && S.on && au.paused && !au.ended && !S.off) waitTap();
  });
  // 電話・Siri・ほかのアプリの音などで iPhone が勝手に止めた時：次に画面をさわったら続きから
  au.addEventListener("pause", function () {
    setState("paused"); draw();
    if (S.on && !au.ended && document.visibilityState === "visible") setTimeout(function () { if (S.on && au.paused && !au.ended) waitTap(); }, 300);
  });

  // 自動再生が止められた時：次に画面をさわった時に続きから
  var waiting = false;
  var toast = null;
  function tapNote(on) {   // パネルを閉じていても分かるように、上に小さく出す
    if (!on) { if (toast) { toast.remove(); toast = null; } return; }
    if (toast || !document.body) return;
    toast = document.createElement("div"); toast.setAttribute("role", "status"); toast.textContent = "♪ 画面をさわると音楽の続きが流れます";
    toast.style.cssText = "position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:99998;pointer-events:none;max-width:calc(100% - 32px);box-sizing:border-box;padding:4px 10px;border-radius:14px;background:rgba(15,27,45,.86);color:#e8f1fb;border:1px solid rgba(232,241,251,.16);font:600 12px/1.5 system-ui,-apple-system,sans-serif";
    document.body.appendChild(toast);
  }
  function waitTap() {
    if (waiting) return; waiting = true; draw(); tapNote(true);
    var go = function () {
      removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true);
      waiting = false; tapNote(false);
      if (S.on) { if (wantT != null && wantFor === S.cur && au.readyState >= 1) { try { au.currentTime = wantT; } catch (_) {} } var p = au.play(); if (p && p.catch) p.catch(function () {}); }
      draw();
    };
    addEventListener("pointerdown", go, true); addEventListener("keydown", go, true);
  }

  // 位置を覚えておく（ページを移った時の続き用）
  setInterval(function () {
    if (!au.paused) {
      if (wantT == null || (au.currentTime || 0) >= wantT - 1.5) { S.pos = au.currentTime || 0; save(); }
      // 再生中のはずなのに動かない：曲の終わりで固まった（iPhone で ended が来ないことがある）→ 次の曲へ／それ以外で8秒 → 読みこみなおす
      if (S.on && S.pos === lastT) {
        still++;
        var d = au.duration;
        if (still >= 2 && d && isFinite(d) && S.pos >= d - tail(S.cur) - 2) { still = 0; onEnded(); }
        else if (still >= 4) { still = 0; reload(); }
      } else still = 0;
      lastT = S.pos;
    }
  }, 2000);
  addEventListener("pagehide", function () { if (S.on) { var c = au.currentTime || 0; if (wantT == null || c >= wantT - 1.5) S.pos = c || S.pos; save(); } });

  /* ---------- ロック画面・コントロールセンター ---------- */
  var ms = navigator.mediaSession;
  function setState(s) { try { if (ms) ms.playbackState = s; } catch (_) {} }
  function iconKey() {  /* その他で選んだホーム画面アイコンと同じ絵を出す */
    var k = "c"; try { k = localStorage.getItem("kq-icon") || "c"; } catch (_) {}
    return /^[a-z]$/.test(k) ? k : "c";
  }
  function meta() {
    if (!ms || !window.MediaMetadata) return;
    try {
      ms.metadata = new MediaMetadata({ title: TRACKS[S.cur], artist: "国試ドリル 勉強BGM", album: "国試ドリル",
        artwork: [{ src: new URL("icons/" + iconKey() + "/icon-512.png", ROOT).href, sizes: "512x512", type: "image/png" }] });
    } catch (_) {}
  }
  // ロック画面のボタンは、BGM を一度流した時に登録する（流していない時はほかのアプリの再生をじゃましない）
  var hOn = false;
  function handlers() {
    if (hOn || !ms) return; hOn = true;
    var h = { play: function () { if (!S.off) play(null); }, pause: pause, stop: pause, nexttrack: next, previoustrack: prev };
    Object.keys(h).forEach(function (k) { try { ms.setActionHandler(k, h[k]); } catch (_) {} });
  }

  /* ---------- パネル（タイマーのパネルの下に足す） ---------- */
  var CSS = "" +
  ".kqb{border-top:1px solid var(--kqt-line);margin-top:16px;padding-top:10px}" +
  ".kqb-h{display:flex;align-items:center;justify-content:space-between;gap:8px}" +
  ".kqb-h b{font-size:16px}.kqb-h{padding:0}.kqb-body[hidden]{display:none}" +
  ".kqb-now{display:flex;align-items:center;gap:8px;margin:10px 0 8px}" +
  ".kqb-now .nm{flex:1;min-width:0;text-align:center;font-size:13px;font-weight:600;color:var(--kqt-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".kqb-now.on .nm{color:var(--kqt-ink)}" +
  ".kqb-now .nm small{display:block;font-size:12px;font-weight:400;color:var(--kqt-sub);margin-top:4px}" +
  ".kqb-pick{margin-top:8px}" +
  ".kqb-pick>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;padding:8px 0}" +
  ".kqb-pick>summary::-webkit-details-marker{display:none}" +
  ".kqb-pick>summary .cnt{flex:1;font-size:12px;font-weight:400;color:var(--kqt-sub)}" +
  ".kqb-pick>summary::after{content:'';width:8px;height:8px;border-right:2px solid var(--kqt-sub);border-bottom:2px solid var(--kqt-sub);transform:rotate(45deg);margin-right:4px}" +
  ".kqb-pick[open]>summary::after{transform:rotate(-135deg)}" +
  ".kqb-ic{width:44px;height:44px;flex:none;border-radius:14px;border:1px solid var(--kqt-line);background:none;color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}" +
  ".kqb-ic.main{background:var(--kqt-acc);border-color:var(--kqt-acc);color:var(--kqt-acc-ink)}" +
  ".kqb-ctl{display:flex;align-items:center;justify-content:space-between;margin:0 0 8px}" +
  ".kqb-ctl .kqb-ic.main{width:56px;height:56px}.kqb-ctl .kqb-ic.main svg{width:24px;height:24px}" +
  ".kqb-c{position:relative;width:44px;height:44px;flex:none;border:0;background:none;color:var(--kqt-ink);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;border-radius:14px}" +
  ".kqb-c svg{width:24px;height:24px}" +
  ".kqb-c.shuf,.kqb-c.loop{color:var(--kqt-sub)}" +
  ".kqb-c[aria-pressed=true]{color:var(--kqt-acc)}" +
  ".kqb-c[aria-pressed=true]::after{content:'';position:absolute;bottom:2px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:999px;background:var(--kqt-acc)}" +
  ".kqb-ic svg{width:20px;height:20px}" +
  ".kqb-sw{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;font-size:14px;font-weight:600}" +
  ".kqb-sw small{display:block;font-size:12px;font-weight:400;color:var(--kqt-sub);margin-top:4px}" +
  ".kqb-tg{position:relative;width:48px;height:28px;flex:none;border-radius:999px;border:1px solid var(--kqt-line);background:var(--kqt-line);cursor:pointer;padding:0;transition:background-color .2s}" +
  ".kqb-tg::after{content:'';position:absolute;top:2px;left:2px;width:22px;height:22px;border-radius:999px;background:#fff;transition:transform .2s}" +
  ".kqb-tg[aria-checked=true]{background:var(--kqt-acc);border-color:var(--kqt-acc)}" +
  ".kqb-tg[aria-checked=true]::after{transform:translateX(20px)}" +
  ".kqb-vol{display:flex;align-items:center;gap:10px;padding:8px 0;font-size:14px;font-weight:600}" +
  ".kqb-vol input{flex:1;accent-color:var(--kqt-acc)}" +
  ".kqb-vol small{font-weight:400;color:var(--kqt-sub);font-size:12px}" +
  ".kqb-list{list-style:none;margin:4px 0 0;padding:0;border:1px solid var(--kqt-line);border-radius:14px}" +
  ".kqb-list li{display:flex;align-items:center;gap:8px;padding:4px 10px;border-top:1px solid var(--kqt-line)}" +
  ".kqb-list li:first-child{border-top:0}" +
  ".kqb-list .pl{flex:1;min-width:0;text-align:left;border:0;background:none;color:inherit;font:inherit;font-size:14px;padding:8px 0;cursor:pointer;display:flex;align-items:center;gap:8px}" +
  ".kqb-list .pl i{width:16px;flex:none;font-style:normal;color:var(--kqt-acc);font-size:12px}" +
  ".kqb-list li.cur .pl{font-weight:700;color:var(--kqt-acc)}" +
  ".kqb-list .kqb-tg{width:40px;height:24px}.kqb-list .kqb-tg::after{width:18px;height:18px}.kqb-list .kqb-tg[aria-checked=true]::after{transform:translateX(16px)}" +
  ".kqb-lh{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--kqt-sub);margin:10px 4px 4px}" +
  ".kqb-lh .r{display:flex;align-items:center;gap:8px}" +
  ".kqb-ed,.kqb-hd{border:1px solid var(--kqt-line);background:none;color:inherit;font:inherit;font-size:12px;font-weight:600;border-radius:14px;padding:4px 10px;cursor:pointer;flex:none}" +
  ".kqb-ed.on{background:var(--kqt-acc);border-color:var(--kqt-acc);color:var(--kqt-acc-ink)}" +
  ".kqb-edn{font-size:12px;color:var(--kqt-sub);margin:0 4px 8px}" +
  ".kqb-list li.hid .pl{opacity:.45;text-decoration:line-through}" +
  ".kqb-list li[hidden]{display:none}" +
  ".kqb-g{margin-top:8px}.kqb-g[hidden]{display:none}" +
  ".kqb-g>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 11px 8px 4px;font-size:14px;font-weight:600}" +
  ".kqb-g>summary::-webkit-details-marker{display:none}" +
  ".kqb-g>summary::before{content:'';width:6px;height:6px;flex:none;border-right:2px solid var(--kqt-sub);border-bottom:2px solid var(--kqt-sub);transform:rotate(-45deg);margin:0 4px}" +
  ".kqb-g[open]>summary::before{transform:rotate(45deg)}" +
  ".kqb-g .gn{flex:none}.kqb-g .gc{flex:1;font-size:12px;font-weight:400;color:var(--kqt-sub)}" +
  ".kqb-g .gt{width:40px;height:24px}.kqb-g .gt::after{width:18px;height:18px}.kqb-g .gt[aria-checked=true]::after{transform:translateX(16px)}" +
  ".kqb-g .gt.part{background:var(--kqt-line);border-color:var(--kqt-acc)}" +
  ".kqb-tap{font-size:12px;color:var(--kqt-acc);margin:0 0 4px}" +
  ".kqb-cr{font-size:10px;line-height:1.6;color:var(--kqt-sub);margin:10px 0 0;overflow-wrap:anywhere}" +
  ".kqb-cr a{color:inherit}" +
  ".kqb-cr>summary{cursor:pointer;list-style:none;text-decoration:underline}.kqb-cr>summary::-webkit-details-marker{display:none}" +
  ".kqb-dl{width:auto;padding:0 10px;font:inherit;font-size:13px;font-weight:600}.kqb-dl:disabled{opacity:.5;cursor:default}" +
  ".kqb-own{margin:10px 0 0;padding:10px 0 0;border-top:1px solid var(--kqt-line);font-size:13px}" +
  ".kqb-own>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700;color:var(--kqt-sub);padding:4px 0}" +
  ".kqb-own>summary::-webkit-details-marker{display:none}" +
  ".kqb-own>summary::after{content:'';width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-right:4px}" +
  ".kqb-own[open]>summary::after{transform:rotate(-135deg)}.kqb-own p{margin:4px 0 8px;font-size:12px;line-height:1.6;color:var(--kqt-sub)}" +
  ".kqb-own .r{display:flex;gap:8px;align-items:center}.kqb-own .og{flex:1;min-width:0;height:36px;border:1px solid var(--kqt-line);border-radius:10px;padding:0 10px;background:none;color:inherit;font:inherit;font-size:16px}" +
  ".kqb-own label.kqb-ofb{width:auto;padding:0 10px;font-size:13px;font-weight:600;display:inline-flex;align-items:center;height:36px;cursor:pointer;flex:none}.kqb-own .os{display:block;margin-top:4px;font-size:12px;color:var(--kqt-sub)}" +
  ".kqb-seg{display:flex;border:1px solid var(--kqt-line);border-radius:14px;padding:2px;margin:8px 0}" +
  ".kqb-seg button{flex:1;border:0;background:none;color:var(--kqt-sub);font:inherit;font-size:13px;font-weight:600;padding:8px 0;border-radius:12px;cursor:pointer}" +
  ".kqb-seg button[aria-selected=true]{background:var(--kqt-acc);color:var(--kqt-acc-ink)}" +
  ".kqb-plist,.kqb-plt{list-style:none;margin:0;padding:0;border:1px solid var(--kqt-line);border-radius:14px;overflow:hidden}" +
  ".kqb-plist li,.kqb-plt li{display:flex;align-items:center;gap:8px;padding:0 10px;border-top:1px solid var(--kqt-line);background:var(--kqt-bg)}" +
  ".kqb-plist li:first-child,.kqb-plt li:first-child{border-top:0}" +
  ".kqb-pls .n{flex:1;min-width:0;text-align:left;border:0;background:none;color:inherit;font:inherit;font-size:14px;padding:10px 0;display:flex;align-items:center;gap:8px;cursor:pointer}" +
  ".kqb-pls .n span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
  ".kqb-plist .n span{font-weight:600}.kqb-pls small{flex:none;font-size:12px;color:var(--kqt-sub)}" +
  ".kqb-pls li.cur .n{color:var(--kqt-acc);font-weight:700}.kqb-pls li.hid .n{opacity:.45}" +
  ".kqb-pls .go{flex:none;color:var(--kqt-sub)}" +
  ".kqb-pls .new{color:var(--kqt-acc);font-weight:600}" +
  ".kqb-pls .hd{flex:none;width:36px;height:40px;display:flex;align-items:center;justify-content:center;color:var(--kqt-sub);font-size:18px;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}" +
  ".kqb-plt li.drag{position:relative;z-index:1;box-shadow:inset 0 0 0 1px var(--kqt-acc);border-radius:14px}" +
  ".kqb-pls .ck{flex:none;width:24px;text-align:center;color:var(--kqt-acc);font-weight:700}" +
  ".kqb-ph{display:flex;align-items:center;gap:8px;margin:8px 0}.kqb-ph .t{flex:1;min-width:0;font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
  ".kqb-ph .bk{border:0;background:none;color:var(--kqt-acc);font:inherit;font-size:13px;font-weight:600;padding:8px 4px 8px 0;cursor:pointer;flex:none}" +
  ".kqb-pb{border:1px solid var(--kqt-line);background:none;color:inherit;font:inherit;font-size:12px;font-weight:600;border-radius:14px;padding:4px 10px;cursor:pointer;flex:none}" +
  ".kqb-pb.acc{background:var(--kqt-acc);border-color:var(--kqt-acc);color:var(--kqt-acc-ink);font-size:13px;padding:8px 16px}.kqb-pb:disabled{opacity:.5;cursor:default}" +
  ".kqb-pa{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}" +
  ".kqb-pin{flex:1;min-width:0;height:36px;border:1px solid var(--kqt-line);border-radius:10px;padding:0 10px;background:none;color:inherit;font:inherit;font-size:16px}" +
  ".kqb-pgn{font-size:12px;font-weight:700;color:var(--kqt-sub);margin:10px 4px 4px}" +
  ".kqb-pn{font-size:12px;color:var(--kqt-sub);margin:8px 4px;line-height:1.6}" +
  "@media (prefers-reduced-motion:reduce){.kqb-tg,.kqb-tg::after{transition:none}}";
  var IC_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';
  var IC_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/></svg>';
  var IC_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 6.2v11.6a1 1 0 0 0 1.55.83L14 13.2V17a1 1 0 0 0 2 0V7a1 1 0 0 0-2 0v3.8L6.55 5.37A1 1 0 0 0 5 6.2z" transform="translate(2 0)"/></svg>';

  var IC_PREV = IC_NEXT.replace('transform="translate(2 0)"', 'transform="translate(22 0) scale(-1 1)"');
  var IC_SHUF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8c1.1 1.6 2.3 2.6 4.3 2.6H20"/><path d="M3 17h3.5c1.4 0 2.4-.5 3.2-1.3M14.3 8.3c.8-.8 1.8-1.3 3.2-1.3H20"/><path d="M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/></svg>';
  var IC_LOOP1 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3.5 19.5 6 17 8.5"/><path d="M4.5 11.5V10a4 4 0 0 1 4-4h11"/><path d="M7 20.5 4.5 18 7 15.5"/><path d="M19.5 12.5V14a4 4 0 0 1-4 4h-11"/><path d="M11 10.2l1.4-.9v5.4" stroke-width="1.8"/></svg>';
  var IC_LOOP = IC_LOOP1.replace(/<path d="M11 10\.2[^>]*\/>/, "");
  var sec = null, el = {};
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tg(on, lab) { return '<button type="button" class="kqb-tg" role="switch" aria-checked="' + !!on + '" aria-label="' + lab + '"></button>'; }
  function build(box) {
    if (sec || !box) return;
    if (!document.getElementById("kqb-css")) { var st = document.createElement("style"); st.id = "kqb-css"; st.textContent = CSS; document.head.appendChild(st); }
    sec = document.createElement("div"); sec.className = "kqb";
    sec.innerHTML =
      '<div class="kqb-sw kqb-h"><span><b>BGM</b></span>' + tg(!S.off, "BGMを使う").replace("kqb-tg", "kqb-tg use") + "</div>" +
      '<div class="kqb-body">' +
      '<div class="kqb-now"><div class="nm"><span></span><small></small></div></div>' +
      '<div class="kqb-ctl">' +
        '<button type="button" class="kqb-c shuf" aria-label="おまかせ再生（ランダム）" aria-pressed="false">' + IC_SHUF + "</button>" +
        '<button type="button" class="kqb-c" data-a="prev" aria-label="前の曲・曲の頭へ">' + IC_PREV + "</button>" +
        '<button type="button" class="kqb-ic main" data-a="pp"></button>' +
        '<button type="button" class="kqb-c" data-a="next" aria-label="次の曲">' + IC_NEXT + "</button>" +
        '<button type="button" class="kqb-c loop" aria-pressed="false"></button>' +
      "</div>" +
      '<p class="kqb-tap" hidden>画面のどこかをさわると、続きから流れます</p>' +
      (volWorks ? '<label class="kqb-vol">音量<input type="range" min="0" max="100" step="1"></label>' : '<div class="kqb-vol">音量<small>iPhone・iPad では本体の音量ボタンで調整します</small></div>') +
      '<details class="kqb-pick"><summary>曲を選ぶ<span class="cnt"></span></summary>' +
      '<div class="kqb-seg" role="tablist"><button type="button" role="tab" data-a="vg">ジャンル</button><button type="button" role="tab" data-a="vp">プレイリスト</button></div>' +
      '<div class="kqb-pls" hidden></div><div class="kqb-gv">' +
      '<div class="kqb-lh"><span>曲（タップで再生）</span><span class="r"><span class="lab">流す曲に入れる</span><button type="button" class="kqb-ed" data-a="edit">編集</button></span></div>' +
      '<p class="kqb-edn" hidden>いらない曲は「かくす」で一覧から消せます（おまかせ・次の曲にも出なくなります）</p>' +
      GENRES.map(function (g, k) {
        return '<details class="kqb-g" data-g="' + k + '"><summary><span class="gn">' + g[0] + '</span><span class="gc"></span>' +
          tg(1, g[0] + "をまとめて流す曲に入れる").replace("kqb-tg", "kqb-tg gt") + (g[2] ? '<button type="button" class="kqb-hd gdel" data-a="gdel" hidden>まとめて消す</button>' : "") + '</summary><ul class="kqb-list">' + g[1].map(function (i) {
          var t = TRACKS[i];
          return '<li data-i="' + i + '"><button type="button" class="pl"><i></i>' + (isOwn(i) ? "" : (i + 1) + ". ") + esc(t) + "</button>" + tg(S.pick[i], esc(t) + "を流す曲に入れる") + '<button type="button" class="kqb-hd" data-a="' + (isOwn(i) ? "del" : "hide") + '"></button></li>';
        }).join("") + "</ul></details>";
      }).join("") + "</div>" +
      '<details class="kqb-own"><summary>自分の曲を入れる</summary><p>スマホの中の曲や動画（zipのままでもOK）を選ぶと、この端末の中だけに保存して流せます（サイトには上がりません・オフラインでもOK）。Safariとホーム画面のアプリは別々に入れます。</p>' +
      '<div class="r"><input class="og" type="text" maxlength="16" placeholder="ジャンル名（例：ポケモン）" aria-label="入れる曲のジャンル名"><label class="kqb-ic kqb-ofb">ファイルを選ぶ<input class="of" type="file" accept="audio/*,video/*,.m4a,.mp3,.mp4,.mov,.wav,.aac,.zip,application/zip" multiple hidden></label></div><small class="os"></small></details>' +
      "</details>" +
      '<div class="kqb-sw kqb-off"><span>オフライン用に保存<small class="st"></small></span><button type="button" class="kqb-ic kqb-dl" data-a="dl">全部保存</button></div>' +
      '<details class="kqb-cr"><summary>曲のクレジット</summary>' + CREDITS.map(function (c) { return c[0] + "＝" + c[1] + ' / Licensed under <a href="' + c[3] + '" target="_blank" rel="noopener">' + c[2] + "</a>"; }).join("<br>") + "<br>（このサイト用に音質を変換しています）</details></div>";
    box.insertBefore(sec, box.querySelector(".kqt-more"));   // 詳細設定より上に
    var ofi = sec.querySelector(".of");
    sec.querySelector(".og").value = lastGenre;
    ofi.addEventListener("change", function () {
      var fs = Array.prototype.slice.call(ofi.files || []), g = sec.querySelector(".og").value.trim(); ofi.value = "";
      if (!fs.some(isZip)) return addOwn(fs, g);
      ownMsg("zipを開いています…");
      Promise.all(fs.map(function (f) { return isZip(f) ? unzip(f).catch(function () { return []; }) : [f]; }))
        .then(function (ls) { var all = [].concat.apply([], ls); if (!all.length) return ownMsg("zipの中に曲が見つかりませんでした"); addOwn(all, g); });
    });
    el.nm = sec.querySelector(".nm span"); el.sub = sec.querySelector(".nm small"); el.pp = sec.querySelector('[data-a="pp"]');
    el.tap = sec.querySelector(".kqb-tap"); el.vol = sec.querySelector(".kqb-vol input");
    if (el.vol) {
      el.vol.value = Math.round(S.vol * 100);
      el.vol.addEventListener("input", function () { S.vol = el.vol.value / 100; au.volume = S.vol; save(); });
    }
    sec.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.getAttribute("data-a") === "vg" || b.getAttribute("data-a") === "vp") { S.view = b.getAttribute("data-a") === "vp" ? "p" : "g"; save(); return draw(); }
      if (b.closest(".kqb-pls")) return plClick(b, e);
      if (b.getAttribute("data-a") === "pp") { if (S.on && !au.paused) pause(); else play(null); return; }
      if (b.getAttribute("data-a") === "next") return next();
      if (b.getAttribute("data-a") === "prev") return prev();
      if (b.getAttribute("data-a") === "dl") return saveAll(true);
      if (b.getAttribute("data-a") === "edit") { editing = !editing; return draw(); }
      if (b.getAttribute("data-a") === "gdel") {   // 自分の曲のジャンルをまとめて消す（2回押しで）
        e.preventDefault();
        if (!b.getAttribute("data-sure")) { b.setAttribute("data-sure", "1"); b.textContent = "もう1回押すと消す"; return; }
        delOwn(GENRES[+b.closest(".kqb-g").getAttribute("data-g")][1].slice()); return;
      }
      if (b.getAttribute("data-a") === "del") { delOwn(+b.closest("li").getAttribute("data-i")); return; }
      if (b.getAttribute("data-a") === "hide") {
        var hi = +b.closest("li").getAttribute("data-i");
        if (!S.hide[hi] && S.hide.filter(function (v) { return !v; }).length <= 1) return;   // 最後の1曲はかくせない
        S.hide[hi] = S.hide[hi] ? 0 : 1; nxFor = -1; save(); offDraw(); return draw();
      }
      if (b.classList.contains("use")) { S.off = !S.off; if (S.off && S.on) pause(); save(); return draw(); }
      if (b.classList.contains("loop")) { S.rep = S.rep === "off" ? "all" : S.rep === "all" ? "one" : "off"; S.loop = S.rep === "one"; nxFor = -1; save(); prefetchNext(); return draw(); }
      if (b.classList.contains("shuf")) { S.shuffle = !S.shuffle; S.done = [S.cur]; nxFor = -1; save(); prefetchNext(); return draw(); }
      if (b.classList.contains("gt")) {   // ジャンルまとめて：全部入っていれば全部外す、そうでなければ全部入れる
        e.preventDefault();
        var gi = GENRES[+b.closest(".kqb-g").getAttribute("data-g")][1].filter(shown);
        var all = gi.length && gi.every(function (i) { return S.pick[i]; });
        gi.forEach(function (i) { S.pick[i] = all ? 0 : 1; }); nxFor = -1; save(); return draw();
      }
      var li = b.closest("li"); if (!li) return;
      var i = +li.getAttribute("data-i");
      if (b.classList.contains("kqb-tg")) { S.pick[i] = S.pick[i] ? 0 : 1; nxFor = -1; save(); return draw(); }
      if (i === S.cur && S.on && !au.paused) pause(); else if (i === S.cur) play(null); else { S.pl = null; S.done = []; nxFor = -1; play(i); }   // 曲をえらんだら、そこから新しい1周
    });
    sec.addEventListener("pointerdown", plDrag);
    plView = null; draw(); offDraw();
  }

  /* プレイリストの画面：一覧 → 中身（並べかえ）／曲を足す／編集 */
  var plView = null, plMode = "", plNew = false, plDragging = false;
  function genreOf(i) { for (var k = 0; k < GENRES.length; k++) if (GENRES[k][1].indexOf(i) >= 0) return GENRES[k][0]; return ""; }
  function tname(i) { return (isOwn(i) ? "" : (i + 1) + ". ") + TRACKS[i]; }
  function drawPL() {
    var box = sec && sec.querySelector(".kqb-pls"); if (!box) return;
    var playing = S.on && !au.paused, q = plView && plGet(plView), h = "";
    if (!q) {
      plView = null;
      h = '<ul class="kqb-plist">' + PL.map(function (x) {
        var on = S.pl === x.id;
        return '<li class="' + (on ? "cur" : "") + '"><button type="button" class="n" data-a="popen" data-id="' + x.id + '"><span>' + (on && playing ? "♪ " : "") + esc(x.name) + '</span></button><small>' + plTracks(x).length + '曲</small><span class="go">›</span></li>';
      }).join("") +
      (plNew ? '<li><input class="kqb-pin" maxlength="20" placeholder="名前（例：勉強用）" aria-label="新しいプレイリストの名前"><button type="button" class="kqb-pb acc" data-a="pmk">作る</button></li>'
             : '<li><button type="button" class="n new" data-a="pnew"><span>＋ 新しいプレイリスト</span></button></li>') + "</ul>" +
      '<p class="kqb-pn">' + (PL.length ? "タップで中を開く。流しているリストには ♪ が付きます。" : "好きな曲を集めて、好きな順番で流せます（この端末だけに保存）。") + "</p>";
    } else if (plMode === "add") {
      var have = q.items;
      h = '<div class="kqb-ph"><button type="button" class="bk" data-a="pdone">‹ 完了</button><span class="t">「' + esc(q.name) + '」に足す</span></div><p class="kqb-pn">タップで入れる／外す（入れた順に後ろへ並びます）</p>' +
        GENRES.map(function (g) {
          var vi = g[1].filter(shown); if (!vi.length) return "";
          return '<p class="kqb-pgn">' + esc(g[0]) + '</p><ul class="kqb-plt">' + vi.map(function (i) {
            var k = keyOf(i), inn = have.indexOf(k) >= 0;
            return '<li><button type="button" class="n" data-a="ptog" data-k="' + esc(k) + '"><span>' + esc(tname(i)) + '</span></button><span class="ck">' + (inn ? "✓" : "＋") + "</span></li>";
          }).join("") + "</ul>";
        }).join("");
    } else {
      var tr = plTracks(q), ed = plMode === "edit", on = S.pl === q.id && playing;
      h = '<div class="kqb-ph"><button type="button" class="bk" data-a="pback">‹ もどる</button><span class="t">' + esc(q.name) + '</span><button type="button" class="kqb-pb acc" data-a="pgo"' + (tr.filter(shown).length ? "" : " disabled") + ">" + (on ? "❚❚ 止める" : "▶ 流す") + "</button></div>" +
        (ed ? '<div class="kqb-pa"><input class="kqb-pin pr" maxlength="20" value="' + esc(q.name) + '" aria-label="プレイリストの名前"><button type="button" class="kqb-pb" data-a="pren">名前を変える</button></div>' : "") +
        (tr.length ? '<ul class="kqb-plt">' + tr.map(function (i, n) {
          var cur = S.pl === q.id && i === S.cur;
          return '<li data-k="' + esc(keyOf(i)) + '" class="' + (cur ? "cur" : "") + (shown(i) ? "" : " hid") + '"><button type="button" class="n" data-a="pplay" data-i="' + i + '"><span>' + (cur && playing ? "♪ " : "") + (n + 1) + ". " + esc(TRACKS[i]) + "</span></button><small>" + esc(isOwn(i) ? genreOf(i) : "サイト") + "</small>" +
            (ed ? '<button type="button" class="kqb-pb" data-a="prm">外す</button>' : '<span class="hd" aria-label="長押しして動かすと順番を変えられます">≡</span>') + "</li>";
        }).join("") + "</ul>" : '<p class="kqb-pn">まだ曲がありません。「＋ 曲を足す」から入れてね。</p>') +
        (tr.length > 1 && !ed ? '<p class="kqb-pn">≡ を長押しして上下に動かすと、順番を変えられます。</p>' : "") +
        '<div class="kqb-pa"><button type="button" class="kqb-pb" data-a="padd">＋ 曲を足す</button><button type="button" class="kqb-pb" data-a="pedit">' + (ed ? "完了" : "編集（名前・外す・消す）") + "</button>" +
        (ed ? '<button type="button" class="kqb-pb" data-a="pdel">このプレイリストを消す</button>' : "") + "</div>";
    }
    box.innerHTML = h;
    var inp = plNew && box.querySelector(".kqb-pin"); if (inp) inp.addEventListener("keydown", function (e) { if (e.key === "Enter") plClick(box.querySelector('[data-a="pmk"]'), e); });
  }
  function plClick(b, e) {
    var a = b.getAttribute("data-a"), q = plView && plGet(plView);
    if (a === "pnew") { plNew = true; drawPL(); var i = sec.querySelector(".kqb-pls .kqb-pin"); if (i) i.focus(); return; }
    if (a === "pmk") {
      var nm = (sec.querySelector(".kqb-pls .kqb-pin").value || "").trim().slice(0, 20) || "プレイリスト" + (PL.length + 1);
      var x = { id: "p" + Date.now().toString(36), name: nm, items: [] }; PL.push(x); plSave();
      plNew = false; plView = x.id; plMode = "add"; return drawPL();
    }
    if (a === "popen") { plView = b.getAttribute("data-id"); plMode = ""; return drawPL(); }
    if (a === "pback") { plView = null; plMode = ""; return drawPL(); }
    if (!q) return drawPL();
    if (a === "padd") { plMode = "add"; return drawPL(); }
    if (a === "pdone") { plMode = ""; return drawPL(); }
    if (a === "pedit") { plMode = plMode === "edit" ? "" : "edit"; return drawPL(); }
    if (a === "ptog") {
      var k = b.getAttribute("data-k"), at = q.items.indexOf(k);
      if (at >= 0) q.items.splice(at, 1); else q.items.push(k);
      plSave(); nxFor = -1;
      var ck = b.parentNode.querySelector(".ck"); if (ck) ck.textContent = at >= 0 ? "＋" : "✓";   // 画面を作りなおさない（スクロール位置そのまま）
      return;
    }
    if (a === "prm") { var lk = b.closest("li").getAttribute("data-k"); q.items = q.items.filter(function (x) { return x !== lk; }); plSave(); nxFor = -1; return drawPL(); }
    if (a === "pren") { var v = (sec.querySelector(".kqb-pls .pr").value || "").trim().slice(0, 20); if (v) { q.name = v; plSave(); } plMode = ""; draw(); return; }
    if (a === "pdel") {
      if (!b.getAttribute("data-sure")) { b.setAttribute("data-sure", "1"); b.textContent = "もう1回押すと消す"; return; }
      PL = PL.filter(function (x) { return x !== q; }); plSave();
      if (S.pl === q.id) { S.pl = null; nxFor = -1; save(); }
      plView = null; plMode = ""; return draw();
    }
    if (a === "pgo") {
      if (S.pl === q.id && S.on && !au.paused) return pause();
      var tr = plTracks(q).filter(shown); if (!tr.length) return;
      S.pl = q.id; S.done = []; nxFor = -1;
      if (tr.indexOf(S.cur) >= 0 && S.pos > 0) return play(null);   // 止めた所から
      return play(S.shuffle ? tr[Math.floor(Math.random() * tr.length)] : tr[0]);
    }
    if (a === "pplay") {
      var ti = +b.getAttribute("data-i");
      if (S.pl === q.id && ti === S.cur) { if (S.on && !au.paused) pause(); else play(null); return; }
      S.pl = q.id; S.done = []; nxFor = -1; return play(ti);
    }
  }
  // ≡ を長押し（0.2秒）→ 指について上下に動く。はなした所で順番が決まる
  function plDrag(e) {
    var h = e.target.closest && e.target.closest(".kqb-plt .hd"); if (!h) return;
    var li = h.closest("li"), ul = li.parentNode, q = plView && plGet(plView); if (!q) return;
    var on = false, sy = e.clientY, pid = e.pointerId, oy = 0;
    var t = setTimeout(function () { on = true; plDragging = true; li.classList.add("drag"); try { h.setPointerCapture(pid); } catch (_) {} try { navigator.vibrate && navigator.vibrate(8); } catch (_) {} }, 200);
    e.preventDefault();
    var mv = function (ev) {
      if (ev.pointerId !== pid) return;
      if (!on) { if (Math.abs(ev.clientY - sy) > 10) end(); return; }
      ev.preventDefault();
      var y = ev.clientY, sib = [].slice.call(ul.children).filter(function (x) { return x !== li; }), before = null;
      for (var k = 0; k < sib.length; k++) { var r = sib[k].getBoundingClientRect(); if (y < r.top + r.height / 2) { before = sib[k]; break; } }
      if ((before || null) !== li.nextElementSibling || (!before && ul.lastElementChild !== li)) ul.insertBefore(li, before);
    };
    var end = function () {
      clearTimeout(t); removeEventListener("pointermove", mv, true); removeEventListener("pointerup", end, true); removeEventListener("pointercancel", end, true);
      if (!on) return;
      plDragging = false; li.classList.remove("drag");
      var ks = [].slice.call(ul.children).map(function (x) { return x.getAttribute("data-k"); });
      q.items = ks.concat(q.items.filter(function (k) { return ks.indexOf(k) < 0; })); plSave(); nxFor = -1; drawPL();
    };
    addEventListener("pointermove", mv, true); addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true);
  }

  /* ---------- オフライン用の保存 ---------- */
  var BOX = "kq-bgm-v4", busy = false, have = 0, iOS = !volWorks && /iP(hone|ad|od)|Mac/.test(navigator.userAgent);
  function swOn() { return !!(navigator.serviceWorker && navigator.serviceWorker.controller && window.caches); }
  function savedList() {
    if (!window.caches) return Promise.resolve([]);
    return caches.open(BOX).then(function (c) { return c.keys(); }).then(function (ks) {
      var names = ks.map(function (r) { return new URL(r.url).pathname.split("/").pop(); });
      return TRACKS.slice(0, BASE).map(function (_, i) { return names.indexOf(url(i).split("/").pop()) >= 0; });
    }).catch(function () { return []; });
  }
  function offDraw(msg) {
    if (!sec) return;
    var st = sec.querySelector(".kqb-off .st"), bt = sec.querySelector(".kqb-dl");
    if (!swOn()) { st.textContent = "このブラウザでは使えません"; bt.disabled = true; return; }
    savedList().then(function (ok) {
      var tot = TRACKS.slice(0, BASE).filter(function (_, i) { return shown(i); }).length;
      have = ok.filter(function (v, i) { return v && shown(i); }).length;
      st.textContent = msg || (have >= tot ? "全" + tot + "曲 保存ずみ。オフラインでも流れます"
        : "保存ずみ " + have + " / " + tot + " 曲（流した曲は自動で保存）。" + "BGMを使う人は、うらで自動保存（約110MB）");
      bt.disabled = busy || have >= tot;
      bt.textContent = busy ? "保存中…" : have >= tot ? "保存ずみ" : "全部保存";
    });
  }
  function saveAll(byHand) {
    if (busy || !swOn() || !navigator.onLine) { if (byHand) offDraw(navigator.onLine ? null : "いまオフラインです。電波のある所で押してね"); return; }
    busy = true; offDraw();
    savedList().then(function (ok) {
      var todo = TRACKS.slice(0, BASE).map(function (_, i) { return i; }).filter(function (i) { return !ok[i] && shown(i); });
      var step = function () {
        if (!todo.length || (!byHand && !autoOK())) { busy = false; return offDraw(); }
        var i = todo.shift();
        fetch(url(i) + "?save=1").catch(function () {}).then(function () { offDraw("保存中… " + (BASE - todo.length) + " / " + BASE); step(); });
      };
      step();
    });
  }
  function onWifi() {
    var c = navigator.connection;
    return !!(c && (c.type === "wifi" || c.type === "ethernet") && !c.saveData);
  }
  // 自動で保存してよいか：Wi-Fi と分かる時はOK。モバイル通信と分かる時・データ節約中はしない。
  // iPhone のように分からない端末は、BGMを1回でも流したことがある人だけ（2026-12-10 りょうさん）
  function autoOK() {
    var c = navigator.connection;
    if (c && c.saveData) return false;
    if (c && c.type && c.type !== "unknown") return c.type === "wifi" || c.type === "ethernet";
    return !!S.used;
  }
  setTimeout(function () { if (!S.off && autoOK()) saveAll(false); }, 8000);

  function draw() {
    if (!sec) return;
    var playing = S.on && !au.paused;
    sec.querySelector(".use").setAttribute("aria-checked", String(!S.off));
    sec.querySelector(".kqb-body").hidden = !!S.off;
    el.nm.textContent = (playing ? "♪ " : "") + TRACKS[S.cur];
    el.sub.textContent = playing ? (S.rep === "one" ? "再生中・1曲くり返し" : (S.shuffle ? "再生中・おまかせ" : "再生中") + (activeList() ? "・" + plGet(S.pl).name : "") + (S.rep === "off" ? "（1周で止まる）" : "")) : "止まっています";
    sec.querySelector(".kqb-now").classList.toggle("on", playing);
    var vis = TRACKS.filter(function (_, i) { return shown(i); }).length, nh = TRACKS.length - vis;
    var np = S.pick.filter(function (v, i) { return v && shown(i); }).length;
    var aq = activeList() && plGet(S.pl);
    sec.querySelector(".kqb-pick .cnt").textContent = aq ? "プレイリスト「" + aq.name + "」" : "流す曲 " + np + " / " + vis + (nh ? "（かくした曲 " + nh + "）" : "");
    var pv = S.view === "p";
    sec.querySelector('[data-a="vg"]').setAttribute("aria-selected", String(!pv)); sec.querySelector('[data-a="vp"]').setAttribute("aria-selected", String(pv));
    sec.querySelector(".kqb-gv").hidden = pv; sec.querySelector(".kqb-pls").hidden = !pv;
    if (pv && !plDragging && plMode !== "add" && !(document.activeElement && document.activeElement.closest && document.activeElement.closest(".kqb-pls input"))) drawPL();   // 並べかえ中・曲を足す中・名前を打っている時は作りなおさない
    var ed = sec.querySelector(".kqb-ed"); ed.textContent = editing ? "完了" : "編集"; ed.classList.toggle("on", editing);
    sec.querySelector(".kqb-lh .lab").hidden = editing;
    sec.querySelector(".kqb-edn").hidden = !editing;
    el.pp.innerHTML = playing ? IC_PAUSE : IC_PLAY; el.pp.setAttribute("aria-label", playing ? "BGMを止める" : "BGMを流す");
    el.tap.hidden = !(waiting && S.on);
    var lp = sec.querySelector(".loop");
    if (lp.getAttribute("data-r") !== S.rep) {
      lp.setAttribute("data-r", S.rep); lp.innerHTML = S.rep === "one" ? IC_LOOP1 : IC_LOOP;
      lp.setAttribute("aria-label", S.rep === "all" ? "くり返し：全部（押すと1曲くり返し）" : S.rep === "one" ? "くり返し：1曲（押すとオフ）" : "くり返し：オフ（押すと全部くり返し）");
    }
    lp.setAttribute("aria-pressed", String(S.rep !== "off"));
    sec.querySelector(".shuf").setAttribute("aria-pressed", String(!!S.shuffle));
    sec.querySelectorAll(".kqb-g").forEach(function (d) {
      var g = GENRES[+d.getAttribute("data-g")][1], vi = g.filter(shown), on = vi.filter(function (i) { return S.pick[i]; }).length;
      d.hidden = !editing && !vi.length;
      d.querySelector(".gc").textContent = vi.length + "曲" + (on && on < vi.length ? "（" + on + "曲入れる）" : "");
      var t = d.querySelector(".gt"); t.hidden = editing || !vi.length;
      var gd = d.querySelector(".gdel"); if (gd) { gd.hidden = !editing; if (!editing) { gd.textContent = "まとめて消す"; gd.removeAttribute("data-sure"); } }
      t.setAttribute("aria-checked", String(on > 0 && on === vi.length));
      t.classList.toggle("part", on > 0 && on < vi.length);
      if (g.indexOf(S.cur) >= 0 && !d.dataset.opened) { d.open = true; d.dataset.opened = "1"; }   // いまの曲のジャンルは最初から開いておく
    });
    sec.querySelectorAll(".kqb-list li").forEach(function (li) {
      var i = +li.getAttribute("data-i"), cur = i === S.cur;
      li.classList.toggle("cur", cur);
      li.querySelector(".pl i").textContent = cur && playing ? "♪" : "";
      li.querySelector(".kqb-tg").setAttribute("aria-checked", String(!!S.pick[i]));
      li.hidden = !editing && !!S.hide[i];
      li.classList.toggle("hid", !!S.hide[i]);
      li.querySelector(".kqb-tg").hidden = editing;
      var hb = li.querySelector(".kqb-hd"); hb.hidden = !editing;
      if (isOwn(i)) { hb.textContent = "消す"; hb.setAttribute("aria-label", TRACKS[i] + "をこの端末から消す"); }
      else { hb.textContent = S.hide[i] ? "もどす" : "かくす"; hb.setAttribute("aria-label", TRACKS[i] + (S.hide[i] ? "を一覧にもどす" : "をかくす")); }
    });
  }

  function rebuild() {
    if (!sec) return;
    var box = sec.parentNode, op = sec.querySelector(".kqb-pick").open;
    var oo = sec.querySelector(".kqb-own").open;
    sec.remove(); sec = null; build(box);
    if (sec) { sec.querySelector(".kqb-pick").open = op; sec.querySelector(".kqb-own").open = oo; }
  }
  function ownMsg(t) { var o = sec && sec.querySelector(".kqb-own .os"); if (o) o.textContent = t; }
  // zip のまま選んでもOK（iPhone の「ファイル」で zip を開かなくていい）。中の曲だけを、名前の順に取り出す
  var AUD = /\.(m4a|mp3|mp4|aac|wav|mov|ogg|oga|opus|flac|caf|aif|aiff|webm)$/i;
  function isZip(f) { return /\.zip$/i.test(f.name || "") || f.type === "application/zip" || f.type === "application/x-zip-compressed"; }
  function unzip(file) {
    var ab = function (a, b) { return file.slice(a, b).arrayBuffer(); };
    var tail = Math.min(file.size, 65557);
    return ab(file.size - tail, file.size).then(function (buf) {
      var dv = new DataView(buf), e = -1;
      for (var k = buf.byteLength - 22; k >= 0; k--) if (dv.getUint32(k, true) === 0x06054b50) { e = k; break; }
      if (e < 0) throw 0;
      var n = dv.getUint16(e + 10, true), cs = dv.getUint32(e + 12, true), co = dv.getUint32(e + 16, true);
      return ab(co, co + cs).then(function (cd) {
        var d = new DataView(cd), p = 0, ents = [];
        for (var j = 0; j < n && d.getUint32(p, true) === 0x02014b50; j++) {
          var fl = d.getUint16(p + 8, true), m = d.getUint16(p + 10, true), sz = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true);
          var nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), lo = d.getUint32(p + 42, true);
          var nb = new Uint8Array(cd, p + 46, nl), nm;
          try { nm = new TextDecoder(fl & 0x800 ? "utf-8" : "utf-8").decode(nb); } catch (_) { nm = "曲" + (j + 1); }
          var base = nm.split("/").pop();
          if (AUD.test(base) && base.charAt(0) !== "." && nm.indexOf("__MACOSX") < 0 && (m === 0 || m === 8)) ents.push({ nm: base, m: m, sz: sz, us: us, lo: lo });
          p += 46 + nl + xl + cl;
        }
        ents.sort(function (a, b) { return a.nm.localeCompare(b.nm, "ja", { numeric: true }); });
        return Promise.all(ents.map(function (x) {
          return ab(x.lo, x.lo + 30).then(function (h) {
            var hv = new DataView(h), st = x.lo + 30 + hv.getUint16(26, true) + hv.getUint16(28, true);
            var raw = file.slice(st, st + x.sz);
            var mk = function (b) { return new File([b], x.nm, { type: /\.mp3$/i.test(x.nm) ? "audio/mpeg" : "audio/mp4" }); };
            if (x.m === 0) return mk(raw);
            if (!window.DecompressionStream) return null;
            return new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob().then(mk);
          }).catch(function () { return null; });
        })).then(function (fs) { return fs.filter(Boolean); });
      });
    });
  }
  var lastGenre = OWN.length ? (OWN[OWN.length - 1].genre || "") : "";
  function addOwn(files, genre) {
    files = files.filter(function (f) { return f && f.size; }).sort(function (a, b) { return byName(a.name, b.name); });
    if (!files.length) return;
    // 「消さないで」とブラウザにたのむ（iPhone・iPad は容量が少ない時やしばらく使わない時にサイトのデータを消すことがある）
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {}
    genre = (genre || "自分の曲").slice(0, 16); lastGenre = genre;
    ownMsg("保存中…");
    var done = 0, bad = 0;
    var step = function () {
      if (!files.length) {
        try { localStorage.setItem(OWN_KEY, JSON.stringify(OWN)); } catch (_) {}
        ownGenres(); save(); rebuild();
        return ownMsg(done ? done + "曲入れました（「" + genre + "」）" + (bad ? "。入れられなかったファイル " + bad : "") : "入れられませんでした（音の入っていないファイルかも）");
      }
      var f = files.shift(), id = "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var name = f.name.replace(/\.[^.]+$/, "").slice(0, 40) || "自分の曲";
      var ty = f.type || (/\.mp3$/i.test(f.name) ? "audio/mpeg" : "audio/mp4"), buf = null, u = null;
      // 中身をいったん全部メモリに読んでからしまう（選んだファイルや zip の切れはしを指したまま保存すると、iPhone ではあとで読めなくなる）
      f.arrayBuffer().then(function (ab) { buf = ab; u = URL.createObjectURL(new Blob([ab], { type: ty })); probe.src = u; }, function () { bad++; step(); });
      var probe = new Audio(), fin = function (ok) {
        probe.removeAttribute("src");
        if (!ok) { URL.revokeObjectURL(u); bad++; return step(); }
        idbDo("readwrite", function (st) { return st.put({ b: buf, t: ty }, id); }).then(function () {
          OWN.push({ id: id, name: name, genre: genre });
          var i = TRACKS.length; TRACKS.push(name); S.pick[i] = 1; S.hide[i] = 0; OWNURL[i] = u; done++;
        }).catch(function () { URL.revokeObjectURL(u); bad++; }).then(step);
      };
      probe.preload = "metadata"; probe.onloadedmetadata = function () { fin(probe.duration > 0); }; probe.onerror = function () { fin(false); };
    };
    step();
  }
  function delOwn(list) {
    list = [].concat(list);
    if (list.indexOf(S.cur) >= 0 && S.on) pause();
    list.forEach(function (i) {
      var o = OWN[i - BASE]; if (!o || o.del) return;
      o.del = 1; S.hide[i] = 1; S.pick[i] = 0;
      idbDo("readwrite", function (st) { return st.delete(o.id); }).catch(function () {});
      if (OWNURL[i]) { URL.revokeObjectURL(OWNURL[i]); delete OWNURL[i]; }
    });
    if (list.indexOf(S.cur) >= 0) S.cur = seqNext();
    try { localStorage.setItem(OWN_KEY, JSON.stringify(OWN.filter(function (x) { return !x.del; }))); } catch (_) {}
    ownGenres(); nxFor = -1; save(); rebuild();
  }

  window.KQBgm = { play: play, pause: pause, next: next, state: function () { return JSON.parse(JSON.stringify(S)); }, playing: function () { return S.on && !au.paused; }, _au: au };

  function attach() { if (window.KQTimer && KQTimer.panel && KQTimer.panel()) { build(KQTimer.panel()); return true; } return false; }
  if (!attach()) { var n = 0, t = setInterval(function () { if (attach() || ++n > 40) clearInterval(t); }, 250); }
  addEventListener("kqt-open", function () { attach(); draw(); offDraw(); });
  // ほかのページで流していた続き
  if (S.on && !S.off) { setSrc(S.cur); au.preload = "auto"; play(null, S.pos || 0); }
  // 「戻る」でキャッシュから戻ったページ（スクリプトは動きなおさない）：ほかのページで流していた続きを引きつぐ
  addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    var v = load(), live = 0; try { live = +sessionStorage.getItem("kq-bgm-live") || 0; } catch (_) {}
    ["cur", "pos", "on", "rep", "loop", "shuffle", "pick", "hide", "vol", "done", "off"].forEach(function (k) { if (k in v) S[k] = v[k]; });
    if (!Array.isArray(S.done)) S.done = [];
    nxFor = -1;
    if (S.on && !S.off && live && Date.now() - live < 30000) { au.removeAttribute("data-i"); play(null, S.pos || 0); }
    else { S.on = false; if (!au.paused) au.pause(); }
    draw();
  });
})();
