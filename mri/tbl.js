/* スマホでは表の1行を1枚のカードにする（3列以上の表だけ） */
(function(){
  function run(){
    document.querySelectorAll(".scroll table").forEach(function(t){
      var hs=t.querySelectorAll("thead th");
      if(hs.length<3)return;
      var lab=[].map.call(hs,function(h){return h.textContent.trim()});
      t.classList.add("stk");
      t.querySelectorAll("tbody tr").forEach(function(tr){
        [].forEach.call(tr.children,function(c,i){if(i>0&&lab[i])c.setAttribute("data-l",lab[i])});
      });
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();
})();
