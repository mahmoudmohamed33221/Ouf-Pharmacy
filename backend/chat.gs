/**
 * شات العميل ↔ المندوب - صيدلية عوف
 * ملف جديد في نفس مشروع Apps Script «اوردارس» (جنب orders.gs) - مفيش أي مشروع تاني.
 *
 * الورق (بيتعمل لوحده أول رسالة، أو شغّل setupChatSheets() مرة):
 *   «شات العملاء»  : كل رسائل كل الشاتات متجمّعة في ورقة واحدة (رسالة = صف) - بتقدر تفلتر بـ «رقم البون».
 *   «حالة الشات»   : ورقة مخفية (قراءة/غير مقروء/آخر رسالة لكل طلب) - متلمسهاش.
 *
 * المرفقات (صور / رسائل صوتية) بتتخزن في مجلد خاص في Google Drive بتاعك (مش عام) وبتتحمّل للتطبيق عن طريق السكربت بس.
 * أول مرة بعد اللصق: شغّل setupChatSheets() من المحرر ووافق على صلاحية Drive، وبعدين Deploy ← New version.
 *
 * الأوامر (POST): chatSync / chatSend / chatMedia  (باقي الربط في orders.gs: سطرين في doPost_ وسطر في myOrders_ وسطر في riderOrders_).
 * الأسلوب: ES5 (var / function) زي باقي الملف.
 */

var CHAT_TAB = "شات العملاء";
var CHAT_STATE_TAB = "حالة الشات";
var CHAT_CHANNEL = "ouf_chat_v1";         // قناة إشعارات الشات (بتتعمل في تطبيقي العميل والمندوب)
var CHAT_FOLDER_NAME = "مرفقات شات صيدلية عوف";
var CHAT_TTL = 21600;                      // أقصى عمر للكاش (6 ساعات)
var CHAT_TYPING_MS = 5500;                 // لو آخر "بيكتب" أقدم من كده يعتبر وقف
var CHAT_MAX_TEXT = 2000;
var CHAT_MAX_IMG_B64 = 2400000;            // ~1.8MB بعد الضغط (العميل بيضغط لـ ~200KB)
var CHAT_MAX_AUD_B64 = 3200000;            // ~2.4MB (دقيقتين ونص صوت تقريبًا)
var CHAT_MIME_OK = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/aac": "aac", "audio/x-m4a": "m4a", "audio/wav": "wav" };

// أعمدة ورقة «شات العملاء»
var CM = { ID: 1, BON: 2, CNAME: 3, CPHONE: 4, RNAME: 5, RPHONE: 6, FROM: 7, KIND: 8, TEXT: 9, LINK: 10, DATE: 11, TIME: 12, FID: 13, META: 14, TS: 15, CLI: 16 };
var CHAT_HEADERS = ["م", "رقم البون", "اسم العميل", "رقم العميل", "اسم المندوب", "رقم المندوب", "المرسل", "النوع", "الرسالة", "رابط المرفق", "التاريخ", "الوقت", "معرّف الملف", "بيانات إضافية", "الوقت (ms)", "معرّف الجهاز"];
// أعمدة ورقة «حالة الشات»
var CS = { BON: 1, CID: 2, CNAME: 3, CPHONE: 4, RNAME: 5, RPHONE: 6, LASTID: 7, LASTFROM: 8, LASTTXT: 9, LASTTS: 10, CREAD: 11, RREAD: 12, CUNR: 13, RUNR: 14, FIRST: 15 };
var CS_HEADERS = ["البون", "معرّف الطلب", "اسم العميل", "رقم العميل", "اسم المندوب", "رقم المندوب", "آخر رسالة (م)", "آخر مرسل", "آخر نص", "آخر وقت", "قراءة العميل", "قراءة المندوب", "غير مقروء (عميل)", "غير مقروء (مندوب)", "أول صف"];

var CHAT_ACTIONS_ = { chatSync: 1, chatSend: 1, chatMedia: 1 };
var CHAT_SS_ = null;

// =====================================================================
// ===== الورق =========================================================
// =====================================================================
function chatSS_() { return CHAT_SS_ || (CHAT_SS_ = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet()); }

// تلوين تلقائي حسب المرسل (من غير ما نكتب لون في كل صف)
function chatApplyRules_(sh) {
  var rng = sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), CHAT_HEADERS.length);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="عميل"').setBackground("#3B1218").setFontColor("#FFD6D8").setRanges([rng]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="مندوب"').setBackground("#0B3D24").setFontColor("#D9FFE6").setRanges([rng]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$G2="النظام"').setBackground("#23262D").setFontColor("#9AA1AD").setRanges([rng]).build()
  ]);
}
// الشيت اللي بيتكتب فيه بـ setValues مينفعش يعدّي حدوده، فبنزوّد صفوف قبل ما نحتاجها
function chatEnsureRows_(sh, row, isChat) {
  var max = sh.getMaxRows();
  if (row <= max) return;
  var add = Math.max(row - max, isChat ? 3000 : 500), cols = sh.getMaxColumns();
  sh.insertRowsAfter(max, add);
  try { sh.getRange(max, 1, 1, cols).copyTo(sh.getRange(max + 1, 1, add, cols), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false); } catch (e) {}
  if (isChat) { try { chatApplyRules_(sh); } catch (e2) {} }
}

function chatSheet_() {
  var ss = chatSS_(), sh = ss.getSheetByName(CHAT_TAB);
  if (sh) return sh;
  sh = ss.insertSheet(CHAT_TAB);
  var n = CHAT_HEADERS.length;
  try {
    if (sh.getMaxRows() < 4000) sh.insertRowsAfter(sh.getMaxRows(), 4000 - sh.getMaxRows());
    if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    sh.getRange(1, 1, 1, n).setValues([CHAT_HEADERS]).setFontWeight("bold").setFontColor("#FFFFFF").setBackground("#B80010").setHorizontalAlignment("center");
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
    // نص عادي في الأعمدة اللي ممكن يبدأ فيها الكلام بـ = أو + أو -
    [CM.CNAME, CM.CPHONE, CM.RNAME, CM.RPHONE, CM.TEXT, CM.LINK, CM.FID, CM.META, CM.CLI].forEach(function (c) { sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat("@"); });
    var w = [60, 80, 140, 120, 140, 120, 80, 80, 380, 200, 100, 90, 160, 160, 120, 140];
    for (var i = 0; i < w.length; i++) sh.setColumnWidth(i + 1, w[i]);
    sh.getRange(2, CM.TEXT, sh.getMaxRows() - 1, 1).setWrap(true);
    sh.getRange(2, 1, sh.getMaxRows() - 1, n).setVerticalAlignment("middle");
    chatApplyRules_(sh);
    sh.hideColumns(CM.FID, 4);      // معرّف الملف + بيانات إضافية + الوقت ms + معرّف الجهاز (فنّي)
  } catch (e) {}
  return sh;
}

function chatStateSheet_() {
  var ss = chatSS_(), sh = ss.getSheetByName(CHAT_STATE_TAB);
  if (sh) return sh;
  sh = ss.insertSheet(CHAT_STATE_TAB);
  try {
    if (sh.getMaxColumns() < CS_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), CS_HEADERS.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, CS_HEADERS.length).setValues([CS_HEADERS]).setFontWeight("bold").setBackground("#23262D").setFontColor("#FFFFFF");
    sh.setFrozenRows(1);
    sh.getRange(2, CS.CID, sh.getMaxRows() - 1, 5).setNumberFormat("@");
    sh.hideSheet();
  } catch (e) {}
  return sh;
}

// شغّلها مرة واحدة من المحرر: بتجهّز الورقتين وبتطلب صلاحية Drive
function setupChatSheets() {
  chatSheet_(); chatStateSheet_(); chatFolder_();
  Logger.log("✅ ورقة «" + CHAT_TAB + "» جاهزة + مجلد المرفقات في Drive.");
}

function chatFolder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty("CHAT_FOLDER_ID"), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { f = DriveApp.createFolder(CHAT_FOLDER_NAME); props.setProperty("CHAT_FOLDER_ID", f.getId()); }
  return f;
}

// =====================================================================
// ===== حالة كل شات (كاش أولًا ثم الورقة) ==============================
// =====================================================================
function chatCache_() { return CacheService.getScriptCache(); }
function chatJ_(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }

function chatStFromRow_(v, row) {
  return { row: row, bon: Number(v[CS.BON - 1]) || 0, cid: String(v[CS.CID - 1] || ""), cname: String(v[CS.CNAME - 1] || ""), cphone: String(v[CS.CPHONE - 1] || ""),
    rname: String(v[CS.RNAME - 1] || ""), rphone: String(v[CS.RPHONE - 1] || ""), lastId: Number(v[CS.LASTID - 1]) || 0, lastFrom: String(v[CS.LASTFROM - 1] || ""),
    lastTxt: String(v[CS.LASTTXT - 1] || ""), lastTs: Number(v[CS.LASTTS - 1]) || 0, cRead: Number(v[CS.CREAD - 1]) || 0, rRead: Number(v[CS.RREAD - 1]) || 0,
    cUnr: Number(v[CS.CUNR - 1]) || 0, rUnr: Number(v[CS.RUNR - 1]) || 0, first: Number(v[CS.FIRST - 1]) || 0 };
}
function chatStToRow_(s) {
  return [s.bon, s.cid, s.cname, s.cphone, s.rname, s.rphone, s.lastId, s.lastFrom, s.lastTxt, s.lastTs, s.cRead, s.rRead, s.cUnr, s.rUnr, s.first];
}
function chatState_(bon, fresh) {
  var cache = chatCache_(), k = "cs:" + bon;
  if (!fresh) { var c = chatJ_(cache.get(k)); if (c) return c; }
  var sh = chatStateSheet_(), n = sh.getLastRow();
  if (n < 2) return null;
  var f = sh.getRange(2, CS.BON, n - 1, 1).createTextFinder(String(bon)).matchEntireCell(true).findNext();
  if (!f) return null;
  var row = f.getRow(), st = chatStFromRow_(sh.getRange(row, 1, 1, CS_HEADERS.length).getValues()[0], row);
  cache.put(k, JSON.stringify(st), CHAT_TTL);
  return st;
}
// لازم تتنادى جوه القفل
function chatSaveState_(st) {
  var sh = chatStateSheet_();
  if (!st.row) st.row = Math.max(sh.getLastRow(), 1) + 1;
  chatEnsureRows_(sh, st.row, false);
  sh.getRange(st.row, 1, 1, CS_HEADERS.length).setValues([chatStToRow_(st)]);
  chatCache_().put("cs:" + st.bon, JSON.stringify(st), CHAT_TTL);
}

// بيانات الطلب من الشيت (كاش 20 ثانية علشان الـ polling ميفتحش الشيت كل مرة)
function chatOrderInfo_(bon) {
  var cache = chatCache_(), k = "oi:" + bon, c = chatJ_(cache.get(k));
  if (c) return c;
  var info = { found: false };
  var ss = ssOpen_(), sh = ordersSheet_(ss), r = rowByBon_(sh, bon);
  if (r) {
    var rv = rowVals_(sh, r);
    info = { found: true, done: isTrue_(rv[O.DONE - 1]), accepted: isTrue_(rv[O.ACCEPT - 1]), cid: String(rv[O_CID - 1] || ""), cname: String(rv[O.NAME - 1] || ""),
      cphone: normPhone_(rv[O.PHONE - 1]), rname: bareName_(rv[O.PNAME - 1]), rphone: normPhone_(rv[O.PPHONE - 1]) };
  }
  cache.put(k, JSON.stringify(info), 20);
  return info;
}

function chatMd5_(s) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s)), h = "";
  for (var i = 0; i < b.length; i++) h += ((b[i] & 255) + 256).toString(16).slice(1);
  return h;
}

// =====================================================================
// ===== التحقق من الهوية ===============================================
// =====================================================================
// بيرجّع { ok, role, bon, st, info, closed, waiting, me:{...} } أو { ok:false, status, message }
function chatCtx_(d) {
  var bon = Number(d.bon) || 0;
  if (!bon) return { ok: false, status: "bon", message: "رقم الطلب ناقص" };
  var cache = chatCache_(), role, phone = "", cid = "";
  if (d.cid) {
    role = "customer"; cid = cleanCid_(d.cid);
    if (!cid) return { ok: false, status: "auth", message: "غير مصرّح" };
  } else {
    role = "rider"; phone = normPhone_(d.phone);
    var ak = "ra:" + phone + ":" + chatMd5_(String(d.password == null ? "" : d.password).trim());
    if (!phone || !cache.get(ak)) {
      var a = authPilot_(d);
      if (a.code !== "ok") return authFail_(a);
      cache.put(ak, "1", 60);
    }
  }
  var st = chatState_(bon), info = null;
  if (role === "customer" && st && st.cid && st.cid !== cid) return { ok: false, status: "auth", message: "غير مصرّح" };
  // بيانات الطلب الحالية (كاش قصير)
  try { info = chatOrderInfo_(bon); } catch (e) { return { ok: false, status: "busy", message: "السيرفر مشغول، جرّب تاني" }; }
  if (!info.found && !st) return { ok: false, status: "gone", message: "الطلب مش موجود" };
  if (role === "customer") {
    if (info.found && info.cid && info.cid !== cid) return { ok: false, status: "auth", message: "غير مصرّح" };
    if (!st && !(info.found && info.cid === cid)) return { ok: false, status: "auth", message: "غير مصرّح" };
  } else {
    var mine = info.found && info.accepted && info.rphone === phone;
    if (!mine && !(st && st.rphone === phone)) return { ok: false, status: "not_yours", message: "الطلب ده مش بتاعك" };
  }
  var closed = !info.found || info.done || (role === "rider" && !(info.accepted && info.rphone === phone));
  var waiting = info.found && !info.done && !info.accepted;
  return { ok: true, role: role, bon: bon, cid: cid, phone: phone, st: st, info: info, closed: closed, waiting: waiting };
}

// لو الشات لسه ملوش حالة (أو المندوب اتغيّر) بنسجّلها - جوه القفل
function chatEnsureState_(ctx) {
  var info = ctx.info, st = ctx.st;
  if (!info.found || !info.accepted || !info.rphone) return st;
  if (st && st.rphone === info.rphone && st.cname) return st;
  return withLock_(function () {
    var cur = chatState_(ctx.bon, true), changed = false, joined = "";
    if (!cur) { cur = { row: 0, bon: ctx.bon, cid: info.cid || ctx.cid, cname: info.cname, cphone: info.cphone, rname: info.rname, rphone: info.rphone, lastId: 0, lastFrom: "", lastTxt: "", lastTs: 0, cRead: 0, rRead: 0, cUnr: 0, rUnr: 0, first: 0 }; changed = true; }
    else if (cur.rphone !== info.rphone) { joined = cur.rphone ? info.rname : ""; cur.rname = info.rname; cur.rphone = info.rphone; changed = true; }
    if (!cur.cname && info.cname) { cur.cname = info.cname; cur.cphone = info.cphone; changed = true; }
    if (changed) chatSaveState_(cur);
    if (joined) chatAppend_(cur, "system", "sys", "المندوب " + shortName_(joined) + " استلم الطلب وانضم للمحادثة", null, "", "");
    return cur;
  });
}

// =====================================================================
// ===== كتابة رسالة (لازم جوه القفل) ===================================
// =====================================================================
function chatPreview_(kind, text, meta) {
  if (kind === "image") return "📷 " + (text ? String(text).slice(0, 100) : "صورة");
  if (kind === "audio") { var s = Math.round((meta && meta.dur) || 0); return "🎤 رسالة صوتية" + (s ? " (" + Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60) + ")" : ""); }
  return String(text || "").replace(/\s+/g, " ").slice(0, 140);
}

function chatAppend_(st, from, kind, text, meta, fid, cli) {
  var sh = chatSheet_(), cache = chatCache_();
  var last = sh.getLastRow(), id = 1;
  if (last >= 2) id = (Number(sh.getRange(last, CM.ID).getValue()) || 0) + 1;
  var row = last + 1, ts = Date.now(), dt = new Date(ts);
  chatEnsureRows_(sh, row, true);
  var link = fid ? "https://drive.google.com/file/d/" + fid + "/view" : "";
  var kindAr = kind === "image" ? "صورة" : kind === "audio" ? "صوت" : kind === "sys" ? "نظام" : "نص";
  var fromAr = from === "customer" ? "عميل" : from === "rider" ? "مندوب" : "النظام";
  sh.getRange(row, 1, 1, CHAT_HEADERS.length).setValues([[id, st.bon, st.cname, st.cphone, st.rname, st.rphone, fromAr, kindAr, text || "", link,
    Utilities.formatDate(dt, TZ, "dd/MM/yyyy"), Utilities.formatDate(dt, TZ, "hh:mm a"), fid || "", meta ? JSON.stringify(meta) : "", ts, cli || ""]]);
  var prev = chatPreview_(kind, text, meta);
  if (!st.first) st.first = row;
  st.lastId = id; st.lastFrom = from; st.lastTxt = prev; st.lastTs = ts;
  if (from === "customer") { st.rUnr = (st.rUnr || 0) + 1; chatPushPreview_(st.bon, "rider", prev); }
  else if (from === "rider") { st.cUnr = (st.cUnr || 0) + 1; chatPushPreview_(st.bon, "customer", prev); }
  chatSaveState_(st);
  if (cli) cache.put("cm:" + st.bon + ":" + cli, String(id), 3600);
  return { id: id, row: row, ts: ts };
}

// قايمة معاينات الرسايل اللي لسه ماتقراتش (لتجميعها في إشعار واحد)
function chatPushPreview_(bon, toRole, prev) {
  var cache = chatCache_(), k = "up:" + bon + ":" + toRole, a = chatJ_(cache.get(k)) || [];
  a.push(prev); if (a.length > 12) a = a.slice(a.length - 12);
  cache.put(k, JSON.stringify(a), CHAT_TTL);
  return a;
}

function chatMsgOut_(v) {
  var meta = chatJ_(String(v[CM.META - 1] || "")) || {}, kindAr = String(v[CM.KIND - 1]), fromAr = String(v[CM.FROM - 1]);
  var m = { id: Number(v[CM.ID - 1]) || 0, from: fromAr === "عميل" ? "customer" : fromAr === "مندوب" ? "rider" : "system",
    kind: kindAr === "صورة" ? "image" : kindAr === "صوت" ? "audio" : kindAr === "نظام" ? "sys" : "text", text: String(v[CM.TEXT - 1] || ""), ts: Number(v[CM.TS - 1]) || 0, cli: String(v[CM.CLI - 1] || "") };
  var fid = String(v[CM.FID - 1] || "");
  if (fid) { m.fid = fid; m.mime = meta.mime || ""; m.w = meta.w || 0; m.h = meta.h || 0; m.dur = meta.dur || 0; if (meta.pk) m.pk = meta.pk; }
  if (meta.rp) m.rp = meta.rp;
  return m;
}

// =====================================================================
// ===== قراءة الرسايل ==================================================
// =====================================================================
function chatReadMsgs_(bon, afterId, st) {
  var sh = chatSheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  var f = Number(st && st.first) || 0, ok = false;
  if (f >= 2 && f <= last) ok = Number(sh.getRange(f, CM.BON).getValue()) === bon;
  if (!ok) {
    var tf = sh.getRange(2, CM.BON, last - 1, 1).createTextFinder(String(bon)).matchEntireCell(true).findNext();
    f = tf ? tf.getRow() : 0;
    if (f && st) { st.first = f; try { withLock_(function () { var c = chatState_(bon, true); if (c) { c.first = f; chatSaveState_(c); } }); } catch (e) {} }
  }
  if (!f) return [];
  var vals = sh.getRange(f, 1, last - f + 1, CHAT_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < vals.length; i++) {
    if (Number(vals[i][CM.BON - 1]) !== bon) continue;
    var id = Number(vals[i][CM.ID - 1]) || 0;
    if (id > afterId) out.push(chatMsgOut_(vals[i]));
  }
  if (!afterId && out.length > 400) out = out.slice(out.length - 400);
  return out;
}

// =====================================================================
// ===== الحضور والكتابة (كاش بس - مفيش كتابة في الشيت) =================
// =====================================================================
function chatTouch_(bon, role, inChat, typ) {
  var cache = chatCache_(), now = Date.now(), put = {};
  put["pa:" + bon + ":" + role] = String(now);
  put["ls:" + bon + ":" + role] = String(now);
  if (inChat) put["pr:" + bon + ":" + role] = String(now);
  var tk = "ty:" + bon + ":" + role;
  if (typ === "typing" || typ === "rec") put[tk] = typ + "|" + now;
  try { cache.putAll(put, CHAT_TTL); } catch (e) {}
  if (typ === 0 || typ === "0" || typ === "stop") cache.remove(tk);
}
function chatPeerView_(bon, other) {
  var cache = chatCache_(), now = Date.now();
  var g = cache.getAll(["pa:" + bon + ":" + other, "pr:" + bon + ":" + other, "ty:" + bon + ":" + other, "ls:" + bon + ":" + other, "cd:" + bon]);
  var pa = Number(g["pa:" + bon + ":" + other]) || 0, pr = Number(g["pr:" + bon + ":" + other]) || 0, ls = Number(g["ls:" + bon + ":" + other]) || 0;
  var ty = String(g["ty:" + bon + ":" + other] || "").split("|"), typing = "";
  if (ty.length === 2 && now - Number(ty[1]) < CHAT_TYPING_MS) typing = ty[0];
  var cd = chatJ_(g["cd:" + bon]) || { c: 0, r: 0 };
  return { online: (now - pa < 12000) || (now - pr < 6000), inChat: now - pr < 5000, typing: typing, seen: ls, del: Number(other === "rider" ? cd.r : cd.c) || 0 };
}
function chatAckDelivered_(bon, role, upto) {
  if (!upto) return;
  var cache = chatCache_(), k = "cd:" + bon, cd = chatJ_(cache.get(k)) || { c: 0, r: 0 }, key = role === "rider" ? "r" : "c";
  if (upto > (cd[key] || 0)) { cd[key] = upto; cache.put(k, JSON.stringify(cd), CHAT_TTL); }
}

// =====================================================================
// ===== chatSync: بيجيب الجديد + حالة الطرف التاني + بيسجّل القراءة =====
// =====================================================================
function chatSync_(d) {
  var ctx = chatCtx_(d); if (!ctx.ok) return ctx;
  var role = ctx.role, other = role === "rider" ? "customer" : "rider", bon = ctx.bon;
  var after = Math.max(0, Number(d.after) || 0), read = Math.max(0, Number(d.read) || 0), typ = d.typ;
  if (!ctx.closed) ctx.st = chatEnsureState_(ctx) || ctx.st;
  var st = ctx.st;
  if (!ctx.closed || d.vis) chatTouch_(bon, role, !!d.vis, typ === "typing" || typ === "rec" ? typ : (typ === 0 || typ === "0" ? "stop" : undefined));
  var res = { ok: true, bon: bon, msgs: [], last: st ? st.lastId : 0, closed: !!ctx.closed, waiting: !!ctx.waiting, now: Date.now() };
  if (st) {
    // محتاج نقرا من الشيت بس لو فيه رسايل أحدث من اللي العميل معاه (أو أول تحميل)
    if (st.lastId > after || !after) res.msgs = chatReadMsgs_(bon, after, st);
    chatAckDelivered_(bon, role, Math.min(after, st.lastId));
    if (res.msgs.length) chatAckDelivered_(bon, role, st.lastId);
    // تسجيل القراءة (بس لو الشاشة ظاهرة فعلًا)
    var myKey = role === "rider" ? "rRead" : "cRead", unrKey = role === "rider" ? "rUnr" : "cUnr";
    if (d.vis && read > (st[myKey] || 0)) {
      var upto = Math.min(read, st.lastId);
      if (upto > (st[myKey] || 0)) {
        st = withLock_(function () {
          var c = chatState_(bon, true) || st;
          if (upto > (c[myKey] || 0)) { var rn = Number(d.readN) || 0; c[myKey] = upto; c[unrKey] = upto >= c.lastId ? 0 : Math.max(0, (c[unrKey] || 0) - rn); chatSaveState_(c); }
          return c;
        });
        if (st[unrKey] === 0) chatCache_().remove("up:" + bon + ":" + role);
      }
    }
    res.last = st.lastId;
    res.myRead = st[myKey] || 0;
    res.peerRead = st[role === "rider" ? "cRead" : "rRead"] || 0;
    res.unread = st[unrKey] || 0;
    res.peer = { name: role === "rider" ? st.cname : st.rname, phone: role === "rider" ? st.cphone : st.rphone };
  } else {
    res.peer = { name: "", phone: "" }; res.myRead = 0; res.peerRead = 0; res.unread = 0;
  }
  var pv = chatPeerView_(bon, other);
  res.online = pv.online; res.inChat = pv.inChat; res.typing = pv.typing; res.seen = pv.seen; res.peerDel = pv.del;
  return res;
}

// =====================================================================
// ===== chatSend ======================================================
// =====================================================================
function chatSend_(d) {
  var ctx = chatCtx_(d); if (!ctx.ok) return ctx;
  if (ctx.closed) return { ok: false, status: "closed", message: "المحادثة اتقفلت بعد تسليم الطلب" };
  if (ctx.waiting || !ctx.info.rphone) return { ok: false, status: "waiting", message: "في انتظار تعيين مندوب للطلب" };
  var role = ctx.role, bon = ctx.bon, kind = String(d.kind || "text"), cli = String(d.cli || "").replace(/[^A-Za-z0-9_\-]/g, "").slice(0, 40), cache = chatCache_();
  if (kind !== "text" && kind !== "image" && kind !== "audio") return { ok: false, status: "kind", message: "نوع غير مدعوم" };
  // منع التكرار: نفس معرّف الجهاز اتبعت قبل كده
  if (cli) { var dup = Number(cache.get("cm:" + bon + ":" + cli)); if (dup) return { ok: true, dup: true, id: dup }; }
  // حماية من الإغراق
  var rk = "rl:" + bon + ":" + role, rn = Number(cache.get(rk) || 0) + 1;
  cache.put(rk, String(rn), 10);
  if (rn > 25) return { ok: false, status: "rate", message: "براحة شوية" };

  var text = txt_(d.text, CHAT_MAX_TEXT), fid = "", meta = null;
  if (kind === "text" && !text) return { ok: false, status: "empty", message: "الرسالة فاضية" };
  if (kind !== "text") {
    var mime = String(d.mime || "").toLowerCase().split(";")[0].trim(), data = String(d.data || "");
    if (!CHAT_MIME_OK[mime] || (kind === "image") !== (mime.indexOf("image/") === 0)) return { ok: false, status: "mime", message: "نوع الملف غير مدعوم" };
    if (!data || data.length > (kind === "image" ? CHAT_MAX_IMG_B64 : CHAT_MAX_AUD_B64)) return { ok: false, status: "size", message: "الملف كبير" };
    var bytes;
    try { bytes = Utilities.base64Decode(data); } catch (e) { return { ok: false, status: "data", message: "ملف تالف" }; }
    var blob = Utilities.newBlob(bytes, mime, "chat_" + bon + "_" + Date.now() + "." + CHAT_MIME_OK[mime]);
    fid = chatFolder_().createFile(blob).getId();
    meta = { mime: mime, w: Number(d.w) || 0, h: Number(d.h) || 0, dur: Math.min(900, Number(d.dur) || 0), sz: bytes.length };
    if (kind === "audio" && Object.prototype.toString.call(d.pk) === "[object Array]") meta.pk = d.pk.slice(0, 64).map(function (x) { return Math.max(0, Math.min(100, Math.round(Number(x) || 0))); });
  }

  // رد على رسالة (اقتباس): بنخزّنه جوه "بيانات إضافية" مع الرسالة
  if (d.rp && typeof d.rp === "object") {
    var rpf = String(d.rp.f) === "rider" ? "rider" : "customer", rpk = ["text", "image", "audio"].indexOf(String(d.rp.k)) >= 0 ? String(d.rp.k) : "text", rpid = Number(d.rp.id) || 0;
    if (rpid > 0) { meta = meta || {}; meta.rp = { id: rpid, f: rpf, k: rpk, t: txt_(d.rp.t, 90) }; }
  }
  var res = withLock_(function () {
    var st = chatState_(bon, true);
    if (!st) { st = { row: 0, bon: bon, cid: ctx.info.cid || ctx.cid, cname: ctx.info.cname, cphone: ctx.info.cphone, rname: ctx.info.rname, rphone: ctx.info.rphone, lastId: 0, lastFrom: "", lastTxt: "", lastTs: 0, cRead: 0, rRead: 0, cUnr: 0, rUnr: 0, first: 0 }; }
    if (st.rphone !== ctx.info.rphone) { var nm = st.rphone ? ctx.info.rname : ""; st.rname = ctx.info.rname; st.rphone = ctx.info.rphone; if (nm) chatAppend_(st, "system", "sys", "المندوب " + shortName_(nm) + " استلم الطلب وانضم للمحادثة", null, "", ""); }
    var w = chatAppend_(st, role, kind, text, meta, fid, cli);
    return { st: st, w: w };
  });
  var st2 = res.st, w = res.w;
  chatTouch_(bon, role, true, "stop");
  var msg = { id: w.id, from: role, kind: kind, text: text, ts: w.ts, cli: cli };
  if (meta && meta.rp) msg.rp = meta.rp;
  if (fid) { msg.fid = fid; msg.mime = meta.mime; msg.w = meta.w; msg.h = meta.h; msg.dur = meta.dur; if (meta.pk) msg.pk = meta.pk; }
  try { chatNotify_(role === "rider" ? "customer" : "rider", st2, ctx.info); } catch (e) { nlog_("شات", "chat_" + bon, "إرسال إشعار", "❌ " + e); }
  return { ok: true, msg: msg };
}

// إشعار الطرف التاني: لو مش فاتح الشات حاليًا. كل رسايل الشات في إشعار واحد (نفس الـ tag) والجديد تحت القديم
function chatNotify_(toRole, st, info) {
  var bon = st.bon, cache = chatCache_(), now = Date.now();
  var pr = Number(cache.get("pr:" + bon + ":" + toRole)) || 0;
  if (now - pr < 5000) return;      // الطرف التاني فاتح الشات دلوقتي
  var list = chatJ_(cache.get("up:" + bon + ":" + toRole)) || [], n = toRole === "customer" ? st.cUnr : st.rUnr;
  if (!list.length) list = [st.lastTxt];
  n = Math.max(n || 0, list.length);
  var shown = list.slice(-6), body = (n > shown.length ? "… و" + (n - shown.length) + " رسائل أقدم\n" : "") + shown.join("\n");
  var title = toRole === "customer"
    ? "💬 " + (st.rname ? "المندوب " + shortName_(st.rname) : "المندوب") + (n > 1 ? " • " + n + " رسائل" : "")
    : "💬 " + shortName_(st.cname || "العميل") + " • طلب #" + bon + (n > 1 ? " • " + n + " رسائل" : "");
  var token = "", items;
  if (toRole === "customer") {
    token = custTokenOf_(st.cid) || custTokenOf_("tel:" + normPhone_(st.cphone || info.cphone));
    items = token ? [{ token: token }] : [];
  } else {
    var psh = ssOpen_().getSheetByName(PIL_TAB), f = psh && findPilot_(psh, normPhone_(st.rphone));
    token = f ? String(f.v[P.TOKEN - 1] || "").trim() : "";
    items = token ? [{ token: token, row: f.row, sh: psh }] : [];
  }
  if (!items.length) return;
  var r = fcmSendMany_(items, title, body, "chat_" + bon, { type: "chat", bon: bon }, "", CHAT_CHANNEL);
  if (!r.sent) nlog_(toRole === "customer" ? "عميل" : "مندوب", "chat_" + bon, title, "❌ فشل: " + (r.err || "?"));
}

// =====================================================================
// ===== chatMedia: تحميل صورة/صوت (مش عام - لازم هوية الطلب) ============
// =====================================================================
function chatMedia_(d) {
  var ctx = chatCtx_(d); if (!ctx.ok) return ctx;
  var fid = String(d.fid || "").replace(/[^A-Za-z0-9_\-]/g, "");
  if (!fid) return { ok: false, status: "fid", message: "ملف غير معروف" };
  var sh = chatSheet_(), n = sh.getLastRow();
  if (n < 2) return { ok: false, status: "gone", message: "الملف مش موجود" };
  var f = sh.getRange(2, CM.FID, n - 1, 1).createTextFinder(fid).matchEntireCell(true).findNext();
  if (!f || Number(sh.getRange(f.getRow(), CM.BON).getValue()) !== ctx.bon) return { ok: false, status: "gone", message: "الملف مش موجود" };
  try {
    var blob = DriveApp.getFileById(fid).getBlob();
    return { ok: true, mime: String(blob.getContentType() || ""), data: Utilities.base64Encode(blob.getBytes()) };
  } catch (e) { return { ok: false, status: "expired", message: "انتهت صلاحية الملف" }; }
}

// =====================================================================
// ===== نقطة الدخول + تعليق الطلبات بعدد الرسايل الجديدة ================
// =====================================================================
function chatHandle_(d) {
  try {
    if (d.action === "chatSync") return chatSync_(d);
    if (d.action === "chatSend") return chatSend_(d);
    if (d.action === "chatMedia") return chatMedia_(d);
  } catch (err) { return { ok: false, status: "error", message: String(err) }; }
  return { ok: false, status: "action" };
}

// بيرجّع خريطة { bon: { u: غير مقروء، id: آخر رسالة، f: آخر مرسل، t: معاينة، ts, on: الطرف التاني فاتح التطبيق } } للطلبات دي (من الكاش غالبًا)
function chatMapFor_(bons, role) {
  var out = {}, cache = chatCache_(), keys = [], now = Date.now(), other = role === "rider" ? "customer" : "rider";
  bons = (bons || []).filter(function (b) { return Number(b) > 0; });
  if (!bons.length) return out;
  bons.forEach(function (b) { keys.push("cs:" + b); });
  var got = cache.getAll(keys), miss = [];
  bons.forEach(function (b) { if (!got["cs:" + b]) miss.push(b); });
  var sts = {};
  bons.forEach(function (b) { var s = chatJ_(got["cs:" + b]); if (s) sts[b] = s; });
  if (miss.length) {
    var sh = chatStateSheet_(), n = sh.getLastRow();
    if (n >= 2) {
      var v = sh.getRange(2, 1, n - 1, CS_HEADERS.length).getValues(), want = {}, put = {};
      miss.forEach(function (b) { want[b] = 1; });
      for (var i = 0; i < v.length; i++) {
        var b2 = Number(v[i][0]);
        if (want[b2]) { var s2 = chatStFromRow_(v[i], i + 2); sts[b2] = s2; put["cs:" + b2] = JSON.stringify(s2); }
      }
      try { cache.putAll(put, CHAT_TTL); } catch (e) {}
    }
  }
  var touch = {};
  bons.forEach(function (b) {
    touch["pa:" + b + ":" + role] = String(now);
    touch["ls:" + b + ":" + role] = String(now);
    var s = sts[b];
    if (!s) return;
    out[b] = { u: role === "rider" ? s.rUnr : s.cUnr, id: s.lastId, f: s.lastFrom, t: s.lastTxt, ts: s.lastTs };
    if (s.lastId) chatAckDelivered_(b, role, s.lastId);      // التطبيق فاتح = الرسالة وصلت (بتظهر بانر جوه التطبيق)
  });
  try { cache.putAll(touch, CHAT_TTL); } catch (e) {}
  return out;
}

// للعميل: بيضيف الحقل chat على كل طلب راجع من myOrders_
function chatAnnotate_(orders) {
  var bons = [], i;
  for (i = 0; i < orders.length; i++) if (orders[i].bon) bons.push(orders[i].bon);
  var m = chatMapFor_(bons, "customer");
  for (i = 0; i < orders.length; i++) if (m[orders[i].bon]) orders[i].chat = m[orders[i].bon];
}

// تنظيف يدوي (اختياري): بيرمي مرفقات الشات الأقدم من عدد أيام في سلة Drive. شغّلها من المحرر أو اربطها بمشغّل أسبوعي.
function cleanOldChatMedia() {
  var days = 60, cutoff = Date.now() - days * 864e5, it = chatFolder_().getFiles(), n = 0;
  while (it.hasNext()) { var f = it.next(); if (f.getDateCreated().getTime() < cutoff) { f.setTrashed(true); n++; } }
  Logger.log("اترمى " + n + " مرفق أقدم من " + days + " يوم");
}
