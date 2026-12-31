/* 勉強タイマー（全ページ共通・shared/update.js が読みこむ）
   ・2026-12-10 からみんなに公開（?timer=off で開いた端末では出さない・?timer=on でもどる）。印は localStorage kq-timer-on（"0"＝出さない）
   ・集中 25/50/90分・休憩 5/15分・1〜4セット or ずっと。一時停止／再開・リセット（いまの区切りを最初から）・終了
   ・合図は音だけ：3秒前から ピッ・ピッ・ピッ → ちょうどで大きめの ピー（休憩へ＝低め、集中へ＝高め）
   ・「終わる時刻」を覚えて逆算するので、画面を消したり別アプリに行って戻っても残り時間はずれない
     （ページを移っても同じタイマーが続く。状態は localStorage kq-timer-v1）
   ・集中を1回やりきったら「今日の勉強時間」（kq-time-v1）に足す。ただしその集中のあいだに
     ふだんの計測（問題ページをさわっている時間）がもう数えた分は引く＝二重に数えない
   ・画面：問題を解く画面でもじゃまにならない小さな表示（残り時間＋一時停止／再開）。押すとパネル */
(function () {
  "use strict";
  if (window.KQTimer) return;
  var KEY = "kq-timer-v1", LOG = "kq-timer-log-v1", RANG = "kq-timer-rang";
  var FOCUS = [25, 50, 90], BRK = [5, 15], SETS = [1, 2, 3, 4, 0];   // 0 = ずっと
  var LIM = { focus: 180, brk: 60 };   // 「カスタム」決める時の上限（分）
  function lsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  function jget(k, d) { try { var v = JSON.parse(lsGet(k) || "null"); return v && typeof v === "object" ? v : d; } catch (_) { return d; } }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  /* ---------- 状態 ----------
     phase: idle（待機）/ focus / break
     run: 動いているか、end: 動いている時の終わる時刻(ms)、left: 止めている時の残り(ms)
     set: いま何セット目（1から）、snap: 集中を始めた時の「ふだんの計測」の合計秒 */
  function def() { return { focus: 25, brk: 5, sets: 4, phase: "idle", run: false, end: 0, left: 0, set: 1, snap: 0 }; }
  var S = Object.assign(def(), jget(KEY, {}));
  function save() { lsSet(KEY, JSON.stringify(S)); }
  var durOf = function (ph) { return (ph === "focus" ? S.focus : S.brk) * 60000; };
  function remain(now) { return S.run ? Math.max(0, S.end - now) : S.left; }

  /* ---------- 今日の勉強時間との連携 ---------- */
  function sessKey() {
    try { var s = JSON.parse(lsGet("kq-session-v1") || "null") || JSON.parse(sessionStorage.getItem("kq-session-v1") || "null"); if (s && s.nick) return "@" + String(s.nick).toLowerCase(); } catch (_) {}
    return "";
  }
  function timeKey() { return "kq-time-v1" + sessKey(); }
  function timeSum() { var t = jget(timeKey(), {}), n = 0; for (var k in t) n += +t[k] || 0; return n; }
  function addTime(sec, when) {
    if (!(sec > 0)) return;
    var t = jget(timeKey(), {}), k = ymd(when);
    t[k] = Math.round((+t[k] || 0) + sec);
    lsSet(timeKey(), JSON.stringify(t));
    try { window.dispatchEvent(new CustomEvent("kq-stats")); } catch (_) {}
  }
  function logFocus(min, when) {
    var l = jget(LOG, {}), k = ymd(when), v = Array.isArray(l[k]) ? l[k] : [0, 0];
    v[0]++; v[1] += min; l[k] = v; lsSet(LOG, JSON.stringify(l));
  }
  // 集中を1回やりきった：タイマーの分から、そのあいだにふだんの計測が数えた分を引いて足す
  function focusDone(when) {
    var full = S.focus * 60, already = Math.max(0, timeSum() - (S.snap || 0));
    addTime(Math.max(0, full - already), when);
    logFocus(S.focus, when);
  }

  /* ---------- 進める（終わる時刻から逆算。戻ってきた時はまとめて追いつく） ---------- */
  var lastEvent = null;   // 最後に起きた切りかわり {to, at}
  function step() {
    var now = Date.now(), ch = false;
    while (S.run && S.phase !== "idle" && now >= S.end) {
      var at = S.end; ch = true;
      if (S.phase === "focus") {
        focusDone(at);
        if (S.sets && S.set >= S.sets) { S.phase = "idle"; S.run = false; S.left = 0; S.set = 1; lastEvent = { to: "done", at: at }; }
        else { S.phase = "break"; S.end = at + durOf("break"); lastEvent = { to: "break", at: at }; }
      } else {
        S.phase = "focus"; S.set++; S.end = at + durOf("focus"); S.snap = timeSum(); lastEvent = { to: "focus", at: at };
      }
    }
    if (ch) {
      save();
      // 切りかわってすぐ（5秒以内）ならベル。ずっと前に終わっていたら鳴らさない（同じ合図を2回鳴らさない）
      var id = lastEvent.to + "@" + lastEvent.at;
      if (now - lastEvent.at < 5000 && lsGet(RANG) !== id && sched !== lastEvent.at) bell(lastEvent.to === "focus" ? "hi" : "lo");
      lsSet(RANG, id);
      plan();
      if (lastEvent.to === "done") link(false);
    }
    return ch;
  }

  /* ---------- 音楽もいっしょに（詳細設定のスイッチ。オンの人だけ。ふだんはオフ） ----------
     スタート・再開 → BGMも流す／一時停止・終了・全セット終わり → BGMも止める。休憩中は流したまま */
  var LINK = "kq-timer-link";
  function linked() { return lsGet(LINK) === "1"; }
  // 音のスイッチ（詳細設定「合図の音」。ふだんはオン。オフで3秒前のピッピッも合図も鳴らさない）
  var SND = "kq-timer-snd";
  function sndOn() { return lsGet(SND) !== "0"; }
  function link(on) {
    var B = window.KQBgm; if (!linked() || !B) return;
    try { if (B.state().off) return; if (on) { if (!B.playing()) B.play(null); } else if (B.playing()) B.pause(); } catch (_) {}
  }

  /* ---------- 操作 ---------- */
  function start() {
    unlock();
    S.phase = "focus"; S.set = 1; S.run = true; S.end = Date.now() + durOf("focus"); S.left = 0; S.snap = timeSum();
    save(); plan(); draw(); link(true);
  }
  function pause() { if (!S.run) return; S.left = Math.max(0, S.end - Date.now()); S.run = false; save(); plan(); draw(); link(false); }
  function resume() { if (S.run || S.phase === "idle") return; unlock(); S.run = true; S.end = Date.now() + S.left; save(); plan(); draw(); link(true); }
  function reset() {   // いまの区切りを最初から（止めた状態で）
    if (S.phase === "idle") return;
    S.run = false; S.left = durOf(S.phase); if (S.phase === "focus") S.snap = timeSum();
    save(); plan(); draw();
  }
  function stop() { var was = S.phase !== "idle"; S.phase = "idle"; S.run = false; S.left = 0; S.set = 1; save(); plan(); draw(); if (was) link(false); }
  var cus = {};   // 「カスタム」を選んでいるか（このパネルを開いている間）
  function list0(k) { return k === "focus" ? FOCUS : k === "brk" ? BRK : SETS; }
  function setOpt(k, v) { if (S.phase !== "idle") return; S[k] = v; save(); draw(); }

  /* ---------- ベル（Web Audio・外部ファイルなし） ----------
     画面を消している時も鳴るよう、次の切りかわりの時刻に先に予約しておく（ブラウザが音を止めていない時だけ鳴る） */
  var ac = null, sched = 0, schedNodes = [];
  // ほかのアプリ（YouTube など）の音を止めないように、タイマーが動いている時だけ音のしくみを使う。
  // navigator.audioSession は変えない（"ambient" にすると、iPhone のマナーモードで BGM まで鳴らなくなるため）
  function needSound() { return S.run && S.phase !== "idle" && sndOn(); }
  function ctx() {
    if (!ac) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ac = new C(); } catch (_) { return null; } }
    return ac;
  }
  function unlock() { if (!sndOn()) return; var c = ctx(); if (c && c.state !== "running") { try { c.resume(); } catch (_) {} } }
  // 電子音「ピッ」：短く・はっきり（ベルより聞きとりやすい）
  function beep(c, t, freq, vol, len, nodes) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = "triangle"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + len - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + len + 0.02);
    if (nodes) nodes.push(o);
  }
  // 区切りの合図：3秒前から ピッ・ピッ・ピッ（小さめ）→ ちょうどで 短いフレーズ（chime）
  // 休憩に入る（と、全部おわり）＝低めの音、集中に入る＝高めの音
  function ring(kind, t, nodes, onlyLast) {
    var c = ctx(); if (!c || !sndOn()) return;
    var f = kind === "hi" ? 1320 : 880;
    if (!onlyLast) for (var k = 3; k >= 1; k--) { var tk = t - k; if (tk > c.currentTime + 0.02) beep(c, tk, f, 0.25, 0.12, nodes); }
    chime(c, t, kind, nodes);
  }
  // ちょうどの合図：木琴・鉄琴のような「オクターブ重ね」の音で、上がっていく短いフレーズ（最後の音をのばす）
  function mallet(c, t, freq, vol, len, nodes) {
    [[1, 1], [2, 0.8], [4, 0.12]].forEach(function (h) {
      var o = c.createOscillator(), g = c.createGain(), v = vol * h[1], d = len / (h[0] > 2 ? 2.5 : 1);
      o.type = "sine"; o.frequency.value = freq * h[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.05);
      if (nodes) nodes.push(o);
    });
  }
  // 始まりも終わりも同じフレーズ：ミ・ファ・ラ・ド・ミ♭・ソ（0.27秒ずつ上がって、最後のソをのばす）
  var CHIME = [[0, 329.63], [0.27, 349.23], [0.54, 440], [0.81, 523.25], [1.08, 622.25], [1.35, 783.99]];
  function chime(c, t, kind, nodes) {
    var seq = CHIME;
    seq.forEach(function (n, i) { var last = i === seq.length - 1; mallet(c, t + n[0], n[1], last ? 0.3 : 0.26, last ? 1.4 : 0.45, nodes); });
  }
  function bell(kind) { var c = ctx(); if (!c) return; unlock(); ring(kind, c.currentTime + .05, null, true); }
  function plan() {   // 次の合図を予約し直す
    schedNodes.forEach(function (o) { try { o.stop(); } catch (_) {} });
    schedNodes = []; sched = 0;
    var c = ac;
    if (c && !needSound() && c.state === "running") { try { c.suspend(); } catch (_) {} return; }   // タイマーが止まっている間は音のしくみを休ませる（ほかのアプリの音をじゃましない）
    if (!c || c.state !== "running" || !S.run || S.phase === "idle") return;
    var wait = (S.end - Date.now()) / 1000;
    if (wait < 0.3 || wait > 6 * 3600) return;
    var next = S.phase === "break" ? "hi" : "lo";
    ring(next, c.currentTime + wait, schedNodes);
    sched = S.end;
  }

  /* ---------- 画面 ---------- */
  var CSS = "" +
  ".kqt-mini,.kqt,.kqt-tab{--kqt-acc:var(--accent,#1d6fd8);--kqt-acc-ink:var(--accent-ink,#fff);--kqt-ok:var(--ok,#14885a);--kqt-bg:var(--sheet,var(--card,#fff));--kqt-ink:var(--ink,#152033);" +
    "--kqt-line:var(--line,var(--rule,#dbe2ea));--kqt-sub:var(--sub,var(--muted,#5d6a7e))}" +
  "@media (prefers-color-scheme:dark){.kqt-mini,.kqt,.kqt-tab{--kqt-acc:var(--accent,#4fa8ff);--kqt-acc-ink:var(--accent-ink,#0b1220);--kqt-ok:var(--ok,#4cc790);--kqt-bg:var(--sheet,var(--card,#131b27));" +
    "--kqt-ink:var(--ink,#e8eef6);--kqt-line:var(--line,var(--rule,#233044));--kqt-sub:var(--sub,var(--muted,#93a1b5))}}" +
  ".kqt-mini{position:fixed;left:max(16px,env(safe-area-inset-left));bottom:calc(16px + env(safe-area-inset-bottom));z-index:8991;height:44px;box-sizing:content-box;display:flex;align-items:center;" +
    "border:1px solid var(--kqt-line);background:var(--kqt-bg);color:var(--kqt-ink);border-radius:14px;box-shadow:0 1px 2px rgba(21,32,51,.08);" +
    "font:700 16px/1 -apple-system,BlinkMacSystemFont,\"Hiragino Sans\",\"Noto Sans JP\",sans-serif;font-variant-numeric:tabular-nums;-webkit-tap-highlight-color:transparent;overflow:hidden}" +
  ".kqt-mini[hidden],.kqt[hidden],.kqt [hidden]{display:none!important}" +
  ".kqt-mini button{border:0;background:none;color:inherit;font:inherit;height:100%;display:flex;align-items:center;gap:8px;padding:0 10px;cursor:pointer}" +
  ".kqt-mini .t{padding-right:8px}" +
  ".kqt-mini .pp{border-left:1px solid var(--kqt-line);padding:0 10px;min-width:44px;justify-content:center}" +
  ".kqt-mini svg{width:18px;height:18px;flex:none}" +
  ".kqt-mini .dot{width:8px;height:8px;border-radius:999px;background:var(--kqt-acc);flex:none}" +
  ".kqt-mini.brk .dot{background:var(--kqt-ok)}.kqt-mini.paused .dot{background:#8a94a3}" +
  ".kqt-mini{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" +
  ".kqt-tab{position:fixed;z-index:8991;touch-action:none;width:28px;height:56px;padding:0;border:1px solid var(--kqt-line);background:var(--kqt-bg);color:var(--kqt-sub);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
  ".kqt-tab{box-shadow:0 1px 2px rgba(21,32,51,.08)}.kqt-tab.l{left:0;border-left:0;border-radius:0 14px 14px 0}.kqt-tab.r{right:0;border-right:0;border-radius:14px 0 0 14px}" +
  ".kqt-tab svg{width:16px;height:16px}.kqt-tab.on{color:var(--kqt-acc)}.kqt-tab[hidden]{display:none!important}" +
  ".kqt-mini.drag{outline:2px solid var(--kqt-acc);outline-offset:2px;cursor:grabbing}" +
  ".kqt-more{border-top:1px solid var(--kqt-line);margin-top:16px;padding-top:10px}" +
  ".kqt-more summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700;color:var(--kqt-sub);padding:4px 0}" +
  ".kqt-more summary::-webkit-details-marker{display:none}" +
  ".kqt-more summary::after{content:'';width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-right:4px}" +
  ".kqt-more[open] summary::after{transform:rotate(-135deg)}" +
  ".kqt-pos{font-size:12px;color:var(--kqt-sub);margin:10px 0 0}" +
  ".kqt-pos button{display:block;margin:8px 0 0;border:1px solid var(--kqt-line);background:none;color:inherit;font:inherit;font-size:13px;font-weight:700;padding:8px 16px;border-radius:14px;cursor:pointer}" +
  ".kqt-mini.lift{bottom:calc(80px + env(safe-area-inset-bottom))}" +
  ".kqt-mini.r{left:auto;right:max(16px,env(safe-area-inset-right))}" +
  "html.kqt-on body{padding-bottom:calc(72px + env(safe-area-inset-bottom))}" +
  "html.kqt-on.kqt-lift body{padding-bottom:calc(136px + env(safe-area-inset-bottom))!important}" +
  ".kqt-bg{position:fixed;inset:0;z-index:9040;background:rgba(10,16,26,.32)}" +
  ".kqt{position:fixed;left:0;right:0;bottom:0;margin:0 auto;max-width:440px;max-height:88vh;max-height:88dvh;overflow:auto;z-index:9051;box-sizing:border-box;" +
    "background:var(--kqt-bg);color:var(--kqt-ink);border:1px solid var(--kqt-line);border-bottom:0;border-radius:14px 14px 0 0;" +
    "padding:10px 16px calc(16px + env(safe-area-inset-bottom));font-family:-apple-system,BlinkMacSystemFont,\"Hiragino Sans\",\"Noto Sans JP\",sans-serif;" +
    "-webkit-tap-highlight-color:transparent;animation:kqt-up .2s ease-out}" +
  "@keyframes kqt-up{from{transform:translateY(16px);opacity:0}to{transform:none;opacity:1}}" +
  "@media (prefers-reduced-motion:reduce){.kqt{animation:none}}" +
  ".kqt-top{display:flex;align-items:center;justify-content:space-between;gap:8px}" +
  ".kqt-top b{font-size:16px}" +
  ".kqt-x{width:40px;height:40px;border-radius:999px;border:1px solid var(--kqt-line);background:none;color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}" +
  ".kqt-x svg{width:18px;height:18px}" +
  ".kqt-now{text-align:center;padding:16px 0 10px}" +
  ".kqt-ph{font-size:13px;font-weight:700;color:var(--kqt-acc)}.kqt.brk .kqt-ph{color:var(--kqt-ok)}.kqt.idle .kqt-ph,.kqt.paused .kqt-ph{color:var(--kqt-sub)}" +
  ".kqt-big{font-size:56px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;letter-spacing:.01em;margin-top:4px}" +
  ".kqt-bar{height:6px;border-radius:999px;background:var(--kqt-line);overflow:hidden;margin:10px 0 0}" +
  ".kqt-bar i{display:block;height:100%;width:100%;border-radius:999px;background:var(--kqt-acc)}.kqt.brk .kqt-bar i{background:var(--kqt-ok)}.kqt.idle .kqt-bar i,.kqt.paused .kqt-bar i{background:var(--kqt-sub)}" +
  ".kqt-dots{display:flex;justify-content:center;gap:8px;margin:10px 0 0;min-height:8px}.kqt-dots[hidden]{display:none}" +
  ".kqt-dots i{width:8px;height:8px;border-radius:999px;border:1.5px solid var(--kqt-acc);box-sizing:border-box}.kqt-dots i.on{background:var(--kqt-acc)}" +
  ".kqt.brk .kqt-dots i{border-color:var(--kqt-ok)}.kqt.brk .kqt-dots i.on{background:var(--kqt-ok)}.kqt.idle .kqt-dots i{border-color:var(--kqt-line)}" +
  ".kqt-mini{position:fixed}.kqt-mini .mb{position:absolute;left:0;bottom:0;height:3px;background:var(--kqt-acc);pointer-events:none}" +
  ".kqt-mini.brk .mb{background:var(--kqt-ok)}.kqt-mini.paused .mb{background:var(--kqt-sub)}.kqt-mini .mb[hidden]{display:none}" +
  ".kqt-btns{margin:16px 0}" +
  ".kqt-btns .main{display:block;width:100%;height:52px;border-radius:14px;border:1px solid var(--kqt-acc);background:var(--kqt-acc);color:var(--kqt-acc-ink);font-family:inherit;font-size:16px;font-weight:700;line-height:1;cursor:pointer}" +
  ".kqt-sub{display:flex;justify-content:center;gap:8px;margin-top:8px}.kqt-sub[hidden]{display:none}" +
  ".kqt-sub button{height:32px;padding:0 16px;border-radius:14px;border:1px solid var(--kqt-line);background:none;color:var(--kqt-sub);font-family:inherit;font-size:13px;font-weight:600;line-height:1;cursor:pointer}" +
  ".kqt-btns button:active{filter:brightness(.94)}" +
  ".kqt-sec{border-top:1px solid var(--kqt-line);padding-top:10px}" +
  ".kqt-row{display:flex;align-items:center;gap:8px;margin:8px 0}" +
  ".kqt-row>span{width:64px;flex:none;font-size:13px;font-weight:700;color:var(--kqt-sub)}" +
  ".kqt-seg{flex:1;display:flex;gap:4px;padding:4px;border:1px solid var(--kqt-line);border-radius:14px}" +
  ".kqt-seg button{flex:1;height:36px;border:0;border-radius:10px;background:none;color:inherit;font-family:inherit;font-size:14px;font-weight:600;line-height:1;cursor:pointer;padding:0}" +
  ".kqt-seg button[aria-pressed=true]{background:var(--kqt-acc);color:var(--kqt-acc-ink)}" +
  ".kqt-seg button:disabled{opacity:.45;cursor:default}" +
  ".kqt-cin{display:flex;align-items:center;justify-content:center;gap:16px;margin:0 0 8px}" +
  ".kqt-cin .st{width:44px;height:36px;border-radius:10px;border:1px solid var(--kqt-line);background:none;color:var(--kqt-ink);font:inherit;font-size:20px;font-weight:700;line-height:1;cursor:pointer;padding:0;touch-action:manipulation;-webkit-user-select:none;user-select:none}" +
  ".kqt-cin .st:disabled{opacity:.35;cursor:default}" +
  ".kqt-cin output{min-width:64px;text-align:center;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}" +
  ".kqt-use{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0 0;font-size:14px}" +
  ".kqt-use b{font-size:16px}.kqt-use small{display:block;font-size:12px;color:var(--kqt-sub);margin-top:4px}" +
  ".kqt-tb[hidden]{display:none}" +
  ".kqt-tg{position:relative;width:48px;height:28px;flex:none;border-radius:999px;border:1px solid var(--kqt-line);background:var(--kqt-line);cursor:pointer;padding:0;transition:background-color .2s}" +
  ".kqt-tg::after{content:'';position:absolute;top:2px;left:2px;width:22px;height:22px;border-radius:999px;background:#fff;transition:transform .2s}" +
  ".kqt-tg[aria-checked=true]{background:var(--kqt-acc);border-color:var(--kqt-acc)}.kqt-tg[aria-checked=true]::after{transform:translateX(20px)}" +
  ".kqt-lock{font-size:12px;color:var(--kqt-sub);margin:4px 0 0}" +
  ".kqt-today{font-size:13px;color:var(--kqt-sub);margin:10px 0 0;text-align:center}" +
  ".kqt-today b{color:var(--kqt-ink);font-variant-numeric:tabular-nums}" +
  ".kqt button:focus-visible,.kqt-mini button:focus-visible{outline:2px solid var(--kqt-acc);outline-offset:2px}";

  var IC_T = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
  var IC_M = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  var IC_P = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/></svg>';
  var IC_R = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';
  var IC_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var mini, mT, mPP, bg, box, el = {}, inited = false;
  function fmt(ms) {
    var s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    s = s % 60;
    return h ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
  }
  function seg(name, list, label) {
    return '<div class="kqt-row"><span>' + label + '</span><div class="kqt-seg" data-k="' + name + '">' +
      list.map(function (v) { return '<button type="button" data-v="' + v + '">' + (name === "sets" ? (v ? v : "ずっと") : v + "分") + "</button>"; }).join("") +
      (name === "sets" ? "" : '<button type="button" data-v="c" class="cus">カスタム</button>') +
      "</div></div>" +
      (name === "sets" ? "" : '<div class="kqt-cin" data-k="' + name + '" hidden>' +
        '<button type="button" class="st" data-d="-1" aria-label="' + label + 'を短く">−</button><output aria-live="polite"></output><button type="button" class="st" data-d="1" aria-label="' + label + 'を長く">＋</button></div>');
  }
  function build() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    mini = document.createElement("div"); mini.className = "kqt-mini";
    mini.innerHTML = '<button type="button" class="t" aria-label="勉強タイマーをひらく"><span class="ic">' + IC_T + '</span><span class="dot" hidden></span><span class="tx">タイマー</span></button>' +
      '<button type="button" class="pp" hidden></button><i class="mb" aria-hidden="true"></i>';
    document.body.appendChild(mini);
    tab = document.createElement("button"); tab.type = "button"; tab.className = "kqt-tab"; tab.hidden = true;
    tab.setAttribute("aria-label", "タイマーの小さい表示を出す");
    tab.onclick = function () { if (tabDrag) return; unTuck(); };
    tabMove();
    document.body.appendChild(tab);
    mT = mini.querySelector(".t"); mPP = mini.querySelector(".pp");
    mT.onclick = function () { if (!dragged && Date.now() - tapAt > 600) open(); };
    mPP.onclick = function () {
      if (dragged || Date.now() - tapAt < 600) return;
      var B = window.KQBgm;
      if (S.phase === "idle" && B) { if (B.playing()) B.pause(); else B.play(null); setTimeout(draw, 50); return; }
      if (S.run) pause(); else resume();
    };
    drag();

    bg = document.createElement("div"); bg.className = "kqt-bg"; bg.hidden = true; bg.onclick = close;
    box = document.createElement("div"); box.className = "kqt"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "勉強タイマー・BGM");
    box.innerHTML =
      '<div class="kqt-top"><b>勉強タイマー・BGM</b><button type="button" class="kqt-x" data-a="close" aria-label="とじる">' + IC_X + "</button></div>" +
      '<div class="kqt-use"><span><b>タイマー</b></span><button type="button" class="kqt-tg" data-a="use" role="switch" aria-label="タイマーを使う"></button></div>' +
      '<div class="kqt-tb"><div class="kqt-now"><div class="kqt-ph"></div><div class="kqt-big" aria-live="off"></div><div class="kqt-bar" role="progressbar" aria-label="残り時間"><i></i></div><div class="kqt-dots" aria-hidden="true"></div></div>' +
      '<div class="kqt-btns"><button type="button" class="main" data-a="main"></button><div class="kqt-sub"><button type="button" data-a="reset">リセット</button><button type="button" data-a="stop">終了</button></div></div>' +
      '<div class="kqt-sec">' + seg("focus", FOCUS, "集中") + seg("brk", BRK, "休憩") + seg("sets", SETS, "セット数") +
      '<p class="kqt-lock">動いている間は変えられません（「終了」で変えられます）</p>' +
      '<p class="kqt-today">今日の勉強時間　<b class="n"></b></p></div></div>' +
      '<details class="kqt-more"><summary>詳細設定</summary>' +
        '<div class="kqt-use"><span><b>小さい表示</b><small>画面のすみの残り時間・一時停止</small></span><button type="button" class="kqt-tg" data-a="vis" role="switch" aria-label="小さい表示"></button></div>' +
        '<div class="kqt-use"><span><b>音楽もいっしょに</b><small>タイマーのスタート・再開でBGMも流れて、一時停止・終了で止まる</small></span><button type="button" class="kqt-tg" data-a="link" role="switch" aria-label="音楽もいっしょに"></button></div>' +
        '<div class="kqt-use"><span><b>合図の音</b><small>3秒前のピッピッと、切りかわりの合図（オフにすると音なし）</small></span><button type="button" class="kqt-tg" data-a="snd" role="switch" aria-label="合図の音"></button></div>' +
        '<p class="kqt-pos">小さい表示は、指で動かすと好きな場所に置けます。画面のはしへはじくと、はしにしまえます（「›」は上下に動かせて、タップで出す）。<button type="button" data-a="home">元の場所にもどす</button></p>' +
      "</details>";
    document.body.appendChild(bg); document.body.appendChild(box);
    el.ph = box.querySelector(".kqt-ph"); el.big = box.querySelector(".kqt-big"); el.bar = box.querySelector(".kqt-bar i"); el.dots = box.querySelector(".kqt-dots"); el.barW = box.querySelector(".kqt-bar");
    el.main = box.querySelector('[data-a="main"]'); el.reset = box.querySelector('[data-a="reset"]'); el.stop = box.querySelector('[data-a="stop"]');
    el.lock = box.querySelector(".kqt-lock"); el.today = box.querySelector(".kqt-today .n"); el.home = box.querySelector('[data-a="home"]');
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "close") return close();
      if (a === "main") { if (S.phase === "idle") start(); else if (S.run) pause(); else resume(); return; }
      if (a === "reset") return reset();
      if (a === "stop") return stop();
      if (a === "use") { setTOff(!tOff()); return; }
      if (a === "vis") { setHidden(!isHidden()); return draw(); }
      if (a === "link") { lsSet(LINK, linked() ? "0" : "1"); return draw(); }
      if (a === "snd") { lsSet(SND, sndOn() ? "0" : "1"); plan(); return draw(); }
      if (a === "home") { POS = null; try { localStorage.removeItem(POS_KEY); } catch (_) {} place(); return draw(); }
      var sg = b.parentNode.getAttribute("data-k");
      if (b.classList.contains("st")) return;   // ＋−は下の pointerdown で
      if (sg && b.getAttribute("data-v") === "c") {   // 「カスタム」：［−］分［＋］を出す（変えたらすぐ反映）
        var ci = box.querySelector('.kqt-cin[data-k="' + sg + '"]');
        cus[sg] = true; ci.hidden = false; draw();
        return;
      }
      if (sg) { var c2 = box.querySelector('.kqt-cin[data-k="' + sg + '"]'); if (c2) c2.hidden = true; cus[sg] = false; setOpt(sg, +b.getAttribute("data-v")); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });
    // ステッパー：押すたびに1段、おさえたままだと続けて変わる。範囲（1〜180分／1〜60分）からははみ出さない
    var rep = 0, repT = 0;
    function stepOnce(b) {
      var k = b.parentNode.getAttribute("data-k"), d = +b.getAttribute("data-d"), v = S[k];
      var st = k === "focus" && (d > 0 ? v >= 10 : v > 10) ? 5 : 1;
      v = d > 0 ? Math.floor(v / st) * st + st : Math.ceil(v / st) * st - st;
      setOpt(k, Math.max(1, Math.min(LIM[k], v)));
    }
    function repStop() { clearTimeout(repT); clearInterval(rep); rep = repT = 0; }
    box.addEventListener("pointerdown", function (e) {
      var b = e.target.closest(".st"); if (!b || b.disabled) return;
      e.preventDefault(); stepOnce(b); repStop();
      repT = setTimeout(function () { rep = setInterval(function () { stepOnce(b); }, 120); }, 450);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { box.addEventListener(t, repStop); });
    box.addEventListener("keydown", function (e) { var b = e.target.closest && e.target.closest(".st"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); stepOnce(b); } });
  }
  function bgmCheck() {
    var n = box.querySelector(".kqt-berr");
    var bad = !document.querySelector(".kqb") && window.__kqbErr;
    if (!bad) { if (n) n.remove(); return; }
    if (!n) { n = document.createElement("p"); n.className = "kqt-berr kqt-lock"; box.insertBefore(n, box.querySelector(".kqt-more")); }
    n.textContent = "BGM：" + window.__kqbErr + "（ページを読みこみ直すと直ることがあります）";
  }
  function open() { setTimeout(bgmCheck, 300); unlock(); bg.hidden = false; box.hidden = false; draw(); try { window.dispatchEvent(new CustomEvent("kqt-open")); } catch (_) {} try { el.main.focus({ preventScroll: true }); } catch (_) {} }
  function close() { bg.hidden = true; box.hidden = true; try { mT.focus({ preventScroll: true }); } catch (_) {} }

  function phaseText() {
    if (S.phase === "idle") return "待機中";
    var s = S.sets ? S.set + " / " + S.sets : S.set + "セット目";
    return (S.phase === "focus" ? "集中" : "休憩") + "　" + s + (S.run ? "" : "（一時停止）");
  }
  function draw() {
    if (!mini) return;
    var now = Date.now(), idle = S.phase === "idle", r = idle ? S.focus * 60000 : remain(now);
    // ミニ表示
    mini.classList.toggle("brk", S.phase === "break");
    mini.classList.toggle("paused", !idle && !S.run);
    // タイマーが止まっていて、BGMを使う時は、小さい表示がBGMの操作になる（音楽だけの人用）
    var B = window.KQBgm, music = idle && B && !B.state().off && (tOff() || B.playing());
    mini.querySelector(".ic").hidden = !idle;
    mini.querySelector(".dot").hidden = idle;
    var icn = music ? "m" : "t", ic = mini.querySelector(".ic");
    if (ic.getAttribute("data-s") !== icn) { ic.setAttribute("data-s", icn); ic.innerHTML = music ? IC_M : IC_T; }
    var tx = music ? "BGM" : idle ? "タイマー" : fmt(r);
    var tn = mini.querySelector(".tx"); if (tn.textContent !== tx) tn.textContent = tx;
    mT.setAttribute("aria-label", music ? "BGMの操作をひらく" : idle ? "勉強タイマーをひらく" : phaseText() + " 残り" + fmt(r) + "（タイマーをひらく）");
    mPP.hidden = idle && !music;
    var mb = mini.querySelector(".mb");
    mb.hidden = idle; if (!idle) mb.style.width = (Math.max(0, Math.min(1, r / durOf(S.phase))) * 100).toFixed(2) + "%";
    var on = music ? B.playing() : S.run, pp = on ? "p" : "r";
    if (mPP.getAttribute("data-s") !== pp) { mPP.setAttribute("data-s", pp); mPP.innerHTML = on ? IC_P : IC_R; }
    mPP.setAttribute("aria-label", music ? (on ? "BGMを止める" : "BGMを流す") : on ? "一時停止" : "再開");
    if (tab) tab.classList.toggle("on", !!(S.run || (B && B.playing())));   // しまっている時も、動いていれば色で分かる
    if (box.hidden) return;
    // パネル
    var to = tOff();
    box.querySelector(".kqt-tb").hidden = to;
    box.querySelector('[data-a="use"]').setAttribute("aria-checked", String(!to));
    box.classList.toggle("brk", S.phase === "break"); box.classList.toggle("idle", idle); box.classList.toggle("paused", !idle && !S.run);
    el.ph.textContent = phaseText();
    el.big.textContent = fmt(r);
    // 残りの割合（時間が減るとバーも減る）
    var frac = idle ? 1 : Math.max(0, Math.min(1, r / durOf(S.phase)));
    el.bar.style.width = (frac * 100).toFixed(2) + "%";
    el.barW.setAttribute("aria-valuenow", String(Math.round(frac * 100)));
    // セットの進み具合：●●○○（いま何セット目まで来たか）。ずっと の時は数字だけ
    var dk = idle ? "i" + S.sets : S.sets ? S.set + "/" + S.sets : "";
    if (el.dots.getAttribute("data-k") !== dk) {
      el.dots.setAttribute("data-k", dk);
      var n = S.sets, done = idle ? 0 : S.set, h = "";
      for (var i = 1; n && i <= n; i++) h += '<i class="' + (i <= done ? "on" : "") + '"></i>';
      el.dots.innerHTML = h; el.dots.hidden = !n;
    }
    el.main.textContent = idle ? "スタート" : S.run ? "一時停止" : "再開";
    el.reset.parentNode.hidden = idle;   // 待機中はリセット・終了を出さない
    box.querySelectorAll(".kqt-seg").forEach(function (sg) {
      var k = sg.getAttribute("data-k");
      var list = k === "focus" ? FOCUS : k === "brk" ? BRK : SETS, own = list.indexOf(S[k]) < 0 || !!cus[k];   // 「カスタム」を押したら、その値が 90分 などと同じでも「カスタム」側を選んだ表示に
      sg.querySelectorAll("button").forEach(function (b) {
        var c = b.getAttribute("data-v") === "c";
        b.setAttribute("aria-pressed", String(c ? own : !own && +b.getAttribute("data-v") === S[k])); b.disabled = !idle;
        if (c) b.textContent = "カスタム";
      });
      var ci = box.querySelector('.kqt-cin[data-k="' + k + '"]');
      if (ci) {
        if (!idle) ci.hidden = true; else if (own) ci.hidden = false;
        ci.querySelector("output").textContent = S[k] + "分";
        ci.querySelector('[data-d="-1"]').disabled = !idle || S[k] <= 1;
        ci.querySelector('[data-d="1"]').disabled = !idle || S[k] >= LIM[k];
      }
    });
    el.lock.hidden = idle;
    el.home.hidden = !POS;
    box.querySelector('[data-a="vis"]').setAttribute("aria-checked", String(!isHidden()));
    box.querySelector('[data-a="link"]').setAttribute("aria-checked", String(linked()));
    box.querySelector('[data-a="snd"]').setAttribute("aria-checked", String(sndOn()));
    var lg = jget(LOG, {})[ymd(now)] || [0, 0];
    // 今日の勉強時間（自動で数えた分・タイマーの集中も入っている）と、そのうちタイマーの分
    var all = 0; try { all = Math.floor((+(window.KQStats && KQStats.times ? KQStats.times() : jget("kq-time-v1", {}))[ymd(now)] || 0) / 60); } catch (_) {}
    all = Math.max(all, lg[1] || 0);
    el.today.textContent = all || lg[0] ? all + "分" + (lg[0] ? "（うちタイマー" + lg[1] + "分）" : "") : "まだありません";
  }

  /* ---------- どこに置くか ----------
     ・電卓ボタン（左下）がある時は、そのとなり
     ・下のタブバーが出ている時は、バーの上（重ならない）
     ・案内キャラが左下にいて電卓が右に行った時は、右側に */
  /* ---------- 好きな場所へ動かす（長めにおさえる or 少し動かしてから引っぱる）----------
     位置は画面の幅・高さに対する割合で端末に保存（kq-timer-pos）。どのページでも同じ場所 */
  var TOFF_KEY = "kq-timer-notimer";   // タイマーを使わない（音楽だけ）
  function tOff() { return lsGet(TOFF_KEY) === "1"; }
  function setTOff(v) { try { if (v) localStorage.setItem(TOFF_KEY, "1"); else localStorage.removeItem(TOFF_KEY); } catch (_) {} if (v && S.phase !== "idle") stop(); draw(); }
  var HIDE_KEY = "kq-timer-hide";
  function isHidden() { return lsGet(HIDE_KEY) === "1"; }
  function setHidden(h) { try { if (h) localStorage.setItem(HIDE_KEY, "1"); else localStorage.removeItem(HIDE_KEY); } catch (_) {} place(); meBox(); }
  var POS_KEY = "kq-timer-pos", POS = jget(POS_KEY, null), dragged = false, tapAt = 0;
  // 画面のはしにしまう（小さい表示を横にさっとはらう → はしに「›」だけ残る、タップで出す）
  var TUCK_KEY = "kq-timer-tuck", TUCK = jget(TUCK_KEY, null), tab = null;
  if (TUCK && !((TUCK.s === "l" || TUCK.s === "r") && TUCK.y >= 0 && TUCK.y <= 1)) TUCK = null;
  var CHEV = function (s) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (s === "l" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7") + '"/></svg>'; };
  function setTuck(side, r0) {
    if (side) { var r = r0 || mini.getBoundingClientRect(); TUCK = { s: side, y: Math.min(1, Math.max(0, (r.top + r.height / 2) / innerHeight)) }; }
    else TUCK = null;
    try { if (TUCK) localStorage.setItem(TUCK_KEY, JSON.stringify(TUCK)); else localStorage.removeItem(TUCK_KEY); } catch (_) {}
    place(); draw();
  }
  // なめらかに：しまう時は小さい表示がはしへすべって消え、「›」がはしから出てくる（0.2秒）
  var RM = function () { return matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
  function slide(el, tf, op, done) {
    if (RM()) { el.style.transition = ""; el.style.transform = ""; el.style.opacity = ""; done && done(); return; }
    el.style.transition = "transform .2s ease-out,opacity .2s ease-out";
    requestAnimationFrame(function () { el.style.transform = tf; el.style.opacity = op; });
    setTimeout(function () { done && done(); }, 210);
  }
  function tabIn() {
    if (!tab || tab.hidden || RM()) return;
    tab.style.transition = "none"; tab.style.transform = "translateX(" + (TUCK.s === "l" ? "-100%" : "100%") + ")";
    void tab.offsetWidth; slide(tab, "", "");
  }
  function tuckAnim(side) {
    var r = mini.getBoundingClientRect();
    var out = side === "l" ? -(r.right + 8) : (innerWidth - r.left + 8);
    slide(mini, "translateX(" + out + "px)", "0", function () {
      setTuck(side, r);
      mini.style.transition = "none"; mini.style.transform = ""; mini.style.opacity = "";
      tabIn();
    });
  }
  // 出す時：「›」のあった高さから、小さい表示がはしからすべり出てくる（指で引っぱると指についてくる）
  var SOFT = "cubic-bezier(.2,.8,.2,1)";
  function emerge(side, cy) {
    var vw = innerWidth;
    setTuck(null);                                   // まず表示（place）してから大きさを測る
    var w = mini.offsetWidth || 120, h = mini.offsetHeight || 44;
    var x = side === "l" ? 8 : vw - w - 8, y = Math.min(Math.max(8, cy - h / 2), innerHeight - h - 8);
    POS = { x: x / vw, y: y / innerHeight }; clampPos();
    mini.style.transition = "none"; mini.style.opacity = "";
    return { off: side === "l" ? -(w + 8) : (w + 8), y: y, h: h };
  }
  function savePos() { try { localStorage.setItem(POS_KEY, JSON.stringify(POS)); } catch (_) {} }
  function unTuck() {
    if (!TUCK) return;
    var s = TUCK.s, tr = tab.getBoundingClientRect(), m = emerge(s, tr.top + tr.height / 2);
    savePos();
    if (RM() || mini.hidden) { mini.style.transform = ""; return; }
    mini.style.transform = "translateX(" + m.off + "px)"; void mini.offsetWidth;
    mini.style.transition = "transform .3s " + SOFT; mini.style.transform = "";
    setTimeout(function () { mini.style.transition = ""; }, 320);
  }
  // 「›」：上下にドラッグで移動、内側へ引っぱると小さい表示が指についてくる、タップで出す
  var tabDrag = false;
  function tabMove() {
    var t = null, pull = null;
    tab.addEventListener("pointerdown", function (e) { if (e.button) return; var r = tab.getBoundingClientRect(); t = { id: e.pointerId, sx: e.clientX, sy: e.clientY, oy: r.top, cy: r.top + r.height / 2, on: false }; tabDrag = false; });
    addEventListener("pointermove", function (e) {
      if (pull && e.pointerId === pull.id) {
        e.preventDefault();
        var dx = (e.clientX - pull.sx) * pull.dir, dy = e.clientY - pull.sy;
        var tx = pull.dir > 0 ? Math.min(0, pull.off + dx) : Math.max(0, pull.off - dx);
        mini.style.transform = "translateX(" + tx + "px)";
        mini.style.top = Math.min(Math.max(8, pull.y + dy), innerHeight - pull.h - 8) + "px";
        pull.v.push([e.timeStamp || Date.now(), dx]); if (pull.v.length > 6) pull.v.shift();
        return;
      }
      if (!t || e.pointerId !== t.id) return;
      var dir = TUCK && TUCK.s === "r" ? -1 : 1;
      var dy = e.clientY - t.sy, dx = (e.clientX - t.sx) * dir;
      if (!t.on && dx > 6 && dx > Math.abs(dy)) {          // 内側へ引っぱり始めた
        e.preventDefault(); tabDrag = true;
        var side = TUCK.s, m = emerge(side, t.cy);
        pull = { id: t.id, sx: t.sx, sy: t.sy, dir: dir, side: side, off: m.off, y: m.y, h: m.h, v: [] };   // off：左はマイナス、右はプラス
        mini.style.transform = "translateX(" + (side === "l" ? Math.min(0, m.off + dx) : Math.max(0, m.off - dx)) + "px)";
        t = null; return;
      }
      if (!t.on && Math.abs(dy) < 6) return;
      t.on = true; tabDrag = true; e.preventDefault();
      var y = Math.min(Math.max(8, t.oy + dy), innerHeight - 64);
      tab.style.top = y + "px";
      TUCK.y = (y + 28) / innerHeight;
    }, { passive: false });
    function up(e) {
      if (pull && (!e || e.pointerId === pull.id)) {
        var p = pull; pull = null; setTimeout(function () { tabDrag = false; }, 300);
        var cur = new DOMMatrix(getComputedStyle(mini).transform).m41, a = p.v[0], z = p.v[p.v.length - 1], v = 0;
        if (a && z && z[0] - a[0] > 0) v = (z[1] - a[1]) / (z[0] - a[0]);
        if (z && (e && e.timeStamp || Date.now()) - z[0] > 80) v = 0;
        var shown = 1 - Math.abs(cur) / Math.abs(p.off);
        var r = mini.getBoundingClientRect();
        POS = { x: POS.x, y: r.top / innerHeight };
        if (RM()) { mini.style.transform = ""; savePos(); return; }
        if (shown > 0.45 || v > 0.3) {                      // 出す
          savePos();
          mini.style.transition = "transform .24s " + SOFT; mini.style.transform = "";
          setTimeout(function () { mini.style.transition = ""; }, 260);
        } else {                                            // もどす
          mini.style.transition = "transform .2s " + SOFT; mini.style.transform = "translateX(" + p.off + "px)";
          setTimeout(function () {
            setTuck(p.side, r);
            mini.style.transition = "none"; mini.style.transform = "";
            try { POS = jget(POS_KEY, null); } catch (_) {}
            tabIn();
          }, 210);
        }
        return;
      }
      if (t && t.on) { try { localStorage.setItem(TUCK_KEY, JSON.stringify(TUCK)); } catch (_) {} setTimeout(function () { tabDrag = false; }, 50); }
      t = null;
    }
    addEventListener("pointerup", up); addEventListener("pointercancel", up);
    tab.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
  }
  if (POS && !(POS.x >= 0 && POS.y >= 0)) POS = null;
  function clampPos() {
    var w = mini.offsetWidth, h = mini.offsetHeight, vw = innerWidth, vh = innerHeight;
    var x = Math.min(Math.max(8, POS.x * vw), vw - w - 8), y = Math.min(Math.max(8, POS.y * vh), vh - h - 8);
    mini.style.left = x + "px"; mini.style.top = y + "px"; mini.style.right = "auto"; mini.style.bottom = "auto";
  }
  function drag() {
    // YouTube の小窓のように：さわった瞬間から指にくっついて動く → はなした勢いでそのまま止まる／はしへすべってしまう
    var st = null, EASE = "cubic-bezier(.2,.8,.2,1)";
    mini.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      var r = mini.getBoundingClientRect();
      st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, on: false, v: [], t: Date.now(), lx: e.clientX, ly: e.clientY,
        el: e.target.closest && e.target.closest(".t,.pp"), sl: mini.style.left, stp: mini.style.top, sr: mini.style.right, sb: mini.style.bottom };
      dragged = false;
      mini.style.transition = "none";
    });
    addEventListener("pointermove", function (e) {
      if (!st || e.pointerId !== st.id) return;
      st.lx = e.clientX; st.ly = e.clientY;
      if (!st.on && Math.abs(e.clientX - st.sx) + Math.abs(e.clientY - st.sy) < 10) return;
      if (!st.on) { st.on = true; dragged = true; mini.classList.add("drag"); try { mini.setPointerCapture(st.id); } catch (_) {} }
      e.preventDefault();
      var x = e.clientX - st.dx, y = Math.min(Math.max(8, e.clientY - st.dy), innerHeight - st.h - 8);
      mini.style.left = x + "px"; mini.style.top = y + "px"; mini.style.right = "auto"; mini.style.bottom = "auto";
      st.v.push([e.timeStamp || Date.now(), x, y]); if (st.v.length > 6) st.v.shift();
    }, { passive: false });
    function end(e) {
      if (!st || (e && e.pointerId !== st.id)) return;
      var s = st; st = null;
      // タップは click を待たずに、ここで自分で動かす（2026-12-31 りょうさん「押しても反応しない時がある」）
      //  ・指が少しずれた（iPad でよくある）→ 動かしたと判定されて click が捨てられていた
      //  ・ボタンのふち（小さい表示の余白）を押した → どのボタンにも当たらず何も起きなかった
      //  ・iPhone/iPad が途中で pointercancel を出した → click が来なかった
      var ex = e && e.clientX != null && e.type === "pointerup" ? e.clientX : s.lx, ey = e && e.clientY != null && e.type === "pointerup" ? e.clientY : s.ly;
      if (Math.abs(ex - s.sx) + Math.abs(ey - s.sy) < 24 && Date.now() - s.t < 800) {
        if (s.on) { mini.classList.remove("drag"); mini.style.left = s.sl; mini.style.top = s.stp; mini.style.right = s.sr; mini.style.bottom = s.sb; }
        mini.style.transition = "";
        dragged = false;
        var b = s.el && !s.el.hidden ? s.el : mT;
        if (b && b.onclick) {
          b.onclick(); tapAt = Date.now();
          // このあと来る click（開いたパネルの下じき・同じボタン）で2回目が動かないように1回だけ止める
          var eat = function (ev) { removeEventListener("click", eat, true); if (Date.now() - tapAt < 700) { ev.stopPropagation(); ev.preventDefault(); } };
          addEventListener("click", eat, true); setTimeout(function () { removeEventListener("click", eat, true); }, 750);
        }
        return;
      }
      if (!s.on) { mini.style.transition = ""; return; }
      mini.classList.remove("drag");
      setTimeout(function () { dragged = false; }, 300);
      var r = mini.getBoundingClientRect(), vx = 0, vy = 0, a = s.v[0], z = s.v[s.v.length - 1];
      if (a && z && z[0] - a[0] > 0) { vx = (z[1] - a[1]) / (z[0] - a[0]); vy = (z[2] - a[2]) / (z[0] - a[0]); }   // px/ms
      if (z && (e && e.timeStamp || Date.now()) - z[0] > 80) { vx = 0; vy = 0; }   // 止めてからはなした時は勢いなし
      var px = r.left + vx * 180, py = r.top + vy * 180, cx = px + r.width / 2, vw = innerWidth;
      // はしにかかった・はしへ向けてはじいた → しまう
      var side = (cx < vw * 0.12 || r.left < -r.width * 0.35 || vx < -0.9) ? "l" : (cx > vw * 0.88 || r.right > vw + r.width * 0.35 || vx > 0.9) ? "r" : null;
      if (side) { flingTuck(side, r, vx); return; }
      var w = r.width, h = r.height;
      var tx = Math.min(Math.max(8, px), vw - w - 8), ty = Math.min(Math.max(8, py), innerHeight - h - 8);
      POS = { x: tx / vw, y: ty / innerHeight };
      try { localStorage.setItem(POS_KEY, JSON.stringify(POS)); } catch (_) {}
      if (RM()) { mini.style.transition = ""; clampPos(); return; }
      mini.style.transition = "left .24s " + EASE + ",top .24s " + EASE;
      mini.style.left = tx + "px"; mini.style.top = ty + "px";
      setTimeout(function () { mini.style.transition = ""; }, 260);
    }
    function flingTuck(side, r, vx) {
      var out = side === "l" ? -r.width - 8 : innerWidth + 8;
      var dist = Math.abs(out - r.left), sp = Math.max(Math.abs(vx), 1.2);   // 勢いのまま（最低でも少し速めに）
      var t = Math.min(0.26, Math.max(0.12, dist / sp / 1000));
      var after = function () {
        setTuck(side, r);
        mini.style.transition = "none"; mini.style.transform = ""; mini.style.opacity = "";
        if (POS) clampPos(); else { mini.style.left = ""; mini.style.top = ""; mini.style.right = ""; mini.style.bottom = ""; }
        tabIn();
      };
      if (RM()) { after(); return; }
      mini.style.transition = "left " + t + "s cubic-bezier(.3,.6,.4,1)";
      mini.style.left = out + "px";
      setTimeout(after, t * 1000 + 20);
    }
    addEventListener("pointerup", end); addEventListener("pointercancel", end);
    mini.addEventListener("touchmove", function (e) { if (st) e.preventDefault(); }, { passive: false });
    mini.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    addEventListener("resize", function () { if (POS) clampPos(); });
  }
  function place() {
    if (!mini) return;
    document.documentElement.classList.toggle("kqt-on", !isHidden());
    if (tab) {
      var calcOpen = !!document.querySelector(".kqc:not([hidden])");
      tab.hidden = !TUCK || isHidden() || calcOpen;
      if (TUCK) {
        tab.className = "kqt-tab " + TUCK.s; tab.innerHTML = CHEV(TUCK.s);
        tab.style.top = Math.min(Math.max(8, TUCK.y * innerHeight - 28), innerHeight - 64) + "px";
        mini.hidden = true;
        return;
      }
    }
    if (POS) {
      mini.classList.remove("r", "lift"); document.documentElement.classList.remove("kqt-lift");
      clampPos();
      mini.hidden = isHidden() || !!document.querySelector(".kqc:not([hidden])");
      return;
    }
    mini.style.top = ""; mini.style.bottom = "";
    var calc = document.querySelector(".kqc-fab:not([hidden])");
    var bar = document.querySelector(".kt:not([hidden])");
    var g = document.querySelector(".kqg:not([hidden])");
    var right = !!(g && g.classList.contains("kqg-l") && !g.classList.contains("kqg-t"));
    mini.classList.toggle("r", right);
    var lift = !!bar;
    mini.classList.toggle("lift", lift);
    document.documentElement.classList.toggle("kqt-lift", lift);
    var off = calc ? "calc(68px + env(safe-area-inset-" + (right ? "right" : "left") + "))" : "";
    mini.style.left = !right && off ? "max(68px," + off + ")" : "";
    mini.style.right = right && off ? "max(68px," + off + ")" : "";
    mini.hidden = isHidden() || !!document.querySelector(".kqc:not([hidden])");   // 「かくす」にした時・電卓をひらいている間はかくす
  }

  /* ---------- 「その他」（トップページ）に入口：ひらく・小さい表示を出す/消す ---------- */
  var me = null;
  function meBox() {
    var anchor = document.getElementById("calc-box");
    if (!anchor) return;
    if (!me) {
      me = document.createElement("div"); me.className = "panel"; me.id = "kqt-me";
      me.innerHTML = '<h2>勉強タイマー・BGM</h2><p class="note"></p>' +
        '<div class="row-btns"><button class="btn" type="button" data-a="open">ひらく</button><button class="btn" type="button" data-a="vis"></button></div>';
      anchor.parentNode.insertBefore(me, anchor);
      me.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        if (b.getAttribute("data-a") === "open") open(); else setHidden(!isHidden());
      });
    }
    var h = isHidden();
    me.querySelector(".note").textContent = h ? "いまは小さい表示を消しています（タイマーとBGMは動いたまま）。「小さい表示を出す」でまた出ます。" :
      "画面の左下に小さい表示（残り時間・一時停止）が出ます。指で動かすと、好きな場所に置けます。";
    me.querySelector('[data-a="vis"]').textContent = h ? "小さい表示を出す" : "小さい表示を消す";
  }

  function tick() { step(); draw(); }
  function init() {
    if (inited || !document.body) return;
    inited = true;
    build();
    document.documentElement.classList.add("kqt-on");
    step(); place(); draw(); meBox();
    setInterval(tick, 500);
    new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true, subtree: false });
    var n = 0, t = setInterval(function () { place(); if (++n > 12) clearInterval(t); }, 500);
    document.addEventListener("click", function () { setTimeout(place, 50); }, true);
    // 戻ってきた時：すぐ正しい残り時間に
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { step(); draw(); plan(); } });
    addEventListener("pageshow", function () { step(); draw(); });
    // ほかのタブ・ページで操作した時
    addEventListener("storage", function (e) { if (e.key === HIDE_KEY) { place(); meBox(); } if (e.key === KEY) { S = Object.assign(def(), jget(KEY, {})); plan(); draw(); } });
    // 音の許可はさわった時にしかもらえないので、最初のタップで準備して、次の合図を予約
    addEventListener("pointerdown", function () { if (!needSound()) return; var c = ctx(); if (!c) return; if (c.state !== "running") { try { c.resume().then(plan); } catch (_) {} } else if (!sched) plan(); }, { capture: true, passive: true });
  }

  window.KQTimer = {
    state: function () { return JSON.parse(JSON.stringify(S)); },
    start: start, pause: pause, resume: resume, reset: reset, stop: stop, open: function () { open(); },
    panel: function () { return box; },
    _step: step, _bell: bell
  };
  // BGM（shared/bgm.js）… パネルの下に曲の欄を足す
  (function () {
    // 自分（shared/timer.js）の場所から bgm.js を探す。currentScript が取れないブラウザでも同じ場所になるように
    var me = document.currentScript || document.querySelector('script[src*="shared/timer.js"]'), sc = document.createElement("script");
    var base = me && me.src ? me.src : new URL("shared/timer.js", document.querySelector('script[src*="shared/update.js"]') ? document.querySelector('script[src*="shared/update.js"]').src.replace(/shared\/update\.js.*$/, "") : location.href).href;
    sc.src = new URL("bgm.js", base).href; sc.async = true;
    sc.onerror = function () { window.__kqbErr = "BGMのファイルを読みこめませんでした"; };
    (document.head || document.documentElement).appendChild(sc);
    addEventListener("error", function (e) { if (e && e.filename && /bgm\.js/.test(e.filename)) window.__kqbErr = String(e.message || "error"); });
  })();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
