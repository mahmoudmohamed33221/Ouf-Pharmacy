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

// ===== الأقسام (يمين) + منتجات القسم (شمال) في الرئيسية — على طريقة تطبيقات الصيدليات الكبيرة =====
(function(){
  "use strict";
  var $ = function(id){ return document.getElementById(id); };
  var PAGE = 24, st = {sel:"", shown:PAGE, ref:null}, root = null;
  function ok(){ try{ return typeof PRODUCTS !== "undefined" && PRODUCTS.length; }catch(e){ return false; } }
  function catsOf(){ var seen = {}, out = []; PRODUCTS.forEach(function(p){ if(!seen[p.cat]){ seen[p.cat] = 1; out.push(p.cat); } }); return out; }
  function catPic(c){
    var im = (typeof CATIMG !== "undefined" && CATIMG[c]) ? CATIMG[c] : null;
    return '<span class="mk-pic">' + svg(iconFor(c)) + (im ? '<img src="' + esc(im.src) + '" data-alts="' + esc((im.alts || []).join("|")) + '" alt="" referrerpolicy="no-referrer" onerror="imgFail(this)">' : "") + '</span>';
  }
  function card(p){
    var co = p.company ? '<div class="mk-co">' + svg("building") + '<span>' + esc(coName(p.company)) + '</span></div>' : "";
    var off = hasOff(p) ? '<div class="pd">' + (isBonus(p) ? bonusTitle(p) : offerLine(p)) + '</div>' : "";
    return '<div class="pcard mk-card' + (p.out ? " out" : "") + '" data-id="' + esc(p.id) + '"><div class="pimg">' + thumb(p) + offerTag(p) + (p.out ? '<span class="pout">غير متوفر</span>' : "") + '</div>' +
      '<div class="mk-b"><b class="pn">' + escN(p.name) + '</b>' + co + '<div class="mk-pr">' + priceNow(p) + '</div>' + off + '</div></div>';
  }
  function list(){
    var items = PRODUCTS.filter(function(p){ return p.cat === st.sel; });
    var box = root.querySelector(".mk-list");
    box.innerHTML = '<div class="mk-head"><b>' + esc(st.sel) + '</b><small>' + items.length.toLocaleString("ar-EG") + ' منتج</small></div>' +
      items.slice(0, st.shown).map(card).join("") +
      (st.shown < items.length ? '<button type="button" class="mk-more" id="mkMore">عرض المزيد (' + (items.length - st.shown).toLocaleString("ar-EG") + ')</button>' : "") +
      (items.length ? "" : '<div class="empty">مفيش منتجات في القسم ده</div>');
  }
  function build(){
    if(!root || !ok()) return;
    if(st.ref === PRODUCTS && root.firstChild) return;
    st.ref = PRODUCTS;
    var cs = catsOf(); if(cs.indexOf(st.sel) < 0){ st.sel = cs[0]; st.shown = PAGE; }
    root.innerHTML = '<aside class="mk-side" role="tablist" aria-label="الأقسام">' + cs.map(function(c){
      return '<button type="button" role="tab" class="mk-cat' + (c === st.sel ? " on" : "") + '" data-c="' + esc(c) + '">' + catPic(c) + '<span class="mk-n">' + esc(c) + '</span></button>';
    }).join("") + '</aside><section class="mk-list"></section>';
    list();
  }
  function init(){
    var cats = $("cats"); if(!cats) return;
    cats.style.display = "none";
    var t = cats.previousElementSibling; if(t && t.classList.contains("sec")) t.classList.add("mk-off");
    root = document.createElement("div"); root.id = "mk"; root.className = "mk";
    cats.parentNode.insertBefore(root, cats.nextSibling);
    try{ new MutationObserver(build).observe(cats, {childList:true}); }catch(e){}
    root.addEventListener("click", function(e){
      var b = e.target.closest(".mk-cat");
      if(b){
        st.sel = b.getAttribute("data-c"); st.shown = PAGE;
        root.querySelectorAll(".mk-cat").forEach(function(x){ x.classList.toggle("on", x === b); });
        try{ b.scrollIntoView({block:"nearest", behavior:"smooth"}); }catch(_){}
        list();
        var r = root.getBoundingClientRect(), hh = (document.querySelector("header") || {offsetHeight:0}).offsetHeight;
        if(r.top < hh) window.scrollTo({top: window.scrollY + r.top - hh - 6, behavior:"smooth"});
        return;
      }
      if(e.target.closest("#mkMore")){ st.shown += PAGE; list(); }
    });
    build();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
