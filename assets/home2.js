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
  function closeSheet(){ var ov = $("ov"); if(ov) ov.classList.remove("show"); }
  if(bell) bell.addEventListener("click", function(){ closeSheet(); go("orders"); });
  if(srch) srch.addEventListener("click", function(){ closeSheet(); go("search"); setTimeout(function(){ var q = $("q"); if(q) q.focus(); }, 120); });
})();

// ===== الأقسام في الرئيسية (٣ في الصف) + صفحة القسم + شكل المنتجات =====
(function(){
  "use strict";
  var $ = function(id){ return document.getElementById(id); };
  var root = null, st = {ref:null, ic:null};
  function ok(){ try{ return typeof PRODUCTS !== "undefined" && PRODUCTS.length; }catch(e){ return false; } }
  function catsOf(){
    var seen = {}, out = [];
    PRODUCTS.forEach(function(p){ if(!seen[p.cat]){ seen[p.cat] = 1; out.push(p.cat); } });
    var other = function(c){ return /^(اخر[يى]|أخر[يى]|اخرى|أخرى|متنوع|others?)$/i.test(String(c).replace(/[\u064B-\u0652\s]/g, "").replace(/ة/g, "ه")); };
    return out.filter(function(c){ return !other(c); }).concat(out.filter(other));   // "أخرى" دايماً آخر حاجة
  }
  function imgTag(o){ return o ? '<img loading="lazy" src="' + esc(o.src) + '" data-alts="' + esc((o.alts || []).join("|")) + '" alt="" referrerpolicy="no-referrer" onerror="imgFail(this)">' : ""; }
  function tile(c){
    var ic = (typeof CATICON !== "undefined" && CATICON[c]) ? CATICON[c] : null;
    return '<button type="button" class="hc" data-c="' + esc(c) + '"><span class="hc-pic">' + svg(iconFor(c)) + imgTag(ic) + '</span><span class="hc-n">' + esc(c) + '</span></button>';
  }
  function build(){
    if(!root || !ok()) return;
    var ic = (typeof CATICON !== "undefined") ? CATICON : null;
    if(st.ref === PRODUCTS && st.ic === ic && root.firstChild) return;
    st.ref = PRODUCTS; st.ic = ic;
    root.innerHTML = '<div class="mk-head"><b>الأقسام</b></div><div class="hc-grid">' + catsOf().map(tile).join("") + '</div>';
  }

  // ---------- صفحة القسم ----------
  var ts = {sort:"", off:false, inn:false};
  window.catPost = function(list){
    var l = list.slice();
    if(ts.off) l = l.filter(function(p){ return hasOff(p); });
    if(ts.inn) l = l.filter(function(p){ return !p.out; });
    var pr = function(p){ return p.op || p.price || 0; };
    if(ts.sort === "lo") l.sort(function(a, b){ return pr(a) - pr(b); });
    else if(ts.sort === "hi") l.sort(function(a, b){ return pr(b) - pr(a); });
    else if(ts.sort === "az") l.sort(function(a, b){ return String(a.name).localeCompare(String(b.name), "ar"); });
    else if(ts.sort === "of") l.sort(function(a, b){ return (hasOff(b) ? 1 : 0) - (hasOff(a) ? 1 : 0); });
    return l;
  };
  function qtyOf(id){ try{ return (cart[id] || 0) + (cart[id + ":s"] ? 1 : 0); }catch(e){ return 0; } }
  var CART = '<svg viewBox="0 0 24 24"><path d="M3 4h2.2l2.3 11.1a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8.5H6.2"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg>';
  window.catRow = function(p){
    var tag = p.offer ? p.offer : (hasOff(p) ? "عرض" : ""), n = qtyOf(p.id);
    var sub = [p.type, p.company ? coName(p.company) : ""].filter(Boolean).join(" - ");
    return '<article class="cvc' + (p.out ? " out" : "") + '" data-id="' + esc(p.id) + '">' +
      '<div class="cvc-t"><b class="cvc-n">' + escN(p.name) + '</b>' + (sub ? '<span class="cvc-s">' + esc(sub) + '</span>' : "") +
      '<div class="cvc-p">' + priceNow(p) + '</div>' + (tag ? '<span class="cvc-tag">' + esc(tag) + '</span>' : "") + '</div>' +
      '<div class="cvc-i">' + thumb(p) + (p.out ? '<span class="cvc-out">غير متوفر</span>' : '<button type="button" class="cvc-add' + (n ? " has" : "") + '" data-a="plus" data-i="' + esc(p.id) + '" data-n="' + n + '" aria-label="أضف للفاتورة">' + CART + '</button>') + '</div></article>';
  };
  function syncAdd(){
    document.querySelectorAll("#cres .cvc-add").forEach(function(b){
      var n = qtyOf(b.getAttribute("data-i")); b.setAttribute("data-n", n); b.classList.toggle("has", !!n);
    });
  }
  window.catOpened = function(c){
    var tl = document.querySelector(".cv-tools"); if(tl) tl.classList.remove("hide");
    ts.sort = ""; ts.off = false; ts.inn = false;
    var s = $("cvSort"); if(s) s.value = ""; var a = $("cvOff"), b = $("cvIn"); if(a) a.classList.remove("on"); if(b) b.classList.remove("on");
    var im = (typeof CATIMG !== "undefined" && CATIMG[c]) ? CATIMG[c] : null, n = (typeof CATCOUNT !== "undefined" && CATCOUNT[c]) || 0;
    var ban = $("cban"); if(!ban) return;
    ban.className = "cv-ban" + (im ? " has" : "");
    ban.innerHTML = im ? imgTag(im) : '<div class="cv-bt"><b>' + esc(c) + '</b><small>' + n.toLocaleString("ar-EG") + ' منتج</small></div>';
  };
  function initCat(){
    var head = document.querySelector("#v-cat .chead"), cb = $("cback"); if(!head || !cb) return;
    cb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'; cb.setAttribute("aria-label", "رجوع");
        var ban = document.createElement("div"); ban.id = "cban"; ban.className = "cv-ban"; head.parentNode.insertBefore(ban, head.nextSibling);
    var tools = document.createElement("div"); tools.className = "cv-tools";
    tools.innerHTML = '<label class="cv-sort"><span>ترتيب حسب</span><select id="cvSort"><option value="">الافتراضي</option><option value="lo">الأقل سعراً</option><option value="hi">الأعلى سعراً</option><option value="az">الاسم (أ - ي)</option><option value="of">العروض أولاً</option></select></label><button type="button" class="cv-chip" id="cvOff">عروض</button><button type="button" class="cv-chip" id="cvIn">متوفر</button>';
    var srch = document.querySelector("#v-cat .search");
    head.parentNode.insertBefore(srch, head.nextSibling); srch.parentNode.insertBefore(tools, srch.nextSibling); tools.parentNode.insertBefore(ban, tools.nextSibling);
    // شريط الترتيب: بيختفي مع النزول وبيرجع على طول مع الطلوع
    var last = window.pageYOffset || 0, tick = false;
    window.addEventListener("scroll", function(){
      if(tick) return; tick = true;
      requestAnimationFrame(function(){
        tick = false; var y = window.pageYOffset || 0, v = $("v-cat");
        if(v && !v.hidden){ var dy = y - last; if(dy > 8 && y > 140) tools.classList.add("hide"); else if(dy < -6 || y < 100) tools.classList.remove("hide"); }
        last = y;
      });
    }, {passive:true});
    $("cvSort").addEventListener("change", function(){ ts.sort = this.value; catSearch(); });
    $("cvOff").addEventListener("click", function(){ ts.off = !ts.off; this.classList.toggle("on", ts.off); catSearch(); });
    $("cvIn").addEventListener("click", function(){ ts.inn = !ts.inn; this.classList.toggle("on", ts.inn); catSearch(); });
    $("cres").addEventListener("click", function(e){
      if(e.target.closest("[data-a]")) return;
      var c = e.target.closest(".cvc");
      if(c && !c.classList.contains("out")){ try{ pvFromOffer = false; }catch(_){} productView(c.getAttribute("data-id")); }
    });
  }

  function init(){
    var cats = $("cats"); if(!cats) return;
    cats.style.display = "none";
    var t = cats.previousElementSibling; if(t && t.classList.contains("sec")) t.classList.add("mk-off");
    root = document.createElement("div"); root.id = "mk"; root.className = "mk";
    cats.parentNode.insertBefore(root, cats.nextSibling);
    try{ new MutationObserver(build).observe(cats, {childList:true}); }catch(e){}
    var bd = $("badge"); if(bd){ try{ new MutationObserver(syncAdd).observe(bd, {childList:true, characterData:true, subtree:true}); }catch(e){} }
    root.addEventListener("click", function(e){ var b = e.target.closest(".hc"); if(b) openCat(b.getAttribute("data-c")); });
    initCat(); build();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
