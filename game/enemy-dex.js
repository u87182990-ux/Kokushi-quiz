/* 敵図鑑：モンスターを押したら「どうしてこのモンスターになってしまったか」の説明を表示。
 * 使い方:
 *   <script src="enemy-dex-data.js"></script>
 *   <script src="enemy-dex.js"></script>
 *   KQEnemyDex.open('boss-gear-king', { img: '...webp', defeated: true, floor: 10 });
 *   KQEnemyDex.lookup('mokemo-042') / KQEnemyDex.lookupByIndex('material', 42)
 * 未登録IDでも由来つきの説明を自動生成するので、塔が無限に伸びても空欄にならない。
 */
(function (global) {
  "use strict";
  var DATA = global.KQ_ENEMY_DEX || [];
  var byId = {};
  DATA.forEach(function (e) { byId[e.id] = e; });

  var SUBJECTS = ["放射線物理学","放射線計測学","医用工学","医用画像情報学","核医学","放射線治療","安全管理","基礎医学","診療画像","MRI・超音波"];
  var PLACES = ["塔の窓辺","検査室の影","標本棚の裏","装置の配線の森","夜の病棟","暗室の隅","管理区域の入口","教科書の余白","付箋の山の中","模試の解答用紙の裏"];
  function hash(s){var h=0;for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))>>>0;}return h;}
  function fallback(id){
    var h=hash(String(id||"unknown")), subj=SUBJECTS[h%SUBJECTS.length], place=PLACES[(h>>3)%PLACES.length];
    return { id:String(id||"unknown"), name:"なぞのモンスター", title:"塔の住人", kind:"mob", source:"fallback", subject:subj,
      origin:"もとは"+place+"に住んでいた小さな影。塔を登る者の「覚えなきゃ」という気持ちを毎日浴びるうち、姿が変わってしまった。",
      now:"問題を解く音がすると近づいてくる。"+subj+"の気配が濃い場所に現れる。",
      description:"", weakpoint:subj+"の問題を解くと、少しずつ大人しくなる。" };
  }
  function lookup(id){ var e=byId[id]||fallback(id); if(!e.description) e=Object.assign({},e,{description:e.origin+e.now}); return e; }
  function lookupByIndex(source, index){ // index: 1始まり。core はシート順36、boss は6、mokemo/material は番号順
    if(source==="boss") return lookup((DATA.filter(function(e){return e.kind==="boss";})[index-1]||{}).id);
    if(source==="core") return lookup((DATA.filter(function(e){return e.source==="core"&&e.kind==="mob";})[index-1]||{}).id);
    return lookup(source+"-"+String(index).padStart(3,"0"));
  }
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}

  function detailHTML(id, opts){
    opts=opts||{}; var e=lookup(id), defeated=opts.defeated!==false;
    var img = opts.img ? '<img class="kq-dex-img'+(defeated?"":" kq-dex-silhouette")+'" src="'+esc(opts.img)+'" alt="">' : "";
    if(!defeated) return '<div class="kq-dex-card">'+img+'<h3>？？？</h3><p class="kq-dex-title">まだ出会っていない</p><p>倒すと、どうしてこのモンスターになってしまったかが分かるよ。</p></div>';
    return '<div class="kq-dex-card">'+img
      +'<h3>'+esc(opts.name||e.name)+(e.kind==="boss"?' <span class="kq-dex-boss">BOSS</span>':"")+'</h3>'
      +'<p class="kq-dex-title">'+esc(e.title)+'／'+esc(e.subject)+(opts.floor?"／"+esc(opts.floor)+"階で撃破":"")+(opts.count?"／"+esc(opts.count)+"回たおした":"")+'</p>'
      +'<p class="kq-dex-origin"><b>どうしてこうなった？</b><br>'+esc(e.origin)+'</p>'
      +'<p>'+esc(e.now)+'</p>'
      +'<p class="kq-dex-weak"><b>弱点</b>　'+esc(e.weakpoint)+'</p></div>';
  }
  function open(id, opts){
    close();
    var back=document.createElement("div"); back.className="kq-dex-back"; back.id="kq-dex-back";
    back.innerHTML='<div class="kq-dex-modal" role="dialog" aria-modal="true">'+detailHTML(id,opts)
      +'<button type="button" class="kq-dex-close">とじる</button></div>';
    back.addEventListener("click",function(ev){ if(ev.target===back||ev.target.classList.contains("kq-dex-close")) close(); });
    document.body.appendChild(back);
    var btn=back.querySelector(".kq-dex-close"); if(btn) btn.focus();
    return back;
  }
  function close(){ var b=document.getElementById("kq-dex-back"); if(b) b.remove(); }
  // 図鑑グリッドの各セルに data-enemy-id を付ければ、クリックで自動表示
  function bindGrid(root){
    (root||document).addEventListener("click",function(ev){
      var cell=ev.target.closest("[data-enemy-id]"); if(!cell) return;
      open(cell.getAttribute("data-enemy-id"),{
        img:cell.getAttribute("data-enemy-img")||"",
        defeated:cell.getAttribute("data-defeated")!=="0",
        floor:cell.getAttribute("data-floor")||""
      });
    });
  }
  global.KQEnemyDex={ data:DATA, lookup:lookup, lookupByIndex:lookupByIndex, detailHTML:detailHTML, open:open, close:close, bindGrid:bindGrid };
  if(typeof module!=="undefined"&&module.exports) module.exports=global.KQEnemyDex;
})(typeof window!=="undefined"?window:globalThis);
