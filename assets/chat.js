/* شات العميل ↔ المندوب - صيدلية عوف
 * ملف واحد بنفس الكود في تطبيق العميل وتطبيق المندوب (assets/chat.js) + chat.css.
 *  Chat.init({ role:'customer'|'rider', url, creds(bon), peer(bon), history:true|false, quick:[...] })
 *  Chat.open(bon) · Chat.feed(mapFromServer) · Chat.unread(bon) · Chat.back() · Chat.isOpen()
 * نصوص + صور (كاميرا/معرض) + رسائل صوتية + جاري الكتابة + علامات الصح + كاش محلي + إرسال مؤجّل لو النت واقع + بانر وإشعارات.
 */
(function (root) {
  "use strict";
  var Chat = root.Chat = {};
  var O = { role: "customer", url: "", creds: function () { return {}; }, peer: function () { return {}; }, history: false, quick: [], onUnread: null };
  var S = null;                      // حالة الشات المفتوح حاليًا
  var OUT = {};                      // الرسايل المستنية الإرسال لكل بون (النصوص بتتخزن في الجهاز)
  var UN = {}, SEEN = {}, BANNER = null;      // غير المقروء + آخر رسالة معروفة لكل بون
  var DOM = null, layers = [], audioCur = null, mediaMem = {}, mediaQ = [], mediaBusy = 0, actx = null;
  var MAX_LOCAL = 300, SYNC_MS = 1200;

  // ---------- أدوات ----------
  var $ = function (s, r) { return (r || DOM).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ld = function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var sv = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var rmk = function (k) { try { localStorage.removeItem(k); } catch (e) {} };
  var K = function (bon) { return "ouf_chat1_" + O.role + "_" + bon; };
  var KOUT = function () { return "ouf_chat1_out_" + O.role; };
  var now = Date.now;
  var num = function (n) { try { return Number(n).toLocaleString("ar-EG"); } catch (e) { return String(n); } };
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function newCli() { return "c" + now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function plug(n) { try { return root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins[n]; } catch (e) { return null; } }

  var I = {
    back: '<path d="M9 5l7 7-7 7"/>', phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    clip: '<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.7 3.7 0 0 1 5.2 5.2l-8.9 8.9a1.8 1.8 0 0 1-2.6-2.6l8.2-8.2"/>',
    cam: '<path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.6"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    send: '<path d="M21.5 3.5L2.8 10.6l7.3 2.9 2.9 7.3z"/><path d="M10.1 13.5l11.4-10"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
    reply: '<path d="M10 8V4L3 11l7 7v-4.2c5.2 0 8.4 1.5 11 5.2-.8-5.8-4-10.4-11-11z" fill="currentColor" stroke="none"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M7 4h3.4v16H7zM13.6 4H17v16h-3.4z" fill="currentColor" stroke="none"/>',
    close: '<path d="M5 5l14 14M19 5L5 19"/>', down: '<path d="M6 9l6 6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>', warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', bike: '<circle cx="5" cy="16" r="3"/><circle cx="19" cy="16" r="3"/><path d="M7.5 14h5l4-4H10.5M12 14l-4-4"/><path d="M13 6h2l1.5 3 2 4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'
  };
  var ic = function (n, c) { return '<svg viewBox="0 0 24 24" class="ci' + (c ? " " + c : "") + '" aria-hidden="true">' + (I[n] || "") + "</svg>"; };
  var TICK = {
    pend: '<svg viewBox="0 0 16 16" class="tk pend"><circle cx="8" cy="8" r="5.6"/><path d="M8 4.8V8l2.2 1.4"/></svg>',
    sent: '<svg viewBox="0 0 16 16" class="tk sent"><path d="M3.2 8.6l3 3 6.6-7"/></svg>',
    del: '<svg viewBox="0 0 20 16" class="tk del"><path d="M1.6 8.6l3 3 6.6-7M8.4 11.2l1 .4 7.6-8"/></svg>',
    read: '<svg viewBox="0 0 20 16" class="tk read"><path d="M1.6 8.6l3 3 6.6-7M8.4 11.2l1 .4 7.6-8"/></svg>',
    fail: '<svg viewBox="0 0 16 16" class="tk fail"><circle cx="8" cy="8" r="6"/><path d="M8 4.6v4.2M8 11h.01"/></svg>'
  };

  // ---------- وقت ----------
  function fmtTime(ts) { try { return new Date(ts).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
  function dayLabel(ts) {
    var t = now(), k = dayKey(ts);
    if (k === dayKey(t)) return "اليوم"; if (k === dayKey(t - 864e5)) return "أمس";
    try { return new Date(ts).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return ""; }
  }
  function ago(ts) {
    var m = Math.floor((now() - ts) / 60000);
    if (m < 1) return "منذ لحظات"; if (m < 60) return "منذ " + (m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : num(m) + (m <= 10 ? " دقايق" : " دقيقة"));
    var h = Math.floor(m / 60); if (h < 24) return "منذ " + (h === 1 ? "ساعة" : h === 2 ? "ساعتين" : num(h) + (h <= 10 ? " ساعات" : " ساعة"));
    return "منذ أكتر من يوم";
  }
  function dur(s) { s = Math.max(0, Math.round(s || 0)); return num(Math.floor(s / 60)) + ":" + (s % 60 < 10 ? "٠" : "") + num(s % 60); }

  // ---------- صوت ----------
  function tone(kind) {
    try {
      if (!actx) actx = new (root.AudioContext || root.webkitAudioContext)(); if (actx.state === "suspended") actx.resume();
      var seq = kind === "out" ? [[620, 0, .07]] : [[880, 0, .08], [1175, .09, .12]], t0 = actx.currentTime;
      seq.forEach(function (n) { var o = actx.createOscillator(), g = actx.createGain(); o.type = "sine"; o.frequency.value = n[0]; g.gain.setValueAtTime(.0001, t0 + n[1]); g.gain.exponentialRampToValueAtTime(.22, t0 + n[1] + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + n[1] + n[2]); o.connect(g); g.connect(actx.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + .02); });
    } catch (e) {}
  }

  // ---------- الشبكة ----------
  function post(action, payload, ms) {
    var body = {}, c = O.creds(payload && payload.bon) || {}, k;
    for (k in c) body[k] = c[k]; for (k in (payload || {})) body[k] = payload[k]; body.action = action;
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 20000);
    return fetch(O.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, status: "network", message: "مفيش اتصال بالنت" }; })
      .then(function (j) { clearTimeout(to); return j || { ok: false, status: "network" }; });
  }

  // ---------- الوسائط (صور/صوت): تحميل بالسكربت + كاش ----------
  var CS = null; try { CS = root.caches && root.caches.open ? root.caches.open("ouf-chat-media-v1") : null; } catch (e) { CS = null; }
  function b64ToBlob(b64, mime) { var bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime || "application/octet-stream" }); }
  function blobToB64(b) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(",")[1] || ""); }; r.onerror = no; r.readAsDataURL(b); }); }
  function mediaPut(fid, blob) { mediaMem[fid] = { url: URL.createObjectURL(blob), blob: blob }; if (CS) CS.then(function (c) { return c.put("/chatmedia/" + fid, new Response(blob, { headers: { "Content-Type": blob.type } })); }).catch(function () {}); }
  var mediaInfl = {};
  function mediaGet(bon, fid, mime) {
    if (mediaMem[fid]) return Promise.resolve(mediaMem[fid]);
    if (mediaInfl[fid]) return mediaInfl[fid];
    var pr = mediaGet2(bon, fid, mime); mediaInfl[fid] = pr;
    var clr = function () { delete mediaInfl[fid]; }; pr.then(clr, clr);
    return pr;
  }
  function mediaGet2(bon, fid, mime) {
    var fromCache = CS ? CS.then(function (c) { return c.match("/chatmedia/" + fid); }).then(function (r) { return r ? r.blob() : null; }).catch(function () { return null; }) : Promise.resolve(null);
    return fromCache.then(function (b) {
      if (b) { mediaMem[fid] = { url: URL.createObjectURL(b), blob: b }; return mediaMem[fid]; }
      return new Promise(function (ok) {
        mediaQ.push(function (done) {
          post("chatMedia", { bon: bon, fid: fid }, 45000).then(function (r) {
            if (r && r.ok && r.data) { var bl = b64ToBlob(r.data, r.mime || mime); mediaPut(fid, bl); ok(mediaMem[fid]); }
            else ok({ err: (r && r.status) || "fail", msg: r && r.message }); done();
          });
        }); pumpMedia();
      });
    });
  }
  function pumpMedia() { while (mediaBusy < 2 && mediaQ.length) { var f = mediaQ.shift(); mediaBusy++; f(function () { mediaBusy--; pumpMedia(); }); } }

  // ---------- ضغط الصور ----------
  function loadBitmap(file) {
    if (root.createImageBitmap) { try { return root.createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return root.createImageBitmap(file); }); } catch (e) {} }
    return new Promise(function (ok, no) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = u; });
  }
  function compress(file) {
    return loadBitmap(file).then(function (bm) {
      var w = bm.width || bm.naturalWidth, h = bm.height || bm.naturalHeight, tries = [[1280, .74], [1024, .66], [800, .6]], i = 0;
      function once() {
        var t = tries[i], sc = Math.min(1, t[0] / Math.max(w, h)), cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc)), cv = document.createElement("canvas");
        cv.width = cw; cv.height = ch; var g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch); g.drawImage(bm, 0, 0, cw, ch);
        return new Promise(function (ok) { cv.toBlob(function (b) { ok({ blob: b, w: cw, h: ch }); }, "image/jpeg", t[1]); }).then(function (r) {
          if (r.blob && r.blob.size > 650000 && i < tries.length - 1) { i++; return once(); } return r;
        });
      }
      return once();
    });
  }

  // =====================================================================
  //  الواجهة
  // =====================================================================
  function ensureDom() {
    if (DOM) return;
    DOM = el("div", "cht r-" + O.role); DOM.id = "cht"; DOM.hidden = true; DOM.setAttribute("dir", "rtl");
    DOM.innerHTML =
      '<div class="cht-hd"><button class="hb" data-a="back" aria-label="رجوع">' + ic("back") + '</button><div class="av" data-r="av"></div>' +
      '<div class="who" data-a="who"><em data-r="role"></em><b data-r="name"></b><small data-r="sub"></small></div>' +
      '<a class="hb call" data-r="call" aria-label="اتصال">' + ic("phone") + '</a></div>' +
      '<div class="cht-net" data-r="net" hidden>جاري الاتصال…</div>' +
      '<div class="cht-body" data-r="body"><div class="cht-list" data-r="list"></div></div>' +
      '<button class="cht-down" data-a="down" data-r="down" hidden>' + ic("down") + '<i data-r="dn"></i></button>' +
      '<div class="cht-quick" data-r="quick" hidden></div>' +
      '<div class="cht-note" data-r="note" hidden></div>' +
      '<div class="cht-rp" data-r="rp" hidden><div class="rq"></div><button class="rx" data-a="rpx" aria-label="إلغاء الرد">' + ic("close") + '</button></div>' +
      '<div class="cht-bar" data-r="bar">' +
      '<div class="inp"><textarea data-r="inp" rows="1" placeholder="اكتب رسالة…" maxlength="2000"></textarea>' +
      '<button class="ab" data-a="attach" aria-label="إرفاق">' + ic("clip") + '</button>' +
      '<button class="ab cm2" data-a="cam" aria-label="كاميرا" data-r="camb">' + ic("cam") + '</button></div>' +
      '<button class="sb mic" data-a="main" data-r="main" aria-label="تسجيل صوتي">' + ic("mic") + '</button></div>' +
      '<div class="cht-rec" data-r="rec" hidden><button class="rb del" data-a="rcancel" aria-label="إلغاء">' + ic("trash") + '</button>' +
      '<div class="rm"><i class="rd"></i><b data-r="rt">٠:٠٠</b><div class="lv" data-r="lv"></div></div>' +
      '<button class="sb" data-a="rsend" aria-label="إرسال">' + ic("send") + '</button></div>' +
      '<div class="cht-toast" data-r="toast"></div>' +
      '<input type="file" data-r="fcam" accept="image/*" capture="environment" hidden><input type="file" data-r="fgal" accept="image/*" multiple hidden>';
    document.body.appendChild(DOM);
    DOM.addEventListener("click", onClick);
    var inp = $('[data-r="inp"]');
    inp.addEventListener("input", onInput);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && root.matchMedia && matchMedia("(pointer:fine)").matches) { e.preventDefault(); sendFromInput(); } });
    inp.addEventListener("focus", function () { setTimeout(function () { if (S && atBottom(260)) scrollEnd(); }, 250); });
    $('[data-r="fcam"]').addEventListener("change", function (e) { pickFiles(e.target.files); e.target.value = ""; });
    $('[data-r="fgal"]').addEventListener("change", function (e) { pickFiles(e.target.files); e.target.value = ""; });
    var body = $('[data-r="body"]');
    body.addEventListener("scroll", onScroll, { passive: true });
    hookSwipe(body);
    body.addEventListener("click", function (e) { var q = e.target.closest(".rq[data-rid]"); if (q) jumpTo(Number(q.getAttribute("data-rid"))); });
    // ضغطة مطوّلة على الرسالة = نسخ
    var lp = null;
    body.addEventListener("pointerdown", function (e) { var m = e.target.closest(".cm.txt"); if (!m) return; var x = e.clientX, y = e.clientY; lp = setTimeout(function () { lp = null; msgMenu(m, x, y); }, 520); });
    ["pointerup", "pointercancel", "pointermove"].forEach(function (n) { body.addEventListener(n, function (e) { if (lp && (n !== "pointermove" || Math.abs(e.movementX) + Math.abs(e.movementY) > 6)) { clearTimeout(lp); lp = null; } }, { passive: true }); });
    if (root.visualViewport) { var fit = function () { DOM.style.setProperty("--vvh", root.visualViewport.height + "px"); DOM.style.setProperty("--vvt", root.visualViewport.offsetTop + "px"); if (S && atBottom(300)) scrollEnd(); }; root.visualViewport.addEventListener("resize", fit); root.visualViewport.addEventListener("scroll", fit); fit(); }
    document.addEventListener("visibilitychange", function () { if (!S) return; if (document.hidden) { stopTyping(); } else { kick(); } });
    root.addEventListener("online", function () { flushAll(); if (S) kick(); });
    root.addEventListener("popstate", function (e) {
      if (skipPop) { skipPop = false; return; }
      if (!S) return; if (e.state && e.state.chat) return;
      if (layers.length) { popLayer(true); pushState(); return; }
      closeUI(true);
    });
  }

  function onClick(e) {
    var a = e.target.closest("[data-a]"), u = e.target.closest("a[data-u]");
    if (u) { e.preventDefault(); openUrl(u.getAttribute("data-u")); return; }
    var imEl = e.target.closest(".im[data-id]"); if (imEl && !a) { viewImage(imEl); return; }
    if (e.target.closest(".mtip")) return;
    if (!a) { var f = e.target.closest(".tk.fail"); if (f) { var row = f.closest(".cm"); retryItem(row && row.dataset.cli); } return; }
    var act = a.getAttribute("data-a");
    if (act === "back") Chat.back(); else if (act === "down") scrollEnd(true); else if (act === "attach") attachSheet(); else if (act === "cam") { var fc = $('[data-r="fcam"]'); if (fc) fc.click(); }
    else if (act === "main") { var has = $('[data-r="inp"]').value.trim(); if (has) sendFromInput(); else startRec(); }
    else if (act === "rpx") { if (S) S.reply = null; rpBar(); } else if (act === "rcancel") stopRec(false); else if (act === "rsend") stopRec(true);
    else if (act === "q") sendText(a.getAttribute("data-t"));
  }
  function openUrl(u) {
    try { var A = plug("App"); if (A && A.openUrl) { A.openUrl({ url: u }); return; } } catch (e) {}
    try { root.open(u, "_blank"); } catch (e2) {}
  }
  function toast(t, ms) { var e = $('[data-r="toast"]'); e.textContent = t; e.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(function () { e.classList.remove("on"); }, ms || 2600); }

  // ---------- طبقات (نوافذ فوق الشات) ----------
  function pushLayer(node, onClose) { layers.push({ node: node, onClose: onClose }); DOM.appendChild(node); requestAnimationFrame(function () { node.classList.add("on"); }); }
  function popLayer(fromPop) {
    var l = layers.pop(); if (!l) return false;
    l.node.classList.remove("on"); setTimeout(function () { if (l.node.parentNode) l.node.parentNode.removeChild(l.node); }, 200);
    if (l.onClose) try { l.onClose(); } catch (e) {}
    return true;
  }
  var skipPop = false;
  function pushState() {
    if (!O.history) return;
    try { var s = history.state || {}; if (s.chat) return; history.pushState({ d: (typeof s.d === "number" ? s.d : 0) + 1, v: s.v, c: s.c, ov: 1, chat: 1 }, ""); } catch (e) {}
  }

  // ---------- فتح/قفل ----------
  Chat.isOpen = function () { return !!S; };
  Chat.back = function () {
    if (!S) return false;
    if (layers.length) { popLayer(); return true; }
    closeUI(); return true;
  };
  function peerInfo(bon) { var p = {}; try { p = O.peer(bon) || {}; } catch (e) {} return p; }
  Chat.open = function (bon) {
    bon = Number(bon); if (!bon) return;
    if (S && S.bon === bon) return;
    if (S) closeUI(true);
    ensureDom();
    var c = ld(K(bon), null) || {}, p = peerInfo(bon);
    S = { bon: bon, items: [], byId: {}, byCli: {}, last: c.last || 0, myRead: c.myRead || 0, peerRead: c.peerRead || 0, peerDel: c.peerDel || 0, online: false, typing: "", seen: 0,
      closed: false, waiting: false, name: p.name || c.name || "", phone: p.phone || c.phone || "", sub: p.sub || "", net: true, syncing: false, again: false, timer: null, lastAct: now(), first: true,
      wasTyping: false, readCand: 0, newCount: 0, divider: false, divId: 0, lastDay: "", typEl: null, hasMsgs: false };
    var list = $('[data-r="list"]'); list.innerHTML = "";
    $('[data-r="inp"]').value = ""; autoGrow(); mainBtn();
    $('[data-r="note"]').hidden = true; $('[data-r="bar"]').hidden = false; $('[data-r="rec"]').hidden = true; $('[data-r="net"]').hidden = true; $('[data-r="down"]').hidden = true;
    rpBar(); header();
    DOM.hidden = false; document.documentElement.classList.add("cht-lock");
    requestAnimationFrame(function () { DOM.classList.add("on"); });
    pushState();
    (c.msgs || []).forEach(function (m) { addItem(m, true); });
    (OUT[bon] || []).forEach(function (m) { addItem(m, true); });
    emptyHint(); scrollEnd(false); quickBar();
    UN[bon] = 0; badges();
    kick();
    flushAll();
  };
  Chat.openByBon = Chat.open;
  function closeUI(fromPop) {
    if (!S) return;
    while (layers.length) popLayer(true);
    stopRec(false, true); stopTyping(); persist(true);
    clearTimeout(S.timer);
    if (audioCur) { try { audioCur.pause(); } catch (e) {} audioCur = null; }
    var bon = S.bon; S = null;
    DOM.classList.remove("on"); document.documentElement.classList.remove("cht-lock");
    setTimeout(function () { if (!S) DOM.hidden = true; }, 220);
    if (O.history && !fromPop && history.state && history.state.chat) { skipPop = true; try { history.back(); } catch (e) {} }
    if (O.onUnread) try { O.onUnread(UN); } catch (e2) {}
  }

  function cleanName(n) {
    var w = String(n || "").replace(/^(الطيار|المندوب|العميل)\s+/, "").trim().split(/\s+/), o = [];
    w.forEach(function (x) { if (x && o[o.length - 1] !== x) o.push(x); });
    return o.join(" ");
  }
  function nameUnits(nm) {          // "عبد" + الاسم اللي بعده = اسم واحد (عبد الله / عبد الرحمن...)
    var w = String(nm).split(/\s+/).filter(Boolean), u = [];
    for (var i = 0; i < w.length; i++) {
      if (/^عبد$/.test(w[i]) && i + 1 < w.length) { u.push(w[i] + " " + w[i + 1]); i++; } else u.push(w[i]);
    }
    return u;
  }
  function fitName(nm) {
    var el_ = $('[data-r="name"]'), w = nameUnits(nm), n = Math.min(w.length, 3);      // أول 3 أسماء بس
    function put() { el_.textContent = w.slice(0, n).join(" "); }
    put();
    var tries = 0;
    (function fit() { if (!el_.clientWidth) { if (tries++ < 8) setTimeout(fit, 80); return; } while (n > 2 && el_.scrollWidth > el_.clientWidth + 1) { n--; put(); } })();      // لو لسه طويل: أول اسمين
  }
  function header() {
    var p = peerInfo(S.bon), nm = cleanName(S.name || p.name) || (O.role === "customer" ? "المندوب" : "العميل"), ph = S.phone || p.phone || "";
    var lbl = O.role === "customer" ? "المندوب" : "العميل";
    $('[data-r="role"]').textContent = lbl; fitName(nm);
    var av = $('[data-r="av"]'); av.innerHTML = O.role === "customer" ? ic("bike") : ic("user");
    var call = $('[data-r="call"]'); if (ph) { call.href = "tel:" + ph; call.hidden = false; } else call.hidden = true;
    subline();
  }
  function subline() {
    if (!S) return; var t = "", cls = "";
    if (!S.net) { t = "غير متصل بالإنترنت"; cls = "off"; }
    else if (S.typing === "rec") { t = "بيسجّل رسالة صوتية…"; cls = "act"; }
    else if (S.typing) { t = "بيكتب الآن…"; cls = "act"; }
    else if (S.online) { t = "متصل الآن"; cls = "on"; }
    else if (S.seen) t = "آخر ظهور " + ago(S.seen);
    var s = $('[data-r="sub"]'); s.className = cls;
    s.innerHTML = '<span class="bn">#' + esc(String(S.bon)) + "</span>" + (t ? '<span class="st">' + esc(t) + "</span>" : "");
  }

  // ---------- عناصر الرسايل ----------
  function linkify(t) {
    return esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]،؟])/g, function (u) { return '<a data-u="' + u + '" class="lk">' + u + "</a>"; }).replace(/\n/g, "<br>");
  }
  function tickState(m) {
    if (m.fail) return "fail"; if (!m.id) return "pend";
    if (m.id <= S.peerRead) return "read"; if (m.id <= S.peerDel || S.online) return "del"; return "sent";
  }
  function metaHtml(m, mine) { return '<span class="mt"><time>' + fmtTime(m.ts) + "</time>" + (mine ? '<span class="tkw">' + TICK[tickState(m)] + "</span>" : "") + "</span>"; }
  function bars(pk, n) {
    var out = "", a = pk && pk.length ? pk : null;
    for (var i = 0; i < n; i++) { var v = a ? a[Math.min(a.length - 1, Math.floor(i * a.length / n))] : 30 + ((i * 37) % 50); out += '<i style="height:' + Math.max(12, Math.min(100, v)) + '%"></i>'; }
    return out;
  }
  function buildMsg(m) {
    var mine = m.from === O.role, sys = m.kind === "sys" || m.from === "system";
    var e = el("div", "cm " + (sys ? "sys" : mine ? "me" : "them") + (m.kind === "text" ? " txt" : ""));
    if (m.id) e.dataset.id = m.id; if (m.cli) e.dataset.cli = m.cli;
    if (sys) { e.innerHTML = "<span>" + esc(m.text) + "</span>"; return e; }
    var b = el("div", "b " + (m.kind || "text"));
    if (m.kind === "image") {
      var ar = (m.w && m.h) ? m.w / m.h : 1; ar = Math.max(.6, Math.min(1.8, ar));
      var w = ar >= 1 ? 232 : Math.round(232 * ar + 40 * (1 - ar));
      b.innerHTML = '<div class="im" data-id="' + (m.id || "") + '" style="aspect-ratio:' + ar.toFixed(3) + ';width:' + Math.min(w, 250) + 'px"><div class="sk"></div><img alt="" draggable="false"><div class="up"><i class="spin"></i></div></div>' +
        (m.text ? '<div class="tx cap">' + linkify(m.text) + "</div>" : "") + metaHtml(m, mine);
      if (m.text) b.classList.add("hascap");
    } else if (m.kind === "audio") {
      b.classList.add("hasau");
      var sv = '<div class="slot"><span class="sv">' + ic(m.from === "rider" ? "bike" : "user") + '<i class="mb">' + ic("mic") + '</i></span><button class="as" title="السرعة">١×</button></div>';
      var pl = '<button class="ap" aria-label="تشغيل">' + ic("play") + '</button>';
      var bz = bars(m.pk, 44), am = '<div class="am"><div class="aw"><div class="wb"><div class="wg">' + bz + '</div><div class="wc">' + bz + '</div><b class="wd"></b></div></div><div class="ar">' + metaHtml(m, mine) + '<span class="ad">' + dur(m.dur) + '</span></div></div>';
      b.innerHTML = '<div class="au">' + (mine ? am + pl + sv : sv + am + pl) + "</div>";
    } else {
      b.innerHTML = '<div class="tx">' + linkify(m.text) + "</div>" + metaHtml(m, mine);
    }
    if (m.rp && !sys) b.insertAdjacentHTML("afterbegin", rqHtml(m.rp));
    if (!sys) e.insertAdjacentHTML("afterbegin", '<span class="swi">' + ic("reply") + "</span>");
    e.appendChild(b);
    return e;
  }
  // ---------- الرد على رسالة (اقتباس) ----------
  function snip(m) {
    if (m.kind === "image") return "📷 " + (m.text ? String(m.text).slice(0, 60) : "صورة");
    if (m.kind === "audio") return "🎤 رسالة صوتية" + (m.dur ? " (" + dur(m.dur) + ")" : "");
    return String(m.text || "").replace(/\s+/g, " ").slice(0, 90);
  }
  function rqName(f) { return f === O.role ? "أنت" : (O.role === "customer" ? "المندوب" : "العميل"); }
  function rqHtml(r) { return '<div class="rq" data-rid="' + (Number(r.id) || 0) + '"><b>' + esc(rqName(r.f)) + "</b><span>" + esc(r.t || snip({ kind: r.k })) + "</span></div>"; }
  function rpBar() {
    var bar = $('[data-r="rp"]'); if (!bar) return;
    if (!S || !S.reply) { bar.hidden = true; return; }
    bar.querySelector(".rq").innerHTML = "<b>" + esc(rqName(S.reply.f)) + "</b><span>" + esc(S.reply.t || snip({ kind: S.reply.k })) + "</span>";
    bar.hidden = false;
  }
  function startReply(m) {
    if (!S || !m || !m.id || S.closed) return;
    S.reply = { id: m.id, f: m.from, k: m.kind, t: snip(m) }; rpBar();
    try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
    var i = $('[data-r="inp"]'); if (i) setTimeout(function () { i.focus(); }, 40);
  }
  function jumpTo(id) {
    var t = S && S.byId[id]; if (!t || !t.el) { toast("الرسالة الأصلية مش موجودة هنا"); return; }
    var b = body_(); b.scrollTo ? b.scrollTo({ top: Math.max(0, t.el.offsetTop - b.clientHeight / 3), behavior: "smooth" }) : (b.scrollTop = t.el.offsetTop);
    t.el.classList.remove("hl"); void t.el.offsetWidth; t.el.classList.add("hl"); setTimeout(function () { if (t.el) t.el.classList.remove("hl"); }, 1500);
  }
  function hookSwipe(body) {
    var sw = null;
    body.addEventListener("touchstart", function (e) {
      sw = null; if (e.touches.length !== 1 || !S) return;
      var row = e.target.closest(".cm"); if (!row || row.classList.contains("sys") || e.target.closest(".aw,.ap,.as,a,.rq,img,.up")) return;
      var t = e.touches[0]; sw = { row: row, x: t.clientX, y: t.clientY, dx: 0, lock: 0 };
    }, { passive: true });
    body.addEventListener("touchmove", function (e) {
      if (!sw) return; var t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
      if (!sw.lock) { if (Math.abs(dy) > 9 && Math.abs(dy) >= Math.abs(dx)) { sw = null; return; } if (dx > 10 && dx > Math.abs(dy) * 1.4) sw.lock = 1; else return; }
      dx = Math.max(0, Math.min(dx, 120)); sw.dx = dx; var mv = dx < 70 ? dx : 70 + (dx - 70) * 0.25;
      sw.row.style.transition = "none"; sw.row.classList.add("sw"); sw.row.style.setProperty("--sx", mv + "px"); sw.row.classList.toggle("go", dx >= 64);
    }, { passive: true });
    var end = function () {
      if (!sw) return; var row = sw.row, go = sw.dx >= 64 && sw.lock; sw = null;
      row.style.transition = ""; row.style.setProperty("--sx", "0px"); row.classList.remove("sw", "go");
      if (go) { var id = Number(row.dataset.id) || 0; startReply(S && S.byId[id]); }
    };
    body.addEventListener("touchend", end, { passive: true }); body.addEventListener("touchcancel", end, { passive: true });
  }
  function addItem(m, quiet) {
    if (!S) return null;
    var list = $('[data-r="list"]'), prev = S.items.length ? S.items[S.items.length - 1] : null;
    // فاصل اليوم
    var dk = dayKey(m.ts || now());
    if (dk !== S.lastDay) { S.lastDay = dk; var d = el("div", "cd", "<span>" + dayLabel(m.ts || now()) + "</span>"); d.dataset.day = dk; insertBeforeTyping(list, d); prev = null; }
    var e = buildMsg(m); m.el = e;
    if (!prev || prev.from !== m.from || m.kind === "sys" || prev.kind === "sys" || (m.ts - prev.ts) > 120000) e.classList.add("first");
    if (!quiet) e.classList.add("anim");
    insertBeforeTyping(list, e);
    S.items.push(m); if (m.id) S.byId[m.id] = m; if (m.cli) S.byCli[m.cli] = m;
    if (m.kind === "image") hookImage(m); else if (m.kind === "audio") hookAudio(m);
    if (!m.id && m.kind === "image" && m.localUrl) { var im = e.querySelector("img"); im.src = m.localUrl; im.classList.add("ld"); }
    S.hasMsgs = true; var h = $(".cht-empty", list); if (h) h.remove();
    return e;
  }
  function insertBeforeTyping(list, node) { if (S.typEl && S.typEl.parentNode === list) list.insertBefore(node, S.typEl); else list.appendChild(node); }
  function emptyHint() {
    if (!S || S.hasMsgs) return; var list = $('[data-r="list"]');
    if (!$(".cht-empty", list)) { var nm = S.name || (O.role === "customer" ? "المندوب" : "العميل"); list.appendChild(el("div", "cht-empty", '<div class="ei">' + ic("chat") + "</div><b>ابدأ المحادثة مع " + esc(nm) + "</b><small>رسائلك محفوظة وبتفضل موجودة لحد ما الطلب يتسلّم</small>")); }
  }
  function refreshTicks() {
    if (!S) return;
    S.items.forEach(function (m) {
      if (m.from !== O.role || !m.el) return; var w = m.el.querySelector(".tkw"); if (!w) return;
      var st = tickState(m), cur = w.getAttribute("data-s"); if (cur !== st) { w.setAttribute("data-s", st); w.innerHTML = TICK[st]; m.el.classList.toggle("failed", st === "fail"); }
    });
  }
  function bindMsg(m, srv) {          // رسالة مبعوتة اتأكدت من السيرفر
    m.id = srv.id; m.ts = srv.ts || m.ts; if (srv.fid) { m.fid = srv.fid; m.mime = srv.mime; }
    m.pending = false; m.fail = false;
    if (m.el) { m.el.dataset.id = m.id; var t = m.el.querySelector("time"); if (t) t.textContent = fmtTime(m.ts); var up = m.el.querySelector(".up"); if (up) up.classList.remove("on"); }
    S.byId[m.id] = m;
    if (m.kind === "image" && m.localBlob && m.fid) mediaPut(m.fid, m.localBlob);
    if (m.kind === "audio" && m.localBlob && m.fid) mediaPut(m.fid, m.localBlob);
    if (m.blobFree) { m.localBlob = null; }
  }

  // ---------- صور ----------
  var io = null;
  function hookImage(m) {
    var box = m.el.querySelector(".im"), img = box.querySelector("img"), sk = box.querySelector(".sk"), up = box.querySelector(".up");
    if (!m.id) { up.classList.add("on"); }
    function show(src) { img.onload = function () { img.classList.add("ld"); sk.classList.add("off"); }; img.src = src; }
    if (m.localUrl) { show(m.localUrl); return; }
    if (!m.fid) return;
    box.dataset.fid = m.fid;
    if (!io && root.IntersectionObserver) io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); en.target._go && en.target._go(); } }); }, { rootMargin: "300px" });
    var go = function () {
      mediaGet(S && S.bon, m.fid, m.mime).then(function (r) { if (r && r.url) { m.localUrl = r.url; show(r.url); } else { sk.classList.add("err"); sk.textContent = (r && r.err === "expired") ? "انتهت صلاحية الصورة" : "تعذّر تحميل الصورة"; sk.onclick = function () { sk.classList.remove("err"); sk.textContent = ""; go(); }; } });
    };
    box._go = go; if (io) io.observe(box); else go();
  }
  function viewImage(box) {
    var img = box.querySelector("img"); if (!img || !img.src || !img.classList.contains("ld")) return;
    var v = el("div", "cht-view", '<button class="vc" aria-label="إغلاق">' + ic("close") + '</button><div class="vs"><img alt=""></div>');
    v.querySelector("img").src = img.src; var st = { s: 1, x: 0, y: 0 }, vi = v.querySelector("img"), pts = {}, pd = 0, last = 0, drag = null;
    function ap() { vi.style.transform = "translate(" + st.x + "px," + st.y + "px) scale(" + st.s + ")"; }
    v.querySelector(".vc").onclick = function () { popLayer(); };
    var vs = v.querySelector(".vs");
    vs.addEventListener("pointerdown", function (e) { pts[e.pointerId] = e; try { vs.setPointerCapture(e.pointerId); } catch (x) {} var ks = Object.keys(pts); if (ks.length === 2) { pd = Math.hypot(pts[ks[0]].clientX - pts[ks[1]].clientX, pts[ks[0]].clientY - pts[ks[1]].clientY); } else { drag = { x: e.clientX - st.x, y: e.clientY - st.y, moved: false }; var t = now(); if (t - last < 300) { st.s = st.s > 1 ? 1 : 2.5; if (st.s === 1) { st.x = 0; st.y = 0; } ap(); } last = t; } });
    vs.addEventListener("pointermove", function (e) { if (!pts[e.pointerId]) return; pts[e.pointerId] = e; var ks = Object.keys(pts); if (ks.length === 2) { var d = Math.hypot(pts[ks[0]].clientX - pts[ks[1]].clientX, pts[ks[0]].clientY - pts[ks[1]].clientY); if (pd) { st.s = Math.max(1, Math.min(5, st.s * d / pd)); ap(); } pd = d; } else if (drag && st.s > 1) { st.x = e.clientX - drag.x; st.y = e.clientY - drag.y; ap(); } });
    var up = function (e) { delete pts[e.pointerId]; pd = 0; drag = null; if (st.s <= 1.02) { st.s = 1; st.x = 0; st.y = 0; ap(); } };
    vs.addEventListener("pointerup", up); vs.addEventListener("pointercancel", up);
    pushLayer(v);
  }

  // ---------- صوت (تشغيل) ----------
  function hookAudio(m) {
    var root_ = m.el, btn = root_.querySelector(".ap"), wave = root_.querySelector(".aw"), tm = root_.querySelector(".ad"), spd = root_.querySelector(".as"), au = null, rate = 1;
    var wb = root_.querySelector(".wb");
    function ui(playing) { btn.innerHTML = ic(playing ? "pause" : "play"); root_.classList.toggle("playing", playing); if (playing) root_.classList.add("heard"); }
    var loading = false, want = false, raf = 0;
    function setProg(p) { wb.style.setProperty("--p", (p * 100).toFixed(2) + "%"); }
    function curP() { var d = au && au.duration && isFinite(au.duration) ? au.duration : (m.dur || 1); return Math.min(1, au.currentTime / d); }
    function loop() { if (!au || au.paused) { raf = 0; return; } if (!scrub) setProg(curP()); raf = requestAnimationFrame(loop); }
    function attach_(r) {
      m.localUrl = r.url; au = new Audio(); au.preload = "auto"; au.src = r.url;
      au.addEventListener("timeupdate", function () { if (!scrub) tm.textContent = dur(au.currentTime); });
      au.addEventListener("play", function () { if (!raf) raf = requestAnimationFrame(loop); });
      au.addEventListener("ended", function () { ui(false); setProg(0); tm.textContent = dur(m.dur); root_.classList.add("heard"); });
      au.addEventListener("pause", function () { ui(false); });
      au.addEventListener("playing", function () { ui(true); });
      au.addEventListener("error", function () { ui(false); au = null; m.localUrl = ""; toast("جهازك مش بيدعم تشغيل الرسالة دي"); });
    }
    function load() {
      if (au) return Promise.resolve(au);
      if (loading) return loading;
      var src = m.localUrl ? Promise.resolve({ url: m.localUrl }) : (m.fid ? mediaGet(S && S.bon, m.fid, m.mime) : Promise.reject());
      btn.classList.add("busy");
      loading = src.then(function (r) {
        btn.classList.remove("busy"); loading = false;
        if (!r || !r.url) { want = false; toast(r && r.err === "expired" ? "انتهت صلاحية الرسالة الصوتية" : "تعذّر تحميل الرسالة الصوتية"); return null; }
        if (!au) attach_(r); return au;
      }).catch(function () { btn.classList.remove("busy"); loading = false; want = false; return null; });
      return loading;
    }
    function ensure() { return load(); }
    function playNow(a) {
      if (audioCur && audioCur !== a) { try { audioCur.pause(); } catch (e) {} }
      audioCur = a; a.playbackRate = rate; var pr = a.play(); ui(true);
      if (pr && pr.catch) pr.catch(function () { ui(false); });
    }
    btn.onclick = function (ev) {
      ev.stopPropagation();
      if (au) { if (!au.paused) { au.pause(); return; } playNow(au); return; }
      if (loading) { want = !want; btn.classList.toggle("want", want); return; }      // لسه بيتحمّل: الضغطات الزيادة متلغيش التشغيل
      want = true; load().then(function (a) { if (a && want) { want = false; playNow(a); } });
    };
    var scrub = false, sp = 0, sid = null;
    function pAt(x) { var r = wave.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left - 7) / (r.width - 14))); }
    function dTot() { return au && au.duration && isFinite(au.duration) ? au.duration : (m.dur || 0); }
    function applySeek() { var d = dTot(); if (au && d) { try { au.currentTime = d * sp; } catch (e) {} } }
    wave.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation(); scrub = true; sid = ev.pointerId; sp = pAt(ev.clientX); setProg(sp); tm.textContent = dur((m.dur || 0) * sp);
      try { wave.setPointerCapture(ev.pointerId); } catch (e) {}
      root_.classList.add("scrub"); if (!au) load();
    });
    wave.addEventListener("pointermove", function (ev) {
      if (!scrub || ev.pointerId !== sid) return; sp = pAt(ev.clientX); setProg(sp); tm.textContent = dur(dTot() * sp || (m.dur || 0) * sp);
    });
    var endScrub = function (ev) {
      if (!scrub || (ev && ev.pointerId !== sid)) return; scrub = false; root_.classList.remove("scrub");
      if (au) applySeek(); else load().then(function () { applySeek(); });
    };
    wave.addEventListener("pointerup", endScrub); wave.addEventListener("pointercancel", endScrub);
    wave.addEventListener("click", function (ev) { ev.stopPropagation(); });
    spd.onclick = function (ev) { ev.stopPropagation(); rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; spd.textContent = rate === 1 ? "١×" : rate === 1.5 ? "١٫٥×" : "٢×"; if (au) au.playbackRate = rate; };
    if (m.fid || m.localUrl) load().then(function (a) { if (a && want) { want = false; playNow(a); } });         // تحميل مسبق + تجهيز المشغّل
  }

  // ---------- قايمة النسخ ----------
  function msgMenu(msgEl, x, y) {
    var it = S && S.items.filter(function (m) { return m.el === msgEl; })[0]; if (!it || !it.text) return;
    var old = $(".mtip"); if (old) old.remove();
    var t = el("div", "mtip", '<button>نسخ</button>'); DOM.appendChild(t);
    t.style.top = Math.max(60, y - 54) + "px"; t.style.left = Math.max(10, Math.min(innerWidth - 90, x - 40)) + "px";
    vib(15);
    t.firstChild.onclick = function () { copyText(it.text); t.remove(); toast("اتنسخت الرسالة"); };
    setTimeout(function () { var off = function () { t.remove(); document.removeEventListener("pointerdown", off, true); }; document.addEventListener("pointerdown", off, true); }, 50);
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); return; } } catch (e) {}
    var a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch (e2) {} a.remove();
  }

  // ---------- التمرير ----------
  function body_() { return $('[data-r="body"]'); }
  function atBottom(px) { var b = body_(); return b.scrollHeight - b.scrollTop - b.clientHeight < (px || 90); }
  function scrollEnd(smooth) { var b = body_(); if (!b) return; if (smooth && b.scrollTo) b.scrollTo({ top: b.scrollHeight, behavior: "smooth" }); else b.scrollTop = b.scrollHeight; if (S) { S.newCount = 0; downBtn(); } }
  function onScroll() { if (!S) return; downBtn(); if (atBottom()) { S.newCount = 0; downBtn(); kickRead(); } }
  function downBtn() { var d = $('[data-r="down"]'), show = !atBottom(220); d.hidden = !show; var i = $('[data-r="dn"]'); i.textContent = S && S.newCount ? num(S.newCount) : ""; i.hidden = !(S && S.newCount); }

  // ---------- الكتابة والإرسال ----------
  function autoGrow() { var t = $('[data-r="inp"]'), mx = Math.max(96, Math.min(240, Math.round((root.innerHeight || 700) * 0.34))); t.style.height = "auto"; var h = Math.min(t.scrollHeight, mx); t.style.height = h + "px"; t.style.overflowY = t.scrollHeight > mx ? "auto" : "hidden"; var ib = t.parentNode; if (ib) ib.classList.toggle("tall", h > 30); }
  function mainBtn() {
    var has = !!$('[data-r="inp"]').value.trim(), b = $('[data-r="main"]'); b.classList.toggle("mic", !has); var cb = $('[data-r="camb"]'); if (cb) cb.hidden = has; b.innerHTML = ic(has ? "send" : "mic"); b.setAttribute("aria-label", has ? "إرسال" : "تسجيل صوتي"); quickBar();
  }
  function onInput() {
    autoGrow(); mainBtn(); if (!S) return; S.lastAct = now();
    var has = !!$('[data-r="inp"]').value.trim();
    if (has && !S.wasTyping) kick(); else if (!has && S.wasTyping) kick();
  }
  function stopTyping() { if (S && S.wasTyping) { post("chatSync", { bon: S.bon, after: S.last, vis: 0, typ: 0 }, 6000); S.wasTyping = false; } }
  function quickBar() {
    var q = $('[data-r="quick"]'); if (!S || !O.quick || !O.quick.length || S.closed || S.waiting || $('[data-r="inp"]').value.trim() || !$('[data-r="rec"]').hidden) { q.hidden = true; return; }
    if (!q.firstChild) q.innerHTML = O.quick.map(function (t) { return '<button data-a="q" data-t="' + esc(t) + '">' + esc(t) + "</button>"; }).join("");
    q.hidden = false;
  }
  function sendFromInput() { var i = $('[data-r="inp"]'), t = i.value.trim(); if (!t) return; i.value = ""; autoGrow(); mainBtn(); sendText(t); i.focus(); }
  function sendText(text) {
    if (!S) return; text = String(text || "").trim().slice(0, 2000); if (!text) return;
    queueMsg({ cli: newCli(), from: O.role, kind: "text", text: text, ts: now(), pending: true });
  }
  function queueMsg(m) {
    var bon = S.bon; m.bon = bon; if (S.reply) { m.rp = S.reply; S.reply = null; rpBar(); } (OUT[bon] = OUT[bon] || []).push(m); saveOut();
    addItem(m); scrollEnd(true); tone("out"); S.lastAct = now(); S.hasMsgs = true;
    if (S.wasTyping) { S.wasTyping = false; }
    flushAll(); kickSoon();
  }
  function saveOut() {
    var o = {}; Object.keys(OUT).forEach(function (b) { var a = OUT[b].filter(function (m) { return m.kind === "text" && !m.fail; }).map(function (m) { return { cli: m.cli, from: m.from, kind: "text", text: m.text, ts: m.ts, pending: true, bon: m.bon, rp: m.rp }; }); if (a.length) o[b] = a; });
    sv(KOUT(), o);
  }
  var flushing = false;
  function flushAll() {
    if (flushing) return;
    var bon = Object.keys(OUT).filter(function (b) { return OUT[b] && OUT[b].some(function (m) { return !m.fail && !m.sending; }); })[0]; if (!bon) return;
    var m = OUT[bon].filter(function (x) { return !x.fail && !x.sending; })[0];
    flushing = true; m.sending = true;
    var pay = { bon: Number(bon), kind: m.kind, text: m.text || "", cli: m.cli }, pre = Promise.resolve();
    if (m.rp) pay.rp = m.rp;
    if (m.kind !== "text") {
      pre = blobToB64(m.localBlob).then(function (b) { pay.data = b; pay.mime = (m.localBlob.type || m.mime || "").split(";")[0]; pay.w = m.w; pay.h = m.h; pay.dur = m.dur; pay.pk = m.pk; });
    }
    pre.then(function () { return post("chatSend", pay, m.kind === "text" ? 20000 : 90000); }).then(function (r) {
      m.sending = false; flushing = false;
      if (r && r.ok) {
        var srv = r.msg || { id: r.id, ts: now() };
        OUT[bon] = OUT[bon].filter(function (x) { return x !== m; }); saveOut();
        if (S && S.bon === Number(bon)) { bindMsg(m, srv); refreshTicks(); kickSoon(); }
      } else if (r && r.status === "network") {
        setTimeout(flushAll, 4000);
      } else {
        m.fail = true; saveOut();
        if (S && S.bon === Number(bon)) { refreshTicks(); toast((r && r.message) || "تعذّر إرسال الرسالة"); if (r && /closed|waiting|auth|not_yours|gone/.test(r.status || "")) { sync(); } }
      }
      flushAll();
    });
  }
  function retryItem(cli) {
    if (!S || !cli) return; var m = S.byCli[cli]; if (!m) return;
    if (m.kind !== "text" && !m.localBlob) { toast("اتمسح المرفق، ابعته تاني"); if (m.el) m.el.remove(); return; }
    m.fail = false; refreshTicks(); flushAll();
  }
  setInterval(function () { if (Object.keys(OUT).length) flushAll(); }, 6000);

  // ---------- المزامنة ----------
  function kick() { if (!S) return; clearTimeout(S.timer); sync(); }
  function kickSoon() { if (!S) return; clearTimeout(S.timer); S.timer = setTimeout(sync, 250); }
  function kickRead() { if (S && !S.syncing) { clearTimeout(S.timer); S.timer = setTimeout(sync, 150); } }
  function nextDelay() {
    var idle = now() - S.lastAct; if (S.typing || S.wasTyping) return 900;
    return idle < 25000 ? SYNC_MS : idle < 90000 ? 2400 : 4000;
  }
  function peerMax() { var mx = 0; S.items.forEach(function (m) { if (m.id && m.from !== O.role && m.from !== "system" && m.id > mx) mx = m.id; }); return mx; }
  function sync() {
    if (!S) return;
    if (S.syncing) { S.again = true; return; }
    if (document.hidden) { S.timer = setTimeout(sync, 3000); return; }
    S.syncing = true; var bon = S.bon, has = !!$('[data-r="inp"]').value.trim(), rec = !!S.recording;
    var typ = rec ? "rec" : has ? "typing" : (S.wasTyping ? 0 : undefined);
    var pm = peerMax(), canRead = !document.hidden && atBottom(140) && pm > S.myRead, readN = 0;
    if (canRead) S.items.forEach(function (m) { if (m.id && m.from !== O.role && m.from !== "system" && m.id > S.myRead && m.id <= pm) readN++; });
    var req = { bon: bon, after: S.last, vis: 1, read: canRead ? pm : 0, readN: readN };
    if (typ !== undefined) req.typ = typ;
    post("chatSync", req, 15000).then(function (r) {
      if (!S || S.bon !== bon) return;
      S.syncing = false; onSync(r, typ, canRead ? pm : 0);
      var again = S.again; S.again = false; clearTimeout(S.timer); S.timer = setTimeout(sync, again ? 120 : nextDelay());
    });
  }
  function onSync(r, typ, readSent) {
    if (!r || !r.ok) {
      if (r && r.status === "network") { if (S.net) { S.net = false; subline(); $('[data-r="net"]').hidden = false; } return; }
      if (r && /^(auth|not_yours|gone)$/.test(r.status || "")) { toast(r.message || "المحادثة مش متاحة"); setTimeout(function () { closeUI(); }, 900); }
      return;
    }
    if (!S.net) { S.net = true; $('[data-r="net"]').hidden = true; }
    if (typ === 0) S.wasTyping = false; else if (typ) S.wasTyping = true;
    var wasBottom = atBottom(140), incoming = 0, fresh = [];
    var msgs = (r.msgs || []).slice().sort(function (a, b) { return a.id - b.id; });
    if (S.first && S.divId === 0 && r.unread > 0) { S.divId = -1; }
    msgs.forEach(function (m) {
      if (S.byId[m.id]) return;
      var mine = m.from === O.role, pend = m.cli && S.byCli[m.cli];
      if (pend && !pend.id) { bindMsg(pend, m); S.byId[m.id] = pend; return; }
      if (pend && pend.id) { return; }
      if (S.divId === -1 && !mine && m.from !== "system" && m.id > (r.myRead || 0)) { S.divId = m.id; var d = el("div", "cud", "<span>رسائل جديدة</span>"); S.divEl = d; insertBeforeTyping($('[data-r="list"]'), d); }
      addItem(m, S.first); fresh.push(m); if (!mine && m.from !== "system") incoming++;
    });
    msgs.forEach(function (m) { if (m.id > S.last) S.last = m.id; });
    if (r.last && !msgs.length && r.last < S.last) { /* السيرفر اتصفّر: نبدأ من الأول */ S.last = r.last; }
    if (r.peer && r.peer.name) { S.name = r.peer.name; S.phone = r.peer.phone || S.phone; header(); }
    S.peerRead = Math.max(S.peerRead, r.peerRead || 0); S.peerDel = Math.max(S.peerDel, r.peerDel || 0);
    S.myRead = Math.max(S.myRead, r.myRead || 0, readSent && r.myRead ? r.myRead : 0);
    S.online = !!r.online; S.typing = r.typing || ""; S.seen = r.seen || 0;
    if (r.closed !== S.closed || r.waiting !== S.waiting) { S.closed = !!r.closed; S.waiting = !!r.waiting; composerState(); }
    subline(); refreshTicks(); typingBubble(wasBottom);
    if (fresh.length) {
      emptyHint();
      if (incoming) {
        if (!S.first) { tone("in"); vib(18); }
        if (wasBottom || S.first) scrollEnd(!S.first); else { S.newCount += incoming; downBtn(); }
      } else if (wasBottom) scrollEnd(false);
      persist();
    } else if (S.first) { emptyHint(); }
    if (S.first) { S.first = false; scrollEnd(false); composerState(); }
    UN[S.bon] = 0; UNsave(S.bon, r.last || S.last); badges();
  }
  function typingBubble(stick) {
    var list = $('[data-r="list"]');
    if (S.typing && !S.typEl) { S.typEl = el("div", "cm them typ first anim", '<div class="b"><span class="dots"><i></i><i></i><i></i></span>' + (S.typing === "rec" ? '<span class="rl">' + ic("mic") + "</span>" : "") + "</div>"); list.appendChild(S.typEl); if (stick) scrollEnd(false); }
    else if (!S.typing && S.typEl) { S.typEl.remove(); S.typEl = null; }
  }
  function composerState() {
    var note = $('[data-r="note"]'), bar = $('[data-r="bar"]');
    if (S.closed) { note.innerHTML = ic("lock") + "<span>المحادثة اتقفلت بعد تسليم الطلب</span>"; note.hidden = false; bar.hidden = true; }
    else if (S.waiting) { note.innerHTML = ic("bike") + "<span>في انتظار تعيين مندوب للطلب…</span>"; note.hidden = false; bar.hidden = true; }
    else { note.hidden = true; bar.hidden = !$('[data-r="rec"]').hidden; }
    quickBar();
  }
  function UNsave(bon, id) { SEEN[bon] = { id: Math.max((SEEN[bon] && SEEN[bon].id) || 0, id || 0) }; }
  var persistT = null;
  function persist(now_) {
    if (!S) return; var go = function () { if (!S) return; var ms = S.items.filter(function (m) { return m.id && !m.pending; }).slice(-MAX_LOCAL).map(function (m) { return { id: m.id, cli: m.cli, from: m.from, kind: m.kind, text: m.text, ts: m.ts, fid: m.fid, mime: m.mime, w: m.w, h: m.h, dur: m.dur, pk: m.pk, rp: m.rp }; });
      sv(K(S.bon), { msgs: ms, last: S.last, myRead: S.myRead, peerRead: S.peerRead, peerDel: S.peerDel, name: S.name, phone: S.phone }); };
    clearTimeout(persistT); if (now_) go(); else persistT = setTimeout(go, 500);
  }

  // ---------- إرفاق صور ----------
  function attachSheet() {
    if (!S || S.closed) return;
    var s = el("div", "cht-sheet", '<div class="sh"><i class="gr"></i><div class="ops"><button data-o="cam"><span class="oi c">' + ic("cam") + '</span>الكاميرا</button><button data-o="gal"><span class="oi g">' + ic("img") + '</span>المعرض</button></div></div>');
    s.addEventListener("click", function (e) { if (e.target === s) { popLayer(); return; } var b = e.target.closest("[data-o]"); if (!b) return; var o = b.getAttribute("data-o"); popLayer(); setTimeout(function () { $(o === "cam" ? '[data-r="fcam"]' : '[data-r="fgal"]').click(); }, 60); });
    pushLayer(s);
  }
  function pickFiles(files) {
    if (!S || !files || !files.length) return;
    var arr = Array.prototype.slice.call(files, 0, 6).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name || ""); });
    if (!arr.length) { toast("اختار صورة"); return; }
    var pv = el("div", "cht-prev", '<div class="ph"><button class="vc" data-p="x" aria-label="إلغاء">' + ic("close") + '</button><b>معاينة</b></div><div class="pm"><div class="spin big"></div></div><div class="pt" hidden></div>' +
      '<div class="pb"><div class="inp"><textarea rows="1" placeholder="أضف تعليقاً…" maxlength="300"></textarea></div><button class="sb" data-p="s" aria-label="إرسال" disabled>' + ic("send") + "</button></div>");
    var items = [], cur = 0, pm = pv.querySelector(".pm"), pt = pv.querySelector(".pt"), sb = pv.querySelector('[data-p="s"]');
    function draw() {
      if (!items.length) { popLayer(); return; } if (cur >= items.length) cur = items.length - 1;
      pm.innerHTML = '<img alt="">'; pm.firstChild.src = items[cur].url;
      pt.hidden = items.length < 2; pt.innerHTML = items.map(function (it, i) { return '<div class="th' + (i === cur ? " on" : "") + '" data-i="' + i + '"><img src="' + it.url + '" alt=""><button data-d="' + i + '" aria-label="حذف">' + ic("close") + "</button></div>"; }).join("");
    }
    pv.addEventListener("click", function (e) {
      var d = e.target.closest("[data-d]"); if (d) { var i = +d.getAttribute("data-d"); URL.revokeObjectURL(items[i].url); items.splice(i, 1); draw(); return; }
      var t = e.target.closest("[data-i]"); if (t) { cur = +t.getAttribute("data-i"); draw(); return; }
      var p = e.target.closest("[data-p]"); if (!p) return;
      if (p.getAttribute("data-p") === "x") { popLayer(); return; }
      if (!items.length || !S) return;
      var cap = pv.querySelector("textarea").value.trim(), list = items.slice(); items = []; popLayer();
      list.forEach(function (it, i) { queueMsg({ cli: newCli(), from: O.role, kind: "image", text: i === 0 ? cap : "", ts: now() + i, pending: true, localBlob: it.blob, localUrl: it.url, w: it.w, h: it.h, mime: "image/jpeg", blobFree: true }); });
    });
    pushLayer(pv, function () { items.forEach(function (it) { /* الصور المبعوتة بتكمّل على نفس الرابط */ }); });
    Promise.all(arr.map(function (f) { return compress(f).then(function (r) { r.url = URL.createObjectURL(r.blob); return r; }).catch(function () { return null; }); })).then(function (rs) {
      items = rs.filter(Boolean); if (!items.length) { toast("تعذّر قراءة الصورة"); popLayer(); return; } sb.disabled = false; draw();
    });
  }

  // ---------- تسجيل صوتي ----------
  function pickMime() {
    var c = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    if (!root.MediaRecorder) return "";
    for (var i = 0; i < c.length; i++) { try { if (MediaRecorder.isTypeSupported(c[i])) return c[i]; } catch (e) {} }
    return "";
  }
  function startRec() {
    if (!S || S.recording || S.closed) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !root.MediaRecorder) { toast("التسجيل الصوتي مش مدعوم على جهازك"); return; }
    var mime = pickMime();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      if (!S) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      var rec; try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined); } catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); toast("التسجيل الصوتي مش مدعوم على جهازك"); return; }
      var R = { stream: stream, rec: rec, chunks: [], t0: now(), peaks: [], send: false, mime: mime || rec.mimeType || "audio/webm", an: null, ctx: null, iv: null, tick: null };
      S.recording = R;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) R.chunks.push(e.data); };
      rec.onstop = function () { finishRec(R); };
      try { var AC = root.AudioContext || root.webkitAudioContext; R.ctx = new AC(); var src = R.ctx.createMediaStreamSource(stream); R.an = R.ctx.createAnalyser(); R.an.fftSize = 512; src.connect(R.an); } catch (e2) {}
      var buf = R.an ? new Uint8Array(R.an.fftSize) : null, lv = $('[data-r="lv"]'), nb = 26; lv.innerHTML = new Array(nb + 1).join("<i></i>");
      R.iv = setInterval(function () {
        var p = 8; if (R.an) { R.an.getByteTimeDomainData(buf); var s = 0; for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; s += v * v; } p = Math.min(100, Math.round(Math.sqrt(s / buf.length) * 260)); }
        R.peaks.push(p); var bs = lv.children; for (var j = 0; j < bs.length - 1; j++) bs[j].style.height = bs[j + 1].style.height; bs[bs.length - 1].style.height = Math.max(10, p) + "%";
      }, 90);
      R.tick = setInterval(function () { var s = (now() - R.t0) / 1000; $('[data-r="rt"]').textContent = dur(s); if (s >= 180) stopRec(true); }, 250);
      rec.start(250);
      $('[data-r="bar"]').hidden = true; $('[data-r="rec"]').hidden = false; $('[data-r="quick"]').hidden = true; $('[data-r="rt"]').textContent = "٠:٠٠"; vib(20); kick();
    }).catch(function (e) { toast(e && e.name === "NotAllowedError" ? "اسمح بالميكروفون من إعدادات الموبايل" : "مش قادر أفتح الميكروفون"); });
  }
  function stopRec(send, silent) {
    if (!S || !S.recording) return; var R = S.recording; R.send = !!send; clearInterval(R.iv); clearInterval(R.tick);
    try { if (R.rec.state !== "inactive") R.rec.stop(); else finishRec(R); } catch (e) { finishRec(R); }
    try { R.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {}
    try { if (R.ctx) R.ctx.close(); } catch (e3) {}
    S.recording = null;
    if (!silent) { $('[data-r="rec"]').hidden = true; composerState(); mainBtn(); }
  }
  function finishRec(R) {
    if (R.done) return; R.done = true;
    var secs = (now() - R.t0) / 1000;
    if (!R.send || !R.chunks.length) return;
    if (secs < 1) { if (S) toast("الرسالة قصيرة جدًا"); return; }
    var blob = new Blob(R.chunks, { type: R.mime }), n = 36, pk = [], mx = 1; R.peaks.forEach(function (p) { if (p > mx) mx = p; });
    for (var i = 0; i < n; i++) { var a = Math.floor(i * R.peaks.length / n), b = Math.max(a + 1, Math.floor((i + 1) * R.peaks.length / n)), s = 0, c = 0; for (var j = a; j < b && j < R.peaks.length; j++) { s += R.peaks[j]; c++; } pk.push(Math.max(8, Math.round((c ? s / c : 8) / mx * 100))); }
    if (!S) return;
    var m = { cli: newCli(), from: O.role, kind: "audio", text: "", ts: now(), pending: true, localBlob: blob, localUrl: URL.createObjectURL(blob), dur: Math.round(secs), pk: pk, mime: R.mime.split(";")[0] };
    queueMsg(m);
  }

  // =====================================================================
  //  الإشعارات الداخلية + غير المقروء
  // =====================================================================
  function badges() {
    var tot = 0; Object.keys(UN).forEach(function (b) { tot += UN[b] || 0; });
    var els = document.querySelectorAll("[data-chat-badge]");
    Array.prototype.forEach.call(els, function (e) { var n = UN[e.getAttribute("data-chat-badge")] || 0; e.textContent = n > 9 ? "٩+" : num(n); e.hidden = !n; });
    if (O.onUnread) try { O.onUnread(UN, tot); } catch (e) {}
  }
  Chat.unread = function (bon) { return UN[bon] || 0; };
  Chat.total = function () { var t = 0; Object.keys(UN).forEach(function (b) { t += UN[b] || 0; }); return t; };
  Chat.badge = function (bon) { var n = UN[bon] || 0; return '<i class="cbd" data-chat-badge="' + bon + '"' + (n ? "" : " hidden") + ">" + (n > 9 ? "٩+" : num(n)) + "</i>"; };
  // map: { bon: {u, id, f, t, ts} } من السيرفر (جوه myOrders / riderOrders)
  Chat.feed = function (map) {
    map = map || {}; var first = !Chat._fed; Chat._fed = true;
    Object.keys(map).forEach(function (bon) {
      var c = map[bon], open = S && S.bon === Number(bon), prev = SEEN[bon];
      UN[bon] = open ? 0 : (c.u || 0);
      var incoming = c.f && c.f !== O.role && c.f !== "system";
      if (!open && !first && prev && c.id > prev.id && incoming && c.u > 0) banner(Number(bon), c);
      if (!prev || c.id > prev.id) SEEN[bon] = { id: c.id };
    });
    badges();
  };
  function banner(bon, c) {
    var p = peerInfo(bon), nm = p.name || (O.role === "customer" ? "المندوب" : "العميل");
    if (!BANNER) { BANNER = el("div", "cht-banner r-" + O.role); BANNER.setAttribute("dir", "rtl"); document.body.appendChild(BANNER); BANNER.addEventListener("click", function () { var b = Number(BANNER.dataset.bon); hideBanner(); if (O.onOpen) O.onOpen(b); else Chat.open(b); }); }
    BANNER.dataset.bon = bon;
    BANNER.innerHTML = '<span class="bi">' + ic(O.role === "customer" ? "bike" : "user") + '</span><div class="bt"><b>' + esc(nm) + (c.u > 1 ? " • " + num(c.u) + " رسائل جديدة" : "") + "</b><span>" + esc(c.t || "") + '</span></div><span class="bx">' + ic("chat") + "</span>";
    BANNER.classList.add("on"); tone("in"); vib([30, 40, 30]);
    clearTimeout(BANNER._t); BANNER._t = setTimeout(hideBanner, 5200);
  }
  function hideBanner() { if (BANNER) BANNER.classList.remove("on"); }

  // =====================================================================
  Chat.init = function (o) {
    for (var k in o) O[k] = o[k];
    OUT = ld(KOUT(), {}); Object.keys(OUT).forEach(function (b) { OUT[b].forEach(function (m) { m.pending = true; m.sending = false; }); });
    ensureDom();
    if (Object.keys(OUT).length) setTimeout(flushAll, 2500);
  };
})(window);
