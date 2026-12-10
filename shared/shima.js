/* 見た目「雪とシマエナガ」（html[data-skin="e"]）のときだけ、ホームのカードの端に
   食べ物シマエナガ（りょうさんの絵）を小さく2羽すわらせる。
   ・アプリを開くたびに13種類からランダム。前回出た2羽は次は出さない（kq-shima-last）
   ・飾りなので読み上げない（alt=""・aria-hidden）、タップも邪魔しない（pointer-events:none）
   ・ほかの見た目にもどしたら消す */
(function () {
  var ALL = ["ebi", "ikura", "negitoro", "tamago", "maguro", "salmon", "onigiri", "dango", "taiyaki", "taiyaki-an", "anpan", "anpan-yoko", "daifuku"];
  var KEY = "kq-shima-last", picked = null;
  var root = (document.currentScript && document.currentScript.src || "").replace(/shared\/shima\.js.*$/, "");

  function pick() {
    if (picked) return picked;   // 同じページ表示のあいだは同じ2羽（見た目を切りかえても入れかわらない）
    var last = [];
    try { last = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) {}
    var pool = ALL.filter(function (n) { return last.indexOf(n) < 0; });
    if (pool.length < 2) pool = ALL.slice();
    var a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    var b = pool[Math.floor(Math.random() * pool.length)];
    picked = [a, b];
    try { localStorage.setItem(KEY, JSON.stringify(picked)); } catch (_) {}
    return picked;
  }

  function css() {
    if (document.getElementById("kq-shima-css")) return;
    var s = document.createElement("style"); s.id = "kq-shima-css";
    s.textContent =
      ".shima-host{position:relative}" +
      ".shima{position:absolute;right:10px;top:-36px;height:52px;width:auto;max-width:132px;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none;z-index:1}" +
      ".shima.l{right:auto;left:10px}";
    document.head.appendChild(s);
  }

  function clear() {
    document.querySelectorAll("img.shima").forEach(function (i) { i.remove(); });
    document.querySelectorAll(".shima-host").forEach(function (h) { h.classList.remove("shima-host"); });
  }

  // すわらせる場所：ホームで見えているカードの、2枚めと4枚め（今日やること＝濃い色のボタンはさける）
  function hosts() {
    var home = document.getElementById("v-home"); if (!home) return [];
    var cards = Array.prototype.filter.call(home.querySelectorAll(".blk.panel, .reco"), function (c) {
      return !c.hidden && !c.closest("[hidden]") && c.offsetParent !== null;
    });
    var out = [];
    if (cards[1]) out.push(cards[1]); else if (cards[0]) out.push(cards[0]);
    if (cards[3]) out.push(cards[3]); else if (cards.length > 2) out.push(cards[cards.length - 1]);
    return out;
  }

  function paint() {
    clear();
    if (document.documentElement.dataset.skin !== "e") return;
    css();
    var names = pick(), hs = hosts();
    hs.forEach(function (h, i) {
      var img = document.createElement("img");
      img.className = "shima" + (i % 2 ? " l" : "");
      img.src = root + "shared/shima/" + names[i] + ".webp";
      img.alt = ""; img.setAttribute("aria-hidden", "true"); img.decoding = "async";
      h.classList.add("shima-host"); h.appendChild(img);
    });
  }

  window.KQShima = { paint: paint };
})();
