// واجهة الرئيسية الجديدة: أزرار الهيدر (الجرس والفاتورة) + شريط البحث. بتعتمد على العناصر الموجودة ومبتغيرش منطق التطبيق.
(function(){
  "use strict";
  var $ = function(id){ return document.getElementById(id); };
  function mirror(src, dst){
    var a = $(src), b = $(dst); if(!a || !b) return;
    function sync(){ var t = String(a.textContent).replace(/[٠-٩]/g, function(d){ return d.charCodeAt(0) - 1632; }).trim() || "0"; b.textContent = t; b.hidden = (dst === "hdCartN") ? false : (a.hidden || t === "0"); }
    sync(); try{ new MutationObserver(sync).observe(a, {childList:true, characterData:true, subtree:true, attributes:true, attributeFilter:["hidden"]}); }catch(e){}
  }
  mirror("badge","hdCartN"); mirror("odBadge","hdBellN");
  var cart = $("hdCart"), bell = $("hdBell"), srch = $("hdSearch");
  if(cart) cart.addEventListener("click", function(){ var c = $("openCart"); if(c) c.click(); });
  function go(v){ var b = document.querySelector('#nav button[data-v="'+v+'"]'); if(b) b.click(); }
  if(bell) bell.addEventListener("click", function(){ go("orders"); });
  if(srch) srch.addEventListener("click", function(){ go("search"); setTimeout(function(){ var q = $("q"); if(q) q.focus(); }, 120); });
})();
