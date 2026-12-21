/* 育成＋塔ゲーム：ホーム（index.html）に出すもの（shared/game.js が読む）
 *  ・ホームのカード（今日のまとめ・レベル・進化前のシルエット・苦手なボスのお知らせ）
 *  ・はじめる時の「卵をえらぶ」（3タイプの卵。割れるまで中身はひみつ）
 *  ・「その他」の設定（名前・卵を選び直したい！・ゲームをしまう）
 */
(function () {
  var G = window.KQGame; if (!G || window.KQGameHome) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = G.esc, R = G.ROOT;

  var css = document.createElement("style");
  css.textContent =
    ".gm-card{display:block;text-decoration:none;color:inherit;padding:12px 16px}" +
    ".gm-card .t{display:flex;gap:12px;align-items:center}" +
    ".gm-card .me{width:60px;height:70px;object-fit:contain;flex:none}" +
    ".gm-card .bd{flex:1;min-width:0}" +
    ".gm-card .h{display:flex;align-items:baseline;gap:8px}" +
    ".gm-card .h b{font-family:var(--f-disp);font-size:15px}.gm-card .h small{font-size:12px;color:var(--sub)}" +
    ".gm-card .h .lv{margin-left:auto;font-family:var(--f-disp);font-size:20px;font-variant-numeric:tabular-nums}" +
    ".gm-card .bar{display:block;height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin:4px 0 6px}" +
    ".gm-card .bar i{display:block;height:100%;background:var(--accent)}" +
    ".gm-card .l1{display:block;font-size:13px}.gm-card .l1 b{font-size:16px}" +
    ".gm-card .l2{display:block;font-size:12px;color:var(--sub)}" +
    ".gm-card .tz{display:grid;justify-items:center;width:48px;flex:none}" +
    ".gm-card .tz img{width:40px;height:48px;object-fit:contain;filter:brightness(0);opacity:.55}" +
    ".gm-card .tz .q{display:grid;place-items:center;width:40px;height:48px;font:700 26px/1 var(--f-disp);color:var(--sub);opacity:.55}" +
    ".gm-card .tz span{font-size:10.5px;color:var(--sub);line-height:1.2;text-align:center}" +
    ".gm-card .al{display:flex;align-items:center;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-size:12.5px;line-height:1.5}" +
    ".gm-card .qs{display:block;margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-size:12.5px;color:inherit;text-decoration:none}" +
    ".gm-card .qs.qg{display:flex;align-items:center;justify-content:space-between}.gm-card .qh small{color:var(--sub)}" +
    ".gm-card .qz{display:flex;gap:8px;margin-top:8px}.gm-card .qz button{flex:1;border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:14px;padding:4px;font:inherit;font-size:13px;cursor:pointer}.gm-card .qz button.on{border-color:var(--accent);color:var(--accent);font-weight:700}" +
    ".gm-card .qb{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px;margin-top:8px}" +
    ".gm-card .qb button{border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:14px;padding:8px 4px;font:inherit;cursor:pointer;min-width:0}" +
    ".gm-card .qb b{display:block;font-size:13px}.gm-card .qb small{display:block;font-size:10.5px;color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".gm-card .al img{width:22px;height:22px;object-fit:contain;flex:none}" +
    ".gm-card .go{font-size:22px;color:var(--sub)}" +
    ".gm-card a.t{text-decoration:none;color:inherit}" +
    ".gm-card .pt{display:flex;gap:8px;margin-top:4px}.gm-card .pm{display:flex;align-items:center;gap:4px;font-size:11px;color:var(--sub)}.gm-card .pm img{width:26px;height:30px;object-fit:contain}" +
    ".gm-card .eggb{width:100%;margin-top:8px}" +
    ".gm-pick{position:fixed;inset:0;background:rgba(10,16,26,.45);display:flex;align-items:flex-end;justify-content:center;z-index:2147483000}" +
    ".gm-pick .in{background:var(--sheet);width:100%;max-width:640px;border-radius:14px 14px 0 0;padding:16px;max-height:92vh;overflow:auto}" +
    ".gm-pick h3{font-family:var(--f-disp);font-size:17px;margin:0}" +
    ".gm-pick p{font-size:13px;color:var(--sub);margin:4px 0 10px}" +
    ".gm-eggs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}" +
    ".gm-eggs button{border:1px solid var(--line);border-radius:14px;background:var(--sheet);color:var(--ink);padding:10px 4px;font:inherit;cursor:pointer}" +
    ".gm-eggs button[aria-pressed=true]{border:2px solid var(--accent);padding:9px 3px}" +
    ".gm-eggs .eg{display:flex;justify-content:center;align-items:flex-end;gap:4px}" +
    ".gm-eggs .eg img{height:56px}" +
    ".gm-eggs .q{width:36px;height:42px;border-radius:50% 50% 45% 45%;background:var(--line);color:var(--sub);display:grid;place-items:center;font:700 18px/1 var(--f-disp)}" +
    ".gm-eggs b{display:block;font-size:14px;margin-top:4px}" +
    ".gm-pick label{display:block;margin-top:10px;font-size:13px}" +
    ".gm-pick input{display:block;width:100%;margin-top:4px;font:inherit;font-size:16px;padding:8px 10px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink)}" +
    ".gm-pick .ok{width:100%;margin-top:10px}" +
    ".gm-pick .no{display:block;margin:8px auto 0;background:none;border:0;color:var(--sub);font:inherit;font-size:13px;cursor:pointer}" +
    ".gm-pick .warn{color:var(--ng)}" +
    ".gm-bye .in{text-align:center;animation:gmIn .2s ease-out}.gm-bye p{text-align:left}" +
    ".bye-ims{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}.bye-ims img{width:64px;height:72px;object-fit:contain}" +
    "@keyframes gmIn{from{opacity:0;transform:translateY(8px)}}" +
    ".gm-back{margin-top:16px;border-top:1px solid var(--line);padding-top:10px}.gm-back h4{font-family:var(--f-disp);font-size:14px;margin:0 0 4px}" +
    ".gm-back .ls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}" +
    ".gm-back button{border:1px solid var(--line);border-radius:14px;background:var(--sheet);color:var(--ink);padding:8px 4px;font:inherit;font-size:12px;cursor:pointer;min-width:0}" +
    ".gm-back button img{display:block;width:48px;height:54px;object-fit:contain;margin:0 auto}";
  document.head.appendChild(css);

  /* ---------- カード ---------- */
  var card = null;
  function qSize() { var n = 10; try { n = +localStorage.getItem("kq-game-qsize") || 10; } catch (e) {} return G.QSIZES.indexOf(n) >= 0 ? n : 10; }
  function paint() {
    var st = G.state, w = $("#gm-on");
    if (!st) { if (card) { card.remove(); card = null; } if (w) w.hidden = !!box; return; }
    if (w) w.hidden = true;
    var today = $('[data-blk="today"]'); if (!today) return;   // 塔のページでは卵えらびだけ使う
    if (!card) {
      card = document.createElement("div"); card.className = "blk panel gm-card"; card.setAttribute("data-blk", "game"); today.after(card);
      card.addEventListener("click", function (e) {
        if (e.target.closest("[data-egg]")) { e.preventDefault(); pick({ hatch: true }); return; }
        var z = e.target.closest("[data-qn]"); if (z) { e.preventDefault(); try { localStorage.setItem("kq-game-qsize", z.getAttribute("data-qn")); } catch (x) {} paint(); return; }
        var q = e.target.closest("[data-qk]"); if (q) { e.preventDefault(); var h = G.questPick(q.getAttribute("data-qk"), qSize()); if (h) location.href = h; }
      });
    }
    var ms = G.party(st), m = ms[0], i = G.info(m), d = st.d[G.ymd()] || { q: 0, c: 0, x: 0, f0: st.fl, f1: st.fl, b: [], tx: 0 };
    var up = d.f1 - d.f0, t = (window.KQStats && KQStats.times) ? Math.floor((+KQStats.times()[G.ymd()] || 0) / 60) : 0;
    var line1 = d.q ? "今日 <b class=\"num\">" + up + "</b>階・<b class=\"num\">+" + d.x + "</b> EXP・いま" + st.fl + "階" : "いま" + st.fl + "階。問題を解くと育って、塔をのぼります";
    var line2 = (t ? "今日の勉強 " + t + "分・" : "") + "あと約" + G.qsFor(st, i.toNext) + "問でLvアップ";
    var ev = "", evs = Array.isArray(d.evo) ? d.evo : [];
    if (evs.length) { var e0 = evs[evs.length - 1], em = G.monOf(st, e0[0]); ev = "🎉 " + (em ? em.name : "") + (e0[1] === 1 ? "が生まれた！" : "が" + G.STAGE[e0[1]] + "に進化した！"); }
    else if (d.b && d.b.length) ev = "ボス " + (G.bossByK(d.b[d.b.length - 1]) || {}).n + " を倒した！";
    // 進化のシルエット予告（あと何問くらいか）。タマゴは何が生まれるか分からないので「？」
    var tz = i.nextEvo ? '<span class="tz">' + (i.teaseStage ? '<img src="' + G.charImg(m, i.teaseStage) + '" alt="">' : '<b class="q">？</b>') + "<span>" + (i.stage ? "進化" : "ふ化") + "まで<br>あとLv" + (i.nextEvo - i.lv) + "・約" + G.qsFor(st, i.toEvo) + "問</span></span>" : '<span class="go">›</span>';
    var al = G.bossAlert(st), alH = "";
    if (al) alH = '<span class="al"><img src="' + G.img(al.boss.k) + '" alt=""><span>' + (al.left ? "あと" + al.left + "階で" : "いま") + (al.weak ? "苦手な" : "") + "<b>" + esc(al.boss.s) + "</b>のボス（" + al.floor + "階）。" +
      (al.left ? esc(al.boss.s) + "を正解すると特効がたまって、ボスのHPを先に削れる（いま " + al.chg * 5 + "%・最大50%）" : esc(al.boss.s) + "の問題でダメージ2倍") + "</span></span>";
    var sub = ms.slice(1).map(function (x) { return '<span class="pm"><img src="' + G.charImg(x) + '" alt=""><small>Lv' + G.lvOf(x.exp) + "</small></span>"; }).join("");
    // 日替わりクエスト
    var qs = G.quest(st), qH = "";
    if (!qs) qH = '<div class="qs"><span class="qh">今日の小さな目標 <small>数と種類を自分で選ぶ・できなくても次の日に続きから</small></span><span class="qz">' +
      G.QSIZES.map(function (n) { return '<button type="button" data-qn="' + n + '"' + (n === qSize() ? ' class="on"' : "") + ">" + n + "問</button>"; }).join("") + '</span><span class="qb">' +
      G.questOpts(st).map(function (o) { return '<button type="button" data-qk="' + o.k + '"><b>' + o.n + "</b><small>" + esc(o.sub) + "</small></button>"; }).join("") + "</span></div>";
    else if (qs.done) qH = '<div class="qs"><span class="qh">✓ 今日のクエスト達成！ <small>+' + qs.x + " EXP" + (qs.k === "mock" ? "（模試）" : "") + "</small></span></div>";
    else qH = '<a class="qs qg" href="' + qs.href + '"><span class="qh">今日のクエスト：' + (qs.k === "mock" ? "模試" : { weak: "苦手", rand: "ランダム", good: "得意" }[qs.k] || "") + (qs.f ? "（" + esc(qs.f) + "）" : "") + ' <b class="num">' + qs.n + "</b>/" + qs.N + '</span><span class="go">›</span></a>';
    var egg = st.eggs > 0 ? '<button type="button" class="btn primary eggb" data-egg>🥚 新しい卵をもらった！ タイプをえらんで割る</button>' : "";
    card.innerHTML = '<a class="t" href="game/"><img class="me" src="' + G.charImg(m) + '" alt=""><span class="bd"><span class="h"><b>' + esc(m.name) + "</b><small>" + (G.badge(st) ? esc(G.badge(st)) : G.STAGE[i.stage]) + '</small><span class="lv">Lv ' + i.lv + '</span></span>' +
      '<span class="bar"><i style="width:' + Math.round(i.pct * 100) + '%"></i></span><span class="l1">' + line1 + '</span><span class="l2">' + (ev ? "<b>" + esc(ev) + "</b> " : "") + line2 + "</span>" + (sub ? '<span class="pt">' + sub + "</span>" : "") + "</span>" + tz + "</a>" + alH + qH + egg;
  }

  /* ---------- 卵をえらぶ ---------- */
  var box = null;
  function pick(opt) {
    if (box) return;
    opt = opt || {}; var again = opt.again, hatchMode = opt.hatch;
    var types = Object.keys(G.TYPES), sel = types[0];
    box = document.createElement("div"); box.className = "gm-pick"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.innerHTML = '<div class="in"><h3>' + (hatchMode ? "新しい卵のタイプをえらぶ" : again ? "卵を選び直す" : "育てる卵をえらぶ") + "</h3>" +
      "<p>" + (hatchMode ? "生まれた子は図鑑に入ります。パーティが3体より少なければ、そのまま塔へ連れていきます。" : "タマゴからスタート。正解するほど育って、塔をのぼります。") + "どの子が生まれるかは、割れてからのお楽しみ。" + (hatchMode ? "" : ' <a href="' + R + 'game/rules.html" style="color:var(--accent)">あそびかた</a>') + "</p>" +
      '<div class="gm-eggs">' + types.map(function (k) {
        var t = G.TYPES[k];
        return '<button type="button" data-t="' + k + '" aria-pressed="' + (k === sel) + '"><span class="eg"><img src="' + R + "game/img/" + t.egg + '.webp" alt=""><span class="q">？</span></span><b>' + esc(t.n) + "</b></button>";
      }).join("") + "</div>" +
      '<label>名前<input maxlength="12" placeholder="わたしの子" value=""></label>' +
      '<button class="btn primary ok" type="button">' + (hatchMode ? "この卵を割る" : "この卵ではじめる") + '</button>' +
      (hatchMode ? backList() : "") +
      '<button class="no" type="button">' + (again || hatchMode ? "あとで" : "やめておく") + "</button></div>";
    document.body.appendChild(box);
    box.querySelector(".gm-eggs").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; sel = b.getAttribute("data-t");
      box.querySelectorAll(".gm-eggs button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
    });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-back]"); if (!b) return;
      var m = G.bringBack(b.getAttribute("data-back")); close(); paint();
      if (m) toast("おかえり、" + m.name + "！");
    });
    box.querySelector(".ok").addEventListener("click", function () {
      var nm = box.querySelector("input").value.trim();
      if (hatchMode) G.hatch(sel, nm); else G.start(sel, nm);
      close(); paint();
    });
    box.querySelector(".no").addEventListener("click", function () {
      close();
      if (!G.state) { try { localStorage.setItem("kq-game-on", "0"); } catch (e) {} var w = $("#gm-on"); if (w) w.hidden = false; }
    });
  }
  function close() { if (box) { box.remove(); box = null; } try { sessionStorage.removeItem("kq-game-pick"); } catch (e) {} }

  // 思い出アルバムの子（卵の代わりにつれもどせる）
  function backList() {
    var a = G.album(); if (!a.length) return "";
    return '<div class="gm-back"><h4>思い出アルバムからつれもどす</h4><p>卵を割る代わりに、前に育てた子をそのときのLvで呼びもどせます。</p><div class="ls">' +
      a.slice().reverse().map(function (x) { return '<button type="button" data-back="' + esc(x.id) + '"><img src="' + G.charImg(x) + '" alt="">' + esc(x.name) + "<br>Lv " + G.lvOf(x.exp) + "</button>"; }).join("") + "</div></div>";
  }
  function toast(t) {
    var d = document.createElement("div"); d.textContent = t; d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:var(--ink);color:var(--sheet);padding:8px 16px;border-radius:14px;font-size:14px;z-index:2147483001";
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600);
  }

  /* ---------- 「また会えるよ！」（選び直したあと1回だけ） ---------- */
  function bye(ms, next) {
    if (!ms.length) { next(); return; }
    var b = document.createElement("div"); b.className = "gm-pick gm-bye"; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true");
    b.innerHTML = '<div class="in"><div class="bye-ims">' + ms.slice(0, 6).map(function (m) { return '<img src="' + G.charImg(m) + '" alt="">'; }).join("") + "</div><h3>また会えるよ！</h3><p>" +
      esc(ms.map(function (m) { return m.name; }).join("・")) + "は、塔のふもとの村でのんびり待っています。図鑑の「思い出アルバム」で、いつでも会えます。新しい卵をもらったら、つれもどすこともできます。</p>" +
      '<button class="btn primary ok" type="button">またね！ 新しい卵をえらぶ</button></div>';
    document.body.appendChild(b);
    b.querySelector(".ok").addEventListener("click", function () { b.remove(); next(); });
  }

  /* ---------- 確認のまど ---------- */
  function ask(title, body, okLabel, fn) {
    var b = document.createElement("div"); b.className = "gm-pick"; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true");
    b.innerHTML = '<div class="in"><h3>' + esc(title) + "</h3><p>" + body + '</p><button class="btn primary ok" type="button">' + esc(okLabel) + '</button><button class="no" type="button">やめる</button></div>';
    document.body.appendChild(b);
    b.querySelector(".ok").addEventListener("click", function () { b.remove(); fn(); });
    b.querySelector(".no").addEventListener("click", function () { b.remove(); });
  }

  /* ---------- バックアップ ---------- */
  function showCode(code) {
    var b = document.createElement("div"); b.className = "gm-pick"; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true");
    b.innerHTML = '<div class="in"><h3>バックアップの文字</h3><p>下の文字を全部コピーして、メモなどにとっておいてください。</p><textarea readonly rows="5" style="width:100%;font-size:12px;border:1px solid var(--line);border-radius:14px;padding:8px;background:var(--paper);color:var(--ink)">' + esc(code) + '</textarea><button class="no" type="button">とじる</button></div>';
    document.body.appendChild(b); var ta = b.querySelector("textarea"); ta.focus(); ta.select();
    b.querySelector(".no").addEventListener("click", function () { b.remove(); });
  }
  function askCode() {
    var b = document.createElement("div"); b.className = "gm-pick"; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true");
    b.innerHTML = '<div class="in"><h3>バックアップから戻す</h3><p>とっておいた「KQG1:」から始まる文字を貼ってください。今のゲームの記録は、この文字の記録に入れかわります（問題の成績・勉強時間はそのまま）。</p><textarea rows="5" placeholder="KQG1:…" style="width:100%;font-size:16px;border:1px solid var(--line);border-radius:14px;padding:8px;background:var(--paper);color:var(--ink)"></textarea><p class="warn" hidden>読みこめませんでした。文字が全部入っているか確かめてください。</p><button class="btn primary ok" type="button">戻す</button><button class="no" type="button">やめる</button></div>';
    document.body.appendChild(b);
    b.querySelector(".ok").addEventListener("click", function () { if (G.fromCode(b.querySelector("textarea").value)) { b.remove(); toast("戻しました"); } else b.querySelector(".warn").hidden = false; });
    b.querySelector(".no").addEventListener("click", function () { b.remove(); });
  }

  /* ---------- 「その他」の設定 ---------- */
  var mp = null, mpc = null; /* 中身は mpc にだけ書く（見出しと「たたむ」しくみはそのまま） */
  function meBox() {
    var anchor = document.getElementById("calc-box"); if (!anchor) return;
    if (!mp) {
      mp = document.createElement("div"); mp.className = "panel"; mp.id = "gm-me";
      mp.innerHTML = "<h2>育成と塔ゲーム</h2><div></div>"; mpc = mp.lastChild;
      anchor.parentNode.insertBefore(mp, anchor);
      mp.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "name") { var v = mp.querySelector("input").value; G.setName(v); b.textContent = "変えました"; setTimeout(meBox, 1200); }
        if (a === "reset") {
          var nm = G.state ? G.state.mons.filter(function (m) { return G.stageOf(m) > 0; }).map(function (m) { return esc(m.name); }) : [];
          ask("卵を選び直す？", (nm.length ? "<b>" + nm.join("・") + "</b>は、塔のふもとの村で待っています。図鑑の「思い出アルバム」で、いつでも会えます。<br>" : "") + "塔は1階から、新しい卵でスタートします。問題の成績・苦手リスト・勉強時間は消えません。", "新しい卵をえらぶ", function () {
            var ms = G.state ? G.state.mons.filter(function (m) { return G.stageOf(m) > 0; }) : [];
            G.reset(); paint(); bye(ms, function () { pick({ again: true }); });
          });
        }
        if (a === "off") ask("ゲームをしまう？", "ホームのカードが消えて、問題を解いても育たなくなります。育てた記録は残るので、ホームの「育成と塔ゲームをためす」でまた続きから遊べます。", "しまう", function () { try { localStorage.setItem("kq-game-on", "0"); } catch (e) {} location.reload(); });
        if (a === "start") pick();
        if (a === "copy") {
          var code = G.toCode(), done = function (ok) { b.textContent = ok ? "コピーしました" : "コピーできませんでした"; setTimeout(meBox, 1600); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(function () { done(true); }, function () { showCode(code); });
          else showCode(code);
        }
        if (a === "load") askCode();
        if (a === "bak") { var i = +b.getAttribute("data-i"), bk = G.baks()[i]; ask(bk.day.slice(5).replace("-", "/") + "の朝の記録に戻す？", "その日に記録が変わる前の状態に戻します。それより後に進んだ分は消えます。", "戻す", function () { toast(G.fromBak(i) ? "戻しました" : "戻せませんでした"); }); }
      });
    }
    var st = G.state, ld = st && G.party(st)[0];
    mpc.innerHTML = (st ?
      '<p class="note">いま ' + esc(ld.name) + "（Lv " + G.lvOf(ld.exp) + "・" + st.fl + "階・なかま" + st.mons.length + '体）</p><label class="note" style="display:block">先頭の子の名前<input maxlength="12" value="' + esc(ld.name) + '" style="display:block;width:100%;margin-top:4px;font:inherit;font-size:16px;padding:6px 10px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink)"></label>' +
      '<div class="row-btns"><button class="btn" type="button" data-a="name">名前を変える</button><a class="btn" href="game/">塔を見る</a></div>' +
      '<div class="row-btns"><button class="btn" type="button" data-a="reset">卵を選び直したい！</button><button class="btn" type="button" data-a="off">ゲームをしまう</button></div>' +
      '<p class="note" style="margin-top:10px">バックアップ：ログイン中はクラウドにも自動で保存されます。念のため文字でとっておくこともできます。</p><div class="row-btns"><button class="btn" type="button" data-a="copy">バックアップをコピー</button><button class="btn" type="button" data-a="load">バックアップから戻す</button></div>' +
      (G.baks().length ? '<div class="row-btns">' + G.baks().map(function (x, i) { return '<button class="btn" type="button" data-a="bak" data-i="' + i + '">' + x.day.slice(5).replace("-", "/") + "の朝に戻す</button>"; }).join("") + "</div>" : "")
      : '<p class="note">まだ卵をえらんでいません。</p><div class="row-btns"><button class="btn" type="button" data-a="start">卵をえらぶ</button><button class="btn" type="button" data-a="off">ゲームをしまう</button></div>');
  }

  function all() { paint(); meBox(); }
  window.addEventListener("kq-game", all);
  window.addEventListener("kq-xsync", all);
  window.addEventListener("pageshow", all);
  window.KQGameHome = { pick: pick, paint: all, toast: toast, ask: ask };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start0); else start0();
  function start0() {
    all();
    var want = false; try { want = !!sessionStorage.getItem("kq-game-pick"); } catch (e) {}
    if (want && !G.state) pick();
    else if (want) close();
  }
})();
