/* 見た目「雪とシマエナガ」（html[data-skin="e"]）のときだけ、ホームのカードの端に
   食べ物シマエナガ（りょうさんの絵）を小さくすわらせる。
   ・開くたびに「顔ぶれ（9種）× 背景（4種）× すわる位置・向き」の組み合わせからランダム。
     前回と同じ顔ぶれ・同じ背景は続けて出さない（kq-shima-last）
   ・飾りなので読み上げない（alt=""・aria-hidden）、タップも邪魔しない（pointer-events:none）。動かない
   ・ほかの見た目にもどしたら消す */
(function () {
  var ALL = ["ebi", "ikura", "negitoro", "tamago", "maguro", "salmon", "onigiri", "dango", "taiyaki", "taiyaki-an", "anpan", "anpan-yoko", "daifuku"];
  // 顔ぶれ（birds が空なら13種類を順ぐりに）。13種類それぞれが3つ以上の顔ぶれに入るようにしてある
  var CAST = [
    { id: "sushi", name: "おすし屋さん", birds: ["ebi", "ikura", "negitoro", "tamago", "maguro", "salmon"] },
    { id: "wagashi", name: "和菓子の茶屋", birds: ["dango", "taiyaki", "taiyaki-an", "daifuku", "onigiri", "anpan"] },
    { id: "oyatsu", name: "あったかおやつ", birds: ["anpan", "anpan-yoko", "taiyaki", "taiyaki-an", "dango", "tamago"] },
    { id: "obento", name: "おべんとう", birds: ["onigiri", "tamago", "salmon", "ebi", "anpan-yoko", "daifuku"] },
    { id: "kaiten", name: "回転ずしのあとのデザート", birds: ["maguro", "negitoro", "ikura", "dango", "daifuku", "taiyaki"] },
    { id: "ensoku", name: "雪の日のえんそく", birds: ["onigiri", "anpan-yoko", "maguro", "taiyaki-an", "ikura", "anpan"] },
    { id: "yatai", name: "冬の屋台", birds: ["taiyaki", "dango", "ebi", "salmon", "anpan", "negitoro"] },
    { id: "kohaku", name: "紅白ごはん", birds: ["maguro", "daifuku", "salmon", "onigiri", "ebi", "tamago"] },
    { id: "mix", name: "ごちゃまぜ", birds: [] }
  ];
  // 背景（flake は skins.css のまま。ほかはここで上書き）
  var BG = [
    { id: "flake", name: "雪の結晶" },
    { id: "powder", name: "こな雪" },
    { id: "hill", name: "雪の丘" },
    { id: "crystal", name: "結晶もよう" }
  ];
  var POS = ["tr", "tl", "br", "bl"];
  var N = 6;   // ホームに出す数（カードが少なければそのぶん減る）
  var KEY = "kq-shima-last", scene = null;
  var root = (document.currentScript && document.currentScript.src || "").replace(/shared\/shima\.js.*$/, "");

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function choose(list, notId) {
    var c = list.filter(function (x) { return x.id !== notId; });
    return c[Math.floor(Math.random() * c.length)];
  }
  function pick() {
    if (scene) return scene;   // 同じページ表示のあいだは同じ組み合わせ
    var last = {};
    try { last = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (_) {}
    if (Array.isArray(last)) last = { birds: last };
    var cast = choose(CAST, last.cast), bg = choose(BG, last.bg);
    var lastB = last.birds || [], birds;
    if (cast.birds.length) birds = shuffle(cast.birds);
    else birds = shuffle(ALL.filter(function (n) { return lastB.indexOf(n) < 0; })).concat(shuffle(ALL.filter(function (n) { return lastB.indexOf(n) >= 0; })));
    var pos = shuffle(POS).concat(shuffle(POS));   // すわる位置もランダム（右上・左上・右下・左下）
    scene = { cast: cast, bg: bg, birds: birds.slice(0, N), pos: pos.slice(0, N), flip: birds.slice(0, N).map(function () { return Math.random() < .35; }) };
    try { localStorage.setItem(KEY, JSON.stringify({ cast: cast.id, bg: bg.id, birds: scene.birds })); } catch (_) {}
    return scene;
  }

  function flake(c, w) {
    return "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='" + c.replace("#", "%23") + "' stroke-width='" + (w || 1.4) + "' stroke-linecap='round'%3E%3Cg id='a'%3E%3Cpath d='M12 2v20M12 5.5l-2.2-2M12 5.5l2.2-2M12 18.5l-2.2 2M12 18.5l2.2 2'/%3E%3C/g%3E%3Cuse href='%23a' transform='rotate(60 12 12)'/%3E%3Cuse href='%23a' transform='rotate(120 12 12)'/%3E%3C/svg%3E\")";
  }
  function bgCss(c1, c2, dot, hill) {
    var E = 'html[data-skin="e"][data-shima-bg=';
    return E + '"powder"] body{background:radial-gradient(circle,' + dot + ' 1.6px,transparent 2.2px) 0 0/44px 44px fixed,radial-gradient(circle,' + dot + ' 1px,transparent 1.6px) 22px 30px/68px 68px fixed,var(--paper)}' +
      E + '"hill"] body{background:radial-gradient(120% 60% at 20% 108%,' + hill + ' 58%,transparent 59%) bottom/100% 260px no-repeat fixed,radial-gradient(110% 60% at 85% 112%,' + c2 + ' 58%,transparent 59%) bottom/100% 260px no-repeat fixed,' + flake(c1) + ' right 24px top 120px/28px no-repeat fixed,' + flake(c1) + ' left 30px top 40%/20px no-repeat fixed,var(--paper)}' +
      E + '"crystal"] body{background:' + flake(c1, 1.2) + ' 10px 10px/34px 34px fixed,var(--paper);background-repeat:space}';
  }
  function css() {
    if (document.getElementById("kq-shima-css")) return;
    var s = document.createElement("style"); s.id = "kq-shima-css";
    s.textContent =
      ".shima-host{position:relative}" +
      ".shima{position:absolute;right:10px;top:-36px;height:52px;width:auto;max-width:132px;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none;z-index:1}" +
      ".shima.tl{right:auto;left:10px}" +
      ".shima.br{top:auto;bottom:-40px}" +
      ".shima.bl{top:auto;bottom:-40px;right:auto;left:10px}" +
      ".shima.f{transform:scaleX(-1)}" +
      ".shima-scene{margin:4px 0 0;font-size:12px;color:var(--sub)}" +
      bgCss("#dbeaf5", "#e3eef7", "rgba(143,193,227,.35)", "#f7fbfe") +
      "@media (prefers-color-scheme:dark){" + bgCss("#1a2d40", "#13212e", "rgba(134,196,238,.16)", "#16273a") + "}";
    document.head.appendChild(s);
  }

  function clear() {
    document.querySelectorAll("img.shima, .shima-scene").forEach(function (i) { i.remove(); });
    document.querySelectorAll(".shima-host").forEach(function (h) { h.classList.remove("shima-host"); });
    delete document.documentElement.dataset.shimaBg;
  }

  // すわらせる場所：ホームで見えているカード（おすすめ・カウントダウン・学習レポート・演習モード）に1羽ずつ、上から順に
  function hosts() {
    var home = document.getElementById("v-home"); if (!home) return [];
    var cards = Array.prototype.filter.call(home.querySelectorAll(".blk.panel, .reco, .blk[data-blk=modes] .mode:nth-child(2), .blk[data-blk=modes] .mode.wide:last-child"), function (c) {
      return !c.hidden && !c.closest("[hidden]") && c.offsetParent !== null;
    });
    return cards.slice(0, N);
  }


  // 絵の横幅（高さ52pxのとき）。素材の縦横比から
  var RATIO = { "ebi": 1.31, "ikura": .92, "negitoro": .98, "tamago": 1.16, "maguro": 1.22, "salmon": 1.11, "onigiri": 1.9, "dango": .9, "taiyaki": 1.18, "taiyaki-an": 1.22, "anpan": .85, "anpan-yoko": 1.1, "daifuku": 3.05 };
  function birdW(n) { return Math.min(132, 52 * (RATIO[n] || 1)); }
  // .shima の CSS と同じ置きかた（右上 tr・左上 tl・右下 br・左下 bl）
  function spot(p, r, w) {
    var top = p[0] === "t" ? r.top - 36 : r.bottom + 40 - 52;
    var left = p[1] === "r" ? r.right - 10 - w : r.left + 10;
    return { top: top, left: left, bottom: top + 52, right: left + w };
  }
  function hit(a, b) { var m = 2; return a.left < b.right + m && a.right > b.left - m && a.top < b.bottom + m && a.bottom > b.top - m; }
  function textRects(root) {
    var out = [];
    if (!root) return out;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, rg = document.createRange();
    while ((n = tw.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      var el = n.parentElement; if (!el || el.closest("[hidden]")) continue;
      rg.selectNodeContents(n);
      Array.prototype.forEach.call(rg.getClientRects(), function (r) { if (r.width && r.height) out.push(r); });
    }
    root.querySelectorAll("button, input, select, .btn, .go, .ic, svg, canvas, .meter, .pc-bg, .rc-grid button").forEach(function (e) {
      var r = e.getBoundingClientRect(); if (r.width && r.height) out.push(r);
    });
    return out;
  }

  function paint() {
    clear();
    if (document.documentElement.dataset.skin !== "e") return;
    css();
    var sc = pick();
    if (sc.bg.id !== "flake") document.documentElement.dataset.shimaBg = sc.bg.id;
    // ホームの見出しの下に、今回の組み合わせを小さく
    var hero = document.querySelector("#v-home .hero p");
    if (hero) { var p = document.createElement("p"); p.className = "shima-scene"; p.textContent = "きょうの雪景色：" + sc.cast.name + " × " + sc.bg.name; hero.after(p); }
    // 文字（とボタン・アイコン）の位置を先に測っておき、かぶらない角だけにすわらせる
    var home = document.getElementById("v-home"), texts = textRects(home), k = 0;
    hosts().forEach(function (h, i) {
      var r = h.getBoundingClientRect(), name = sc.birds[k % sc.birds.length], w = birdW(name);
      var order = [sc.pos[i]].concat(shuffle(POS.filter(function (p) { return p !== sc.pos[i]; })));
      for (var j = 0; j < order.length; j++) {
        var box = spot(order[j], r, w);
        if (!texts.some(function (t) { return hit(box, t); })) {
          var img = document.createElement("img");
          img.className = "shima " + order[j] + (sc.flip[i] ? " f" : "");
          img.src = root + "shared/shima/" + name + ".webp";
          img.alt = ""; img.setAttribute("aria-hidden", "true"); img.decoding = "async";
          h.classList.add("shima-host"); h.appendChild(img);
          texts.push(box); k++;   // ほかの子とも重ならないように
          return;
        }
      }
      // 4つの角がどれも文字にかかるカードには置かない
    });
  }

  window.KQShima = { paint: paint, _scenes: { CAST: CAST, BG: BG } };
})();
