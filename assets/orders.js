// مشترياتي: الطلبات اللي جاري توصيلها (فوق) + الطلبات اللي اتستلمت (تحت الخط الفاصل).
// - كل طلب بيتحفظ في الجهاز وبيتبعت لورقة "الطلبات" (لو النت واقع بيستنى ويتبعت لما يرجع).
// - الحالة (مقبول / جاري التجهيز / جاري التوصيل / تم التوصيل) بتتسحب من الشيت كل ثواني وبتظهر على الكارت.
(function () {
  "use strict";
  var KEY = "mrad_orders2", MAX = 40;
  var CFG = window.APP_CONFIG || {};
  var list = ld(KEY, []);
  var syncing = false, pollT = null, sending = false, waits = {};

  var SHORT = { queued: "جاري الإرسال", pending: "في انتظار القبول", accepted: "تم قبول طلبك", preparing: "جاري تجهيز طلبك", delivering: "طلبك في الطريق", arrived: "المندوب وصل", completed: "تم الاستلام", cancelled: "تم إلغاء الطلب" };

  function save() { sv(KEY, list.slice(0, MAX)); }
  function rid() { return "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function stOf(o) { var st = o.status || (o.sent ? "pending" : "queued"); return st === "delivering" && o.arrived ? "arrived" : st; }
  // إجمالي الحساب = حساب الأصناف + التوصيل (للطلبات القديمة اللي معندهاش توصيل بنسيبها زي ما هي)
  function grandOf(o) { return o.fee === undefined ? Number(o.total) || 0 : (Number(o.total) || 0) + (Number(o.fee) || 0); }
  function isDone(o) { var st = stOf(o); return st === "completed" || st === "cancelled"; }      // الملغي بيتحسب مع المنتهي (بينزل تحت في المستلمة)
  var dig = function (s) { return String(s == null ? "" : s).replace(/[٠-٩]/g, function (x) { return "٠١٢٣٤٥٦٧٨٩".indexOf(x); }); };
  var tel = function (s) { return dig(s).replace(/\D/g, ""); };

  // ===== إضافة طلب جديد (بيتنده من app.js وقت تأكيد الطلب) =====
  function add(p) {
    var now = new Date();
    var o = { cid: rid(), ts: now.getTime(), d: now.toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "numeric", day: "numeric" }),
      t: now.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }), items: p.items, total: p.total, sav: p.sav || 0, note: String(p.notes || "").trim(), sent: false, status: "",
      payload: { action: "newOrder", name: p.name, phone: p.phone, gov: p.gov || "", addr: p.addr, landmark: p.landmark || "", notes: p.notes || "", total: p.total, location: p.location || "",
        items: p.items.join("\n"), device: (window.MuradGuard && window.MuradGuard.device && window.MuradGuard.device()) || "" } };
    o.payload.cid = o.cid;
    list.unshift(o); save(); badge(); push();
    if (!$("v-orders").hidden) render();
    return o;
  }

  // بيرجّع رقم البون أول ما السيرفر يرد (أو null بعد المهلة)
  function whenBon(o, ms) {
    return new Promise(function (res) {
      if (o.bon) return res(o.bon);
      var t = setTimeout(function () { res(null); }, ms || 5000);
      (waits[o.cid] = waits[o.cid] || []).push(function (b) { clearTimeout(t); res(b); });
    });
  }

  // ===== إرسال الطلبات اللي لسه ما وصلتش للشيت =====
  function push() {
    var url = CFG.ORDERS_URL; if (!url || sending) return;
    var o = list.filter(function (x) { return !x.sent && x.payload; }).pop();     // الأقدم الأول
    if (!o) return;
    sending = true;
    fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(o.payload), redirect: "follow" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) { o.sent = true; o.bon = j.bon; if (!o.status) o.status = "pending"; delete o.payload; try { if (window.MuradPush) window.MuradPush.sync(); } catch (e) {} setTimeout(sync, 1200); setTimeout(sync, 3200); (waits[o.cid] || []).forEach(function (f) { f(j.bon); }); delete waits[o.cid]; }
        else if (j && j.error) { o.sent = true; o.status = "pending"; o.rejected = j.error; delete o.payload; }   // السيرفر رفضه (حظر/بيانات): مفيش فايدة من التكرار
        save(); render(); badge();
      })
      .catch(function () {})
      .then(function () { sending = false; if (list.some(function (x) { return !x.sent && x.payload; })) setTimeout(push, 1500); });
  }

  // ===== سحب الحالة من الشيت =====
  function sync() {
    var url = CFG.ORDERS_URL;
    var act = list.filter(function (o) { return o.sent && !(isDone(o) && o.final); }), ids = act.map(function (o) { return o.cid; }), bons = act.map(function (o) { return o.bon || ""; });
    if (!url || syncing || !ids.length) return Promise.resolve();
    syncing = true;
    return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "action=myOrders&ids=" + encodeURIComponent(ids.join(",")) + "&bons=" + encodeURIComponent(bons.join(",")) + "&_=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) return;
        var by = {}, cm = {}; (j.orders || []).forEach(function (s) { by[s.cid] = s; if (s.bon && s.chat) cm[s.bon] = s.chat; });
        try { if (window.Chat) Chat.feed(cm); } catch (e) {}
        list.forEach(function (o) {
          var s = by[o.cid]; if (!s) return;
          if (s.status === "cancelled") { if (!isDone(o)) { o.status = "cancelled"; o.final = true; o.arrived = false; o.cancelledAt = Date.now(); } return; }      // الطلب اتمسح/اتلغى: ينزل في المستلمة بعلامة "تم إلغاء الطلب"
          o.bon = s.bon; o.status = s.status; o.pilotName = s.pilotName; o.pilotPhone = s.pilotPhone; o.shopEta = s.shopEta; o.custEta = s.custEta;
          o.fee = Number(s.fee) || 0; o.km = Number(s.km) || 0; o.hasLoc = !!s.hasLoc; o.priced = s.priced !== false; o.arrived = !!s.arrived;
          if (s.status === "completed") { o.final = true; o.doneAt = s.doneAt || o.doneAt || ""; }
          if (s.total) o.total = s.total;
          if (s.note !== undefined) o.note = String(s.note || "").trim();      // الملحوظة من الشيت (لو الصيدلية عدّلتها)
        });
        save(); render(); badge();
      })
      .catch(function () {})
      .then(function () { syncing = false; });
  }

  // ===== الرسم =====
  var I = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    bike: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="18" r="2.4"/><circle cx="19" cy="18" r="2.4"/><path d="M7.4 18h9.2M16.6 18l-2.3-9.5H11.5M13.6 6h3.6"/><rect x="2.5" y="7.5" width="7.5" height="6" rx="1.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5A8.5 8.5 0 1 1 21 12z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/></svg>',
    cross: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>'
  };
  // ===== الفاتورة =====
  function parseLines(o) {
    var a = Array.isArray(o.items) ? o.items : String(o.items || "").split("\n").filter(Boolean);
    return a.map(function (x) {
      var m = String(x).match(/^(.*?)\s×\s(\d+)(?:\s\(\+(\d+)\s([^)]*)\))?\s=\s([\d.,]+)/);
      if (!m) return { n: String(x), q: 0, t: 0, p: 0, raw: true };
      var q = +m[2], t = parseFloat(m[5].replace(/,/g, "")) || 0, ex = +m[3] || 0, w = m[4] || "", f = 0;
      if (ex) { var pc = w.match(/خصم\s*(\d+(?:\.\d+)?)\s*%/); f = /هدي/.test(w) ? 0 : /نص/.test(w) ? 0.5 : pc ? 1 - parseFloat(pc[1]) / 100 : 0; }
      return { n: m[1].trim(), q: q, t: t, p: q ? t / (q + ex * f) : 0, ex: ex, w: w };
    });
  }
  var num = function (n) { return (Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }); };
  function invoiceInner(o) {
    var L = parseLines(o), sum = L.reduce(function (a, l) { return a + l.t; }, 0);
    var goods = Math.max(Number(o.total) || 0, sum), legacy = o.fee === undefined, pend = !!(o.hasLoc && o.priced === false);
    var fee = legacy ? Math.round((goods - sum) * 100) / 100 : Number(o.fee) || 0, total = legacy ? goods : goods + fee;
    var rows = L.map(function (l) {
      return "<tr><td class=\"inv-n\">" + esc(l.n) + (l.ex ? '<span class="inv-bx">+' + l.ex + " " + esc(l.w) + (/هدي/.test(l.w) ? " 🎁" : "") + "</span>" : "") + "</td><td>" + (l.raw ? "-" : num(l.p)) + "</td><td>" + (l.raw ? "-" : l.q) + "</td><td><b>" + (l.raw ? "-" : num(l.t)) + "</b></td></tr>";
    }).join("");
    rows += "<tr class=\"ship\"><td class=\"inv-n\">التوصيل</td><td>—</td><td>—</td><td><b>" + (pend ? "جاري الحساب…" : num(fee)) + "</b></td></tr>";
    return '' +
      '<div class="inv-sub">' + (o.bon ? "فاتورة طلب رقم " + o.bon + " · " : "") + esc(o.d || "") + " · " + esc(o.t || "") + "</div>" +
      (o.pilotName ? '<div class="inv-pilot">' + I.bike + "الطيار: <b>" + esc(o.pilotName) + "</b></div>" : "") +
      '<table class="inv-t"><thead><tr><th class="inv-n">اسم الصنف</th><th>سعر القطعة</th><th>العدد</th><th>إجمالي سعر القطع</th></tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><td colspan="4"><div class="inv-f"><span>الإجمالي النهائي</span><b>' + num(total) + " " + CURRENCY + "</b></div>" + (Number(o.sav) > 0 ? '<div class="inv-sv"><span>تم توفير مبلغ</span><b>' + num(Number(o.sav)) + " " + CURRENCY + "</b></div>" : "") + "</td></tr>" +
      ((o.note || "").trim() ? '<tr><td colspan="4"><div class="inv-nt"><b>ملحوظة :</b><p>' + esc(String(o.note).trim()) + "</p></div></td></tr>" : "") + "</tfoot></table>";
  }
  var openInv = {};
  var CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var RECEIPT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>';
  function invBlock(o) {
    var on = !!openInv[o.cid];
    return '<div class="invx' + (on ? " open" : "") + '"><button type="button" class="invx-h" data-inv="' + o.cid + '" aria-expanded="' + on + '"><b class="invx-title">' + (on ? "صيدلية عوف" : "افتح الفاتورة") +
      '</b><span class="invx-arw">' + CHEVRON + '</span><img src="assets/logo.png" alt=""></button><div class="invx-body">' + invoiceInner(o) + "</div></div>";
  }

  // ===== شريط المراحل =====
  // حالة كل مرحلة: done (أخضر + صح) / now (شغالة دلوقتي) / todo (لسه)
  var CUR = { queued: 0, pending: 1, accepted: 2, preparing: 2, delivering: 3, arrived: 4 };
  var STEP_TXT = [
    { ok: "تم إرسال الطلب", now: "جاري إرسال الطلب", todo: "إرسال الطلب" },
    { ok: "تم استلام الطلب", now: "في انتظار قبول الطلب", todo: "في انتظار قبول الطلب" },
    { ok: "تم تجهيز طلبك", now: "جاري تحضير الطلب", todo: "جاري تحضير الطلب" },
    { ok: "خرج الطلب للتوصيل", now: "جاري توصيل الطلب", todo: "جاري توصيل الطلب" },
    { ok: "تم وصول المندوب إلى موقعك", now: "تم وصول المندوب إلى موقعك", todo: "تم وصول المندوب إلى موقعك" }
  ];
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';
  function stepsHTML(st) {
    var cur = CUR[st] == null ? 1 : CUR[st], dots = "", lbls = "";
    for (var i = 0; i < 5; i++) {
      var s = (st === "arrived" && i === 4) ? "ok" : i < cur ? "ok" : i === cur ? "now" : "todo";
      dots += '<div class="od-d od-' + s + '"><i>' + (s === "ok" ? TICK : s === "now" ? "<b></b>" : "") + "</i></div>";
      lbls += '<span class="od-' + s + '">' + STEP_TXT[i][s] + "</span>";
    }
    return '<div class="od-tl"><div class="od-dots">' + dots + '</div><div class="od-lbls">' + lbls + "</div></div>";
  }

  function activeCard(o) {
    var st = stOf(o), eta = "";
    if (st === "delivering" && o.custEta) eta = '<div class="od-eta">' + I.clock + "الوصول إليك خلال <b>" + esc(o.custEta) + "</b></div>";
    else if ((st === "accepted" || st === "preparing") && o.shopEta) eta = '<div class="od-eta">' + I.clock + "الطيار يصل للصيدلية خلال <b>" + esc(o.shopEta) + "</b></div>";
    var pilot = (o.pilotName || o.pilotPhone) ? '<div class="od-pilot"><span class="pi">' + I.bike + "</span><div><small>الطيار</small><b>" + esc(o.pilotName || "طيار الصيدلية") + "</b></div>" +
      (o.bon ? '<button type="button" class="pchat" data-chat="' + o.bon + '" aria-label="محادثة مع الطيار">' + I.chat + (window.Chat ? Chat.badge(o.bon) : "") + "</button>" : "") +
      (tel(o.pilotPhone) ? '<a class="pcall" href="tel:' + tel(o.pilotPhone) + '" aria-label="اتصال بالطيار">' + I.phone + "</a>" : "") + "</div>" : "";
    var arr = st === "arrived" ? '<div class="od-arr">' + I.bike + "تم وصول المندوب إلى موقعك</div>" : "";
    var note = o.rejected === "banned" ? '<div class="od-warn">تعذر تسجيل الطلب. تواصل مع الصيدلية.</div>' : "";
    var wait = st === "queued" ? '<div class="od-wait">جاري إرسال الطلب للصيدلية... تأكد من الإنترنت وهيتبعت لوحده.</div>' : "";
    return '<article class="od-card act' + (flashOn && o.cid === flashCid ? " hl" : "") + '" data-cid="' + o.cid + '"><div class="od-top"><div><b class="od-bon">' + (o.bon ? "طلب رقم " + o.bon : "طلب جديد") + "</b><small>" + esc(o.d) + " · " + esc(o.t || "") +
      '</small></div><span class="od-chip s-' + st + '">' + SHORT[st] + "</span></div>" + stepsHTML(st) + wait +
      arr + eta + pilot + note + invBlock(o) + '<div class="od-tot"><span>إجمالي الحساب' + (o.hasLoc && o.priced === false ? '<small class="od-pend">جاري حساب التوصيل…</small>' : "") + "</span><b>" + fmt(grandOf(o)) + "</b></div></article>";
  }
  function doneCard(o) {
    var cx = stOf(o) === "cancelled", chip = cx ? '<span class="od-chip s-cancelled">' + I.cross + "تم إلغاء الطلب</span>" : '<span class="od-chip s-completed">' + I.check + "تم الاستلام</span>";
    return '<article class="od-card dn' + (cx ? " cx" : "") + '" data-cid="' + o.cid + '"><div class="od-top"><div><b class="od-bon">' + (o.bon ? "طلب رقم " + o.bon : "طلب") + "</b><small>" + esc(o.d) + " · " + esc(o.t || "") +
      "</small></div>" + chip + "</div>" + invBlock(o) +
      '<div class="od-tot"><span>إجمالي الحساب</span><b>' + fmt(grandOf(o)) + "</b></div></article>";
  }
  var lastSig = "";
  function render() {
    var box = $("od-active"); if (!box) return;
    var act = list.filter(function (o) { return !isDone(o); }), dn = list.filter(isDone);
    var a = act.length ? act.map(activeCard).join("") : '<div class="od-empty">لا توجد أي طلبات حالياً جاري توصيلها</div>';
    var d = dn.length ? dn.map(doneCard).join("") : '<div class="od-empty sm">لسه مفيش طلبات اتستلمت</div>';
    var sig = a + "|" + d; if (sig === lastSig) return;       // مفيش تغيير: ما نعيدش الرسم (علشان الفاتورة المفتوحة ما تقفلش)
    lastSig = sig; box.innerHTML = a; $("od-done").innerHTML = d;
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-inv]"); if (!b) return;
    var id = b.getAttribute("data-inv"), box = b.closest(".invx"), on = !box.classList.contains("open");
    openInv[id] = on; box.classList.toggle("open", on); b.setAttribute("aria-expanded", on);
    b.querySelector(".invx-title").textContent = on ? "صيدلية عوف" : "افتح الفاتورة";
    lastSig = "";   // الرسم الجاي يتحدّث بالحالة الجديدة
  });
  // ===== تمييز الطلب الجديد (وميض برتقالي 5 مرات) =====
  var flashPend = null, flashCid = null, flashOn = false;
  function flash(cid) { flashPend = cid; }
  function flashNow() {
    if (!flashPend) return; flashCid = flashPend; flashPend = null; flashOn = true; lastSig = ""; render();
    var el = document.querySelector('[data-cid="' + flashCid + '"]');
    if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (x) {} }
    setTimeout(function () { flashOn = false; flashCid = null; lastSig = ""; render(); }, 5400);
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && flashPend) setTimeout(flashNow, 350); });
  function badge() {
    var n = list.filter(function (o) { return !isDone(o); }).length, b = $("odBadge");
    if (b) { b.textContent = n.toLocaleString("ar-EG"); b.hidden = !n; }
    if (n && !pollT) pollT = setInterval(function () { if (!document.hidden) sync(); }, 5000);
    if (!n && pollT) { clearInterval(pollT); pollT = null; }
  }

  // بيتنده عليها لما التبويب يتفتح
  var viewT = null;
  function open() {
    render(); sync(); push();
    clearInterval(viewT); viewT = setInterval(function () { if (document.body.dataset.view !== "orders") { clearInterval(viewT); return; } if (!document.hidden) { sync(); push(); } }, 5000);
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-chat]"); if (!b) return;
    e.preventDefault(); if (window.Chat) Chat.open(+b.getAttribute("data-chat"));
  });
  function byBon(bon) { for (var i = 0; i < list.length; i++) if (Number(list[i].bon) === Number(bon)) return list[i]; return null; }
  try {
    if (window.Chat) Chat.init({
      role: "customer", url: CFG.ORDERS_URL, history: true,
      creds: function (bon) { var o = byBon(bon); return { cid: o ? o.cid : "" }; },
      peer: function (bon) { var o = byBon(bon) || {}; return { name: o.pilotName ? "الطيار " + String(o.pilotName).trim().split(/\s+/).slice(0, 2).join(" ") : "", phone: tel(o.pilotPhone), sub: "طلب #" + (o.bon || "") }; },
      quick: ["هتوصل امتى؟", "أنا مستنيك 👋", "ممكن تتصل بيا؟", "شكراً 🌹"],
      onUnread: function () { lastSig = ""; render(); }
    });
  } catch (e) {}
  window.addEventListener("online", function () { push(); sync(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { push(); sync(); } });
  render(); badge(); push(); sync();
  function reset() { list = []; openInv = {}; lastSig = ""; save(); render(); badge(); }
  function cids() { return list.filter(function (o) { return o.cid; }).map(function (o) { return o.cid; }); }
  window.Orders = { byBon: byBon, cids: cids, whenBon: whenBon, reset: reset, add: add, open: open, sync: sync, render: render, flash: flash, flashNow: flashNow };
})();

