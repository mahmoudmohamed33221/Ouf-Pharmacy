
// ====== الإعدادات (من ملف config.js) ======
const CFG = window.APP_CONFIG || {};
const PHARMACY_PHONE = CFG.PHARMACY_PHONE || "";
const CURRENCY = CFG.CURRENCY || "ج.م";
const RECOGNIZE_URL = CFG.RECOGNIZE_URL || "";

// ====== الأيقونات (خطوط بسيطة بدل الإيموجي) ======
const IC = {
 pill:'<path d="M10.5 20.5l-7-7a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7z"/><path d="M8.5 8.5l7 7"/>',
 drop:'<path d="M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
 sparkle:'<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
 bubbles:'<circle cx="9" cy="14" r="5"/><circle cx="17" cy="7" r="3"/><circle cx="18" cy="16.5" r="2"/>',
 leaf:'<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-5 6-8 10-10"/>',
 heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
 pulse:'<path d="M3 12h4l2-6 4 12 2-6h6"/>',
 box:'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
 cart:'<path d="M3 4h2.2l2.3 11.1a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8.5H6.2"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
 receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
 camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-9 9"/>',
 alert:'<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.1"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
 tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
 building:'<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M8 9h2M14 9h2M8 13h2M14 13h2"/>'
};
const svg = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]||IC.box}</svg>`;
const CAT_ICON = {"أدوية":"pill","عناية بالشعر":"drop","عناية بالبشرة":"sparkle","العناية اليومية":"bubbles","مكملات وفيتامينات":"leaf","الأم والطفل":"heart","أجهزة طبية":"pulse"};
const iconFor = c => CAT_ICON[c] || "box";
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
const coName = c => /^(شركة|شركه)/.test(c) ? c : "شركة "+c;
const metaHTML = (p,big) => (p.type||p.company) ? `<div class="pm${big?" big":""}">${p.type?`<span class="ptype">${svg("tag")}${esc(p.type)}</span>`:""}${p.company?`<span class="pco">${svg("building")}${esc(coName(p.company))}</span>`:""}</div>` : "";
const offerTag = p => p.offer ? `<span class="offer">${esc(p.offer)}</span>` : "";
let pvFromOffer = false;   // اتفتح من الكارت المتحرك؟ (يعرض صورة العرض فورًا)
const thumb = p => `<span class="th">${svg(iconFor(p.cat))}${p.img?`<img loading="lazy" decoding="async" src="${esc(p.img)}" data-alts="${esc((p.alts||[]).join("|"))}" alt="" referrerpolicy="no-referrer" onerror="imgFail(this)">`:""}</span>`;
const fillIcons = () => document.querySelectorAll("[data-ic]").forEach(e=>{ e.innerHTML = svg(e.dataset.ic); });

// ====== المنتجات: بتتحمل من data/products.json أو من Google Sheet ======
let PRODUCTS = [], BY = {}, CATIMG = {}, CATICON = {}, CATCOUNT = {};
const P = id => BY[id];
// سعر العرض: السعر الجديد أخضر بنفس خط السعر، والسعر الأصلي أصغر ورصاصي ومشطوب
const priceNow = p => p.op ? `<span class="pnow">${fmt(p.op)}</span><s class="pold">${fmt(p.price)}</s>` : fmt(p.price);
const stripPrice = p => p.stripPrice || Math.round(p.price/p.strips*100)/100;
// أي خلية فيها لينك: ناخد أول لينك فعلي منها (حتى لو فيه مسافات/سطر جديد/نص حواليه/صيغة =IMAGE) ونحوّل روابط الصفحات لروابط صور مباشرة
function cleanUrl(u){
  u = String(u||"").replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g,"").trim(); if(!u) return "";
  const m = u.match(/https?:\/\/[^\s"'<>)]+/i);
  if(m) u = m[0];
  else if(/^(www\.)?[\w-]+(\.[\w-]+)+\/\S+/i.test(u)) u = "https://"+u;      // لينك من غير https
  else if(/\.(png|jpe?g|webp|gif|avif)$/i.test(u) && !/\s/.test(u)) return u;    // اسم ملف جوه assets/products
  else return "";
  u = u.replace(/&amp;/g,"&");
  let x;
  if((x = u.match(/^https?:\/\/(?:www\.|m\.)?imgur\.com\/(?!a\/|gallery\/)(\w{5,8})(?:[?#].*)?$/i))) return "https://i.imgur.com/"+x[1]+".jpg";
  if(/^https?:\/\/(www\.)?dropbox\.com\//i.test(u)) return u.replace(/^https?:\/\/(www\.)?dropbox\.com/i,"https://dl.dropboxusercontent.com").replace(/[?&]dl=\d/,"");
  if((x = u.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/(.+)$/i))) return "https://raw.githubusercontent.com/"+x[1]+"/"+x[2];
  return u;
}
function driveId(u){ const m=u.match(/\/d\/([\w-]{10,})/)||u.match(/[?&]id=([\w-]{10,})/); return (m && /drive\.google|docs\.google/.test(u)) ? m[1] : ""; }
function driveAlts(u){
  u=cleanUrl(u); const id=driveId(u);
  return id ? ["https://lh3.googleusercontent.com/d/"+id+"=w500","https://drive.google.com/uc?export=view&id="+id,"https://drive.usercontent.google.com/download?id="+id+"&export=view"] : [];
}
function imgFail(im){ const a=(im.dataset.alts||"").split("|").filter(Boolean); if(a.length){ im.dataset.alts=a.slice(1).join("|"); im.src=a[0]; } else { try{ console.warn("الصورة مش بتفتح (اتأكد إن اللينك مباشر ومتاح للكل):", im.getAttribute("src")); }catch(_){} im.remove(); } }
function driveImg(u){
  u=cleanUrl(u); if(!u) return "";
  const id=driveId(u);
  if(id) return "https://drive.google.com/thumbnail?id="+id+"&sz=w500";
  return /^https?:/.test(u) ? u : "assets/products/"+u;
}
// أرقام عربية/فارسية -> إنجليزية (والفاصلة العشرية العربية ٫ والآلاف ٬)
const toAscii = v => String(v==null?"":v).replace(/[٠-٩]/g,x=>"٠١٢٣٤٥٦٧٨٩".indexOf(x)).replace(/[۰-۹]/g,x=>"۰۱۲۳۴۵۶۷۸۹".indexOf(x)).replace(/٫/g,".").replace(/٬/g,",");
// قراءة الرقم بشكل آمن: 20.00 و 20,00 و ٢٠٫٠٠ = ٢٠   |   1,500 و 1.500 = ١٥٠٠   |   1,250.50 = ١٢٥٠٫٥
function parseNum(v){
  const m = toAscii(v).match(/\d[\d.,]*/); if(!m) return 0;
  let t = m[0].replace(/[.,]+$/,"");
  const lastDot = t.lastIndexOf("."), lastCom = t.lastIndexOf(",");
  if(lastDot>-1 && lastCom>-1){                          // الاتنين موجودين: اللي آخر واحد هو العشري
    const dec = lastDot>lastCom ? "." : ",";
    t = t.split(dec==="."?",":".").join("").replace(dec,".");
  } else if(lastDot>-1 || lastCom>-1){
    const sep = lastDot>-1 ? "." : ",", parts = t.split(sep), last = parts[parts.length-1];
    if(parts.length>2 || last.length===3) t = parts.join("");       // آلاف (١٬٥٠٠)
    else t = parts.join(".");                                       // عشري (٢٠٫٠٠ / ٢٠٫٥)
  }
  const n = parseFloat(t); return isFinite(n) ? n : 0;
}
// ===== عرض مكتوب بنص حر في عمود "عرض" (مثلاً: خد واحدة والتانية مجانا / اشتري علبتين وخد علبة هدية / التانية بنص السعر / 1+1 / خصم 20%) =====
// لو عمود "القطعة الإضافية" أو "سعر عرض" فاضيين بنحوّل النص لنفس أنواع العروض اللي التطبيق بيحسبها (والسلة والإجمالي بيحسبوها لوحدهم)
const NUMW = {"وحده":1,"واحده":1,"واحد":1,"علبه":1,"اتنين":2,"اثنين":2,"علبتين":2,"تلاته":3,"ثلاثه":3,"اربعه":4};
const numWord = s => { s = toAscii(s||""); return /^\d+$/.test(s) ? parseInt(s,10) : (NUMW[s]||0); };
function withTextOffer(r){
  const raw = String(r.offer==null?"":r.offer).trim(); if(!raw) return r;
  if(String(r.bonus==null?"":r.bonus).trim() || parseNum(r.offerprice)>0) return r;
  const tx = toAscii(norm(raw)).replace(/\s+/g," ");
  const pl = tx.match(/(\d+)\s*\+\s*(\d+)/);
  const half = /(نص|نصف)\s*(ال)?(سعر|تمن|ثمن)|half/.test(tx);
  const free = /مجان|هدي|free|gift/.test(tx);
  if(pl || half || free){
    let a = pl ? parseInt(pl[1],10) : 0, b = pl ? parseInt(pl[2],10) : 0;
    if(!a){ const m = tx.match(/(?:اشتري|اشتر|خد|خذ|buy)\s+(\d+|وحده|واحده|واحد|علبه|اتنين|اثنين|علبتين|تلاته|ثلاثه|اربعه)/); a = m ? numWord(m[1]) : 1; }
    if(!b){ const m = tx.match(/(?:وخد|و خد|واحصل على|واخد)\s+(\d+|وحده|واحده|واحد|علبه|اتنين|اثنين|علبتين|تلاته|ثلاثه|اربعه)/); b = m ? numWord(m[1]) : 1; }
    const has = k => String(r[k]==null?"":r[k]).trim();
    return Object.assign({}, r, {bonus: half ? "نص" : "هدية", min: has("min") || String(a||1), bxn: has("bxn") || String(b||1)});
  }
  const pc = tx.match(/(\d+(?:\.\d+)?)\s*(?:%|٪|بالمايه|في المايه)/);
  if(pc && !String(r.disc==null?"":r.disc).trim()) return Object.assign({}, r, {disc: pc[1]+"%"});
  return r;
}
let OST = false;   // true = في عمود "حالة العرض" في الشيت (لو مش موجود: كل العروض شغالة زي الأول)
const offerIsOn = v => { const s = norm(String(v==null?"":v)).replace(/\s+/g,""); if(!s || /ايقاف|وقف|اغلاق|مقفل|^off$|^0$|^لا$|false/.test(s)) return false; return /تشغيل|شغال|فعال|مفعل|^on$|^1$|^نعم$|true|✓|✔/.test(s); };
function normProduct(r,i){
  r = withTextOffer(r);
  const num = parseNum;
  const name = String(r.name||"").trim(); if(!name) return null;
  const drw = String(r.disc==null?"":r.disc);
  // الخصم دايمًا نسبة مئوية: ١٠ أو ١٠٪ = ١٠٪، وكمان ٠.١ (اللي جوجل شيت بيطلعه لخلية نسبة) = ١٠٪
  let dv = num(drw); if(!/[%٪]/.test(drw) && dv>0 && dv<1) dv = Math.round(dv*100); dv = Math.min(100,dv); const dpct = true;
  // عرض القطعة الإضافية: هدية = 0% من السعر، نص السعر = 50%، أو نسبة (مثلاً 25%)
  const bw = toAscii(String(r.bonus==null?"":r.bonus)).replace(/\s+/g,"");
  let bx = null;
  if(bw){ if(/هدي|مجان|free|gift/i.test(bw)) bx = 0; else if(/نص|نصف|half/i.test(bw)) bx = 50; else { const m = bw.match(/(\d+(?:\.\d+)?)/); if(m){ const v = parseFloat(m[1]); if(v>0 && v<=100) bx = Math.round((100-v)*100)/100; } } }   // الرقم = نسبة الخصم على العلبة الإضافية (25 = بخصم 25٪)
  const bxn = Math.max(1, Math.floor(num(r.bxn)) || 1);     // عدد القطع الإضافية مقابل كل مجموعة (فاضي أو 0 = 1)
  if(bx!=null) dv = 0;       // العرض الجديد بيكسب لو فيه خصم نسبة معاه
  const sh = /^\s*\d+([.,]\d+)?\s*$/.test(toAscii(r.sh)) ? num(r.sh) : 0;     // رقم أكبر من صفر فقط = في شرايط
  const k = sh>0 ? Math.max(1,Math.floor(sh)) : 1;
  const stock = Math.max(0,Math.floor(/^\s*\d+([.,]\d+)?\s*$/.test(toAscii(r.stock)) ? num(r.stock) : 0));   // فاضي/كلام = غير متوفر
  const out = { id:String(r.id||("p"+(i+1))).trim(), name, cat:String(r.cat||"").replace(/\s+/g," ").trim(), offer:offerOf(r.offer)||(bx!=null?(()=>{ const m=Math.max(1,Math.floor(num(r.min))||1), mm=m.toLocaleString("ar-EG"), nn=bxn.toLocaleString("ar-EG"); return bx===0?mm+"+"+nn+" هدية":bx===50?mm+"+"+nn+" بنص السعر":mm+"+"+nn+" بخصم "+(100-bx)+"٪"; })():(dv>0?"عرض خاص":"")), bx, bxn, disc:dv, discPct:dpct, min:Math.max(1,Math.floor(num(r.min))||1), inc:Math.max(0,Math.floor(num(r.inc))||0), price:num(r.price), strips:k, stripPrice:num(r.strip_price),
    img:driveImg(r.image), alts:driveAlts(r.image), catImg:driveImg(r.catimg), catAlts:driveAlts(r.catimg), catIcon:driveImg(r.caticon), catIconAlts:driveAlts(r.caticon), coLogo:driveImg(r.colog), coLogoAlts:driveAlts(r.colog),
    offerImg:driveImg(r.offerimg).replace("sz=w500","sz=w1200"), offerAlts:driveAlts(r.offerimg).map(u=>u.replace("=w500","=w1200")), alias:String(r.alias||"").trim(), type:String(r.type||"").replace(/\s+/g," ").trim(), company:String(r.company||"").replace(/\s+/g," ").trim(), stock, out:stock<=0 };
  // "سعر عرض": سعر ثابت للعلبة (أقل من السعر الأصلي) لفترة محدودة. بيتحوّل لخصم ثابت على كل علبة فالسلة والإجمالي بيحسبوه لوحدهم
  const op = num(r.offerprice);
  if(op>0 && out.price>0 && op<out.price){ out.op = Math.round(op*100)/100; out.bx = null; out.disc = Math.round((out.price-op)*100)/100; out.discPct = false; out.min = 1; out.inc = 0; out.offer = offerOf(r.offer) || "عرض خاص"; }
  // عمود "حالة العرض": تشغيل = العرض ظاهر في العروض المتحركة وبيتبعت للعملاء. فاضي أو ايقاف = مخفي (ده الافتراضي)
  out.offerOn = !OST || offerIsOn(r.ostate);
  if(OST && !out.offerOn && CFG.OFFER_OFF_CANCELS_DISCOUNT){ out.disc = 0; out.bx = null; out.op = 0; out.offer = ""; out.min = 1; out.inc = 0; }
  return out;
}
function parseCSV(t){
  const rows=[]; let r=[], c="", q=false;
  for(let i=0;i<t.length;i++){ const ch=t[i];
    if(q){ if(ch==='"'){ if(t[i+1]==='"'){c+='"';i++;} else q=false; } else c+=ch; }
    else if(ch==='"') q=true; else if(ch===","){ r.push(c); c=""; }
    else if(ch==="\n"||ch==="\r"){ if(ch==="\r"&&t[i+1]==="\n") i++; r.push(c); rows.push(r); r=[]; c=""; }
    else c+=ch; }
  if(c||r.length){ r.push(c); rows.push(r); }
  return rows;
}
// الأعمدة: عمود القسم ("لينك القسم" أو "القسم") بعد "رابط الصوره": اللي بيتكتب جنب كل منتج هو اسم القسم، والأقسام بتتكوّن منه تلقائي.
const HK = {"حاله العرض":"ostate","تشغيل العرض":"ostate","حالة العرض":"ostate","الرقم":"id","اسم المنتج":"name","علبه":"stock","شرايط":"sh","سعر العلبه":"price","سعر الشريط":"strip_price","رابط الصوره":"image","لينك القسم":"catimg","لينك المجموعه":"catimg","رابط المجموعه":"catimg","صوره المجموعه":"catimg","لينك صوره المجموعه":"catimg","المجموعه":"cat","المجموعات":"cat","لينك العرض":"offerimg","رابط العرض":"offerimg","صوره العرض":"offerimg","بوستر العرض":"offerimg","لينك البوستر":"offerimg","رابط القسم":"catimg","صوره القسم":"catimg","لينك صوره القسم":"catimg","القسم":"cat","لينك الصوره":"image","الصوره":"image","صوره":"image","عرض خاص":"offer","عرض":"offer","سعر عرض":"offerprice","سعر العرض":"offerprice","سعر الاوفر":"offerprice","قيمه الخصم":"disc","الخصم":"disc","الحد الادني":"min","الحد الادنى":"min","العدد المشمول":"inc","العدد المشمول بالخصم":"inc","عدد العلب المشمول":"inc","عدد القطع في العرض":"bxn","عدد القطع الاضافيه":"bxn","عدد القطع الاضافية":"bxn","عرض القطعه الاضافيه":"bonus","عرض القطعة الاضافية":"bonus","القطعه الاضافيه":"bonus","العرض الاضافي":"bonus","عرض اضافي":"bonus","الاسم بالانجليزي":"alias","الاسم الانجليزي":"alias","اسم انجليزي":"alias","الاسم العلمي":"alias","الاسم التجاري":"alias","نوع المنتج":"type","النوع":"type","نوع":"type","الشكل الدوائي":"type","الشركه":"company","شركه":"company","اسم الشركه":"company","الشركه المصنعه":"company","الشركه المنتجه":"company","english":"alias","name_en":"alias"};
// عمود "عرض خاص": أي قيمة معناها نعم => العرض شغال. لو اتكتب نص مخصص (مثلا "خصم ٢٠٪") بيظهر هو بدل "عرض خاص"
const offerOf = v => { v=String(v==null?"":v).trim(); if(!v || /^(0|لا|no|false|-|x)$/i.test(norm(v))) return ""; return /^(1|نعم|yes|true|✓|✔|عرض|عرض خاص|اوفر|offer)$/i.test(norm(v)) ? "عرض خاص" : v; };
// مطابقة عنوان العمود: الأول بالاسم بالظبط (بعد توحيد الهمزات)، وبعدين بالكلمة المفتاحية (أي عنوان فيه "قسم" أو "تصنيف" = القسم)
let HKN = null;   // بيتبني أول مرة تتستخدم (norm بتتعرّف بعد كده في الملف)
function headerKey(x){
  if(!HKN) HKN = Object.fromEntries(Object.entries(HK).map(([k,v])=>[norm(k).replace(/\s+/g," "),v]));
  const n = norm(String(x==null?"":x)).replace(/\s+/g," "); if(!n) return "";
  if(HKN[n]) return HKN[n];
  if(/(حاله|تشغيل|ايقاف|شغال)/.test(n) && /عرض/.test(n) && !/لينك|رابط|صور|سعر|بوستر/.test(n)) return "ostate";
  if(/اسم/.test(n) && /(منتج|دواء|دوا|صنف)/.test(n)) return "name";
  if(/سعر/.test(n) && /عرض|اوفر|offer/.test(n) && !/شريط|شرايط|شرائط|strip/.test(n)) return "offerprice";
  if(/^عدد.*قطع/.test(n)) return "bxn";
  if(/قطعه.*اضاف|اضاف.*قطعه/.test(n)) return "bonus";
  if(/عرض|offer|poster|بوستر/.test(n) && /لينك|رابط|صور|link|image|url|بوستر|poster/.test(n)) return "offerimg";
  if(/(لوجو|شعار|logo)/.test(n) && /(شرك|company)/.test(n)) return "colog";   // "لوجو الشركة" (اختياري)
  if(/(ايقون|icon)/.test(n) && /قسم|تصنيف|فئه|مجموع|category|group/.test(n)) return "caticon";   // "ايقونة القسم": صورة صغيرة للقسم في الرئيسية
  if(/قسم|تصنيف|فئه|مجموع|category|group/.test(n)) return /لينك|رابط|صور|link|image|url/.test(n) ? "catimg" : "cat";
  if(/سعر/.test(n)) return /شريط|شرايط|شرائط|strip/.test(n) ? "strip_price" : "price";
  if(/^(شرايط|شرائط|عدد الشرايط|عدد الشرائط)$/.test(n)) return "sh";
  if(/صور|image/.test(n)) return "image";
  return "";
}
async function loadProducts(cacheOnly){
  OST = false;
  const KEY = "mrad_products_cache3", S = CFG.SHEET || {}, useSheet = CFG.PRODUCTS_SOURCE==="sheet" && S.ID;
  const TABS = (S.TABS && S.TABS.length) ? S.TABS : [S.TAB||"Products"], SEP = "\n\u0001TAB\u0001\n";
  const rowsFromOneCSV = text => {
    const vals = parseCSV(text);
    // صف العناوين: أول صف (من أول ٦) فيه عمودين معروفين على الأقل (جوجل أحيانًا بيحط العناوين كأنها بيانات)
    let hi = vals.findIndex((row,i)=> i<6 && row.filter(x=>headerKey(x)).length>=2); if(hi<0) hi = 0;
    const keys = (vals[hi]||[]).map(headerKey);
    if(keys.includes("ostate")) OST = true;
    const rows = [];
    for(let n=hi+1;n<vals.length;n++){
      const v = vals[n]; if(!v.some(c=>String(c||"").trim())) continue;
      const o = {}; keys.forEach((k,i)=>{ const key = k||("x"+i); if(o[key]==null || String(o[key]).trim()==="") o[key] = v[i]; }); rows.push(o);
    }
    // لو مفيش عمود "قسم" خالص في الشيت: عمود النوع (برشام / كبسول / شراب...) يتحول لأقسام
    if(!keys.includes("cat") && keys.includes("type")) rows.forEach(o=>{ o.cat = o.type; });
    return rows;
  };
  // كل ورقة (تاب) بتتقرا لوحدها وبعدين كلهم يتدمجوا في قائمة واحدة، والأقسام بتتجمع من كل الأوراق
  const rowsFromCSV = joined => {
    const all = [], ids = new Set();
    joined.split(SEP).forEach((t,ti)=>{
      rowsFromOneCSV(t).forEach(o=>{
        let id = String(o.id==null?"":o.id).trim();
        if(id && ids.has(id)) id = id+"_"+(ti+1);          // نفس الرقم في ورقتين: نفرّقهم عشان السلة ماتتلخبطش
        if(id) ids.add(id);
        o.id = id; all.push(o);
      });
    });
    return all;
  };
  const rowsFromJson = text => { const j = JSON.parse(text); return j.products||j; };
  let text = null, rows = null;
  if(cacheOnly){                                                         // عرض فوري من آخر نسخة محفوظة (من غير انتظار الإنترنت)
    let c = null; try{ c = localStorage.getItem(KEY); }catch(_){}
    if(!c) return null;
    try{ rows = useSheet ? rowsFromCSV(c) : rowsFromJson(c); text = c; }catch(_){ return null; }
  } else try{
    if(useSheet){
      const uniq = await fetchTabTexts(S.ID, TABS);
      text = uniq.join(SEP); if(text===lastSig) return null;          // نفس الشيت بالظبط: مفيش شغل
      rows = rowsFromCSV(text);
    } else {
      const r = await fetch(CFG.PRODUCTS_JSON||"data/products.json",{cache:"no-cache"}); if(!r.ok) throw new Error("json");
      text = await r.text(); if(text===lastSig) return null;
      rows = rowsFromJson(text);
    }
    try{ localStorage.setItem(KEY, text); }catch(e){}                  // لو الشيت كبير ومش هيتحفظ: عادي
  }catch(e){
    let c = null; try{ c = localStorage.getItem(KEY); }catch(_){}
    if(c){ if(c===lastSig) return null; try{ rows = useSheet ? rowsFromCSV(c) : rowsFromJson(c); text = c; }catch(_){ rows = null; } }
    if(!rows){ try{ const r = await fetch(CFG.PRODUCTS_JSON||"data/products.json"); text = await r.text(); if(text===lastSig) return null; rows = rowsFromJson(text); }catch(_){ rows = []; text = ""; } }
  }
  // تجهيز المنتجات على دفعات عشان الشاشة ماتهنجش مع الأعداد الكبيرة
  const out = [];
  for(let n=0;n<rows.length;n+=1000){
    rows.slice(n,n+1000).forEach((r,k)=>{ const q = normProduct(r,n+k); if(q) out.push(q); });
    if(rows.length>1000) await new Promise(res=>setTimeout(res,0));
  }
  out.sig = text;
  return out;
}
// ===== قراءة أوراق الشيت (الأدوية + العناية) =====
// جوجل لو اسم الورقة مش مطابق بالحرف (أدوية/ادويه، العناية/العنايه) بيرجّع أول ورقة في الشيت بدل ما يقول غلط، وكانت النتيجة إن ورقة واحدة بس هي اللي بتظهر.
// علشان كده بنجرّب التهجئات المحتملة لكل اسم، وأي نتيجة مكررة بنتجاهلها، وبنفتكر الأسماء اللي اشتغلت (ونعيد الاكتشاف كل ٦ ساعات).
function tabVariants(n){
  n = String(n||"").trim(); const out = [n], add = x => { if(x && !out.includes(x)) out.push(x); };
  [...out].forEach(s=>{ if(/ه$/.test(s)) add(s.slice(0,-1)+"ة"); else if(/ة$/.test(s)) add(s.slice(0,-1)+"ه"); });
  [...out].forEach(s=>{ const m = s.match(/^(ال)?([اأإ])(.+)$/); if(m) ["ا","أ","إ"].forEach(h=>add((m[1]||"")+h+m[3])); });
  [...out].forEach(s=>{ if(/ي$/.test(s)) add(s.slice(0,-1)+"ى"); });
  return out.slice(0,8);
}
async function fetchTabTexts(id, tabs){
  const base = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=`, enc = encodeURIComponent;
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  const get = async (url, tries) => { let e = null; for(let i=0;i<(tries||2);i++){ try{ const r = await fetch(url,{cache:"no-store"}); if(r.ok) return await r.text(); e = new Error("HTTP "+r.status); }catch(x){ e = x; } await sleep(500); } throw e; };
  // الورقة سليمة = فيها صف عناوين فيه "اسم المنتج" وعمود معروف تاني على الأقل (غير كده يبقى جوجل رجّع صفحة خطأ أو ورقة تانية)
  const valid = txt => { try{ return parseCSV(txt.length>30000 ? txt.slice(0,30000) : txt).slice(0,6).some(row=>{ const ks = row.map(headerKey); return ks.includes("name") && ks.filter(Boolean).length>=2; }); }catch(_){ return false; } };
  // ورقة كبيرة (آلاف الأدوية): لو الطلب العادي فشل أو رجّع حاجة ناقصة بنسحبها على دفعات
  const paged = async tab => {
    const PAGE = 3000; let out = "", off = 0;
    for(let k=0;k<40;k++){
      const txt = await get(base+enc(tab)+"&tq="+enc(`select * limit ${PAGE} offset ${off}`)+"&_="+Date.now(), 2);
      out += (out && !out.endsWith("\n") ? "\n" : "") + (off ? txt.slice(txt.indexOf("\n")+1) : txt);
      if(((txt.match(/\n/g)||[]).length) < PAGE) break; off += PAGE;
    }
    return out;
  };
  const res = await Promise.all(tabs.map(async tab=>{
    let text = null, err = "", used = tab;
    try{ text = await get(base+enc(tab)+"&_="+Date.now(), 2); }catch(e){ err = String((e&&e.message)||e); }
    if(!(text && valid(text))){ try{ const p = await paged(tab); if(valid(p)){ text = p; err = ""; } else text = null; }catch(e){ text = null; err = err || String((e&&e.message)||e); } }
    if(!text){ for(const v of tabVariants(tab).slice(1)){ try{ const x = await get(base+enc(v)+"&_="+Date.now(), 1); if(valid(x)){ text = x; used = v; err = ""; break; } }catch(_){} } }
    return {tab, used, text, err: text ? "" : (err || "الورقة مش بترجّع بيانات منتجات")};
  }));
  const diag = res.map(r=>({tab:r.tab, ok:!!r.text, rows: r.text ? Math.max(0,(r.text.match(/\n/g)||[]).length) : 0, err:r.err}));
  try{ window.OUF_DIAG = diag; console.info("[Ouf] أوراق الشيت:", JSON.stringify(diag)); const el = document.getElementById("prodDiag"); if(el) el.innerHTML = diag.map(d=>`<span style="${d.ok?"":"color:#E30613;font-weight:700"}">${d.tab}: ${d.ok ? d.rows.toLocaleString("ar-EG")+" صف" : "فشل"}</span>`).join(" · "); }catch(_){}
  const seen = new Set(), keep = [];
  res.forEach(r=>{ if(r.text && !seen.has(r.text)){ seen.add(r.text); keep.push(r.text); } });
  if(!keep.length) throw new Error("sheet");
  return keep;
}
// تحديث تلقائي: بنسحب الشيت كل دقيقة وكل ما التطبيق يرجع للشاشة، ولو في تغيير بنحدّث الأقسام والمنتجات من غير ما تقفل التطبيق
let lastSig = "", syncing = false, lastRun = 0;
async function syncProducts(force, cacheOnly){
  if(syncing) return;
  if(!force && Date.now()-lastRun < 15000) return;     // ماتسحبش الشيت أكتر من مرة كل ١٥ ثانية
  syncing = true; if(!cacheOnly) lastRun = Date.now();
  try{
    const list = await loadProducts(cacheOnly);
    if(!list) return;                           // مفيش تغيير: متلمسش الشاشة
    lastSig = list.sig; PRODUCTS = list;
    // الأقسام من عمود القسم: نفس الاسم (بغض النظر عن الهمزة/المسافات) = قسم واحد. لو مفيش ولا قسم في الشيت => "أدوية"
    const seen = {}, any = PRODUCTS.some(p=>p.cat);
    PRODUCTS.forEach(p=>{ if(!p.cat) p.cat = any ? "أخرى" : "أدوية"; const k = norm(p.cat); p.cat = seen[k] || (seen[k] = p.cat); });
    CATIMG = {}; PRODUCTS.forEach(p=>{ if(p.catImg && !CATIMG[p.cat]) CATIMG[p.cat] = {src:p.catImg, alts:p.catAlts}; });
    CATICON = {}; PRODUCTS.forEach(p=>{ if(p.catIcon && !CATICON[p.cat]) CATICON[p.cat] = {src:p.catIcon, alts:p.catIconAlts}; });
    BY = Object.fromEntries(PRODUCTS.map(p=>[p.id,p]));
    // نص البحث متجهز مسبقًا (بدل ما يتحسب لـ ١٠٠٠٠ منتج مع كل حرف)
    PRODUCTS.forEach(p=>{ p._hc = norm(p.name+" "+p.alias+" "+p.type+" "+p.company); p._h = norm(p.cat)+" "+p._hc; });
    const cc = {}; PRODUCTS.forEach(p=>{ cc[p.cat] = (cc[p.cat]||0)+1; }); CATCOUNT = cc;
    for(const k in cart){ if(!P(String(k).split(":")[0])) delete cart[k]; }
    refresh(); buildOffers();
    if(!$("v-search").hidden) nameSearch();
    if(!$("v-cat").hidden){ if(PRODUCTS.some(p=>p.cat===curCat)) catSearch(); else show("home"); }
    if($("ov").classList.contains("show") && $("sheet").dataset.v==="cart") cartView();
  } finally { syncing = false; }
}
const boot = async () => { try{ await syncProducts(true,true); }catch(e){} syncProducts(true).catch(()=>{}); };
setInterval(()=>{ if(!document.hidden) syncProducts(true).catch(()=>{}); }, 60000);
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) syncProducts().catch(()=>{}); });
window.addEventListener("focus", ()=>syncProducts().catch(()=>{}));
window.addEventListener("online", ()=>syncProducts().catch(()=>{}));

// ====== الحالة ======
let cart = {};
try{ cart = JSON.parse(localStorage.getItem("mrad_cart")||"{}"); }catch(e){}
const $ = id => document.getElementById(id);

const save = () => { try{ localStorage.setItem("mrad_cart", JSON.stringify(cart)); }catch(e){} };
// الأسعار بأرقام إنجليزية واضحة (٥ العربي كان شبه ٠)
const fmt = n => n.toLocaleString("en-US",{maximumFractionDigits:2}) + " " + CURRENCY;

// تطبيع النص العربي عشان البحث يلاقي رغم اختلاف الهمزات والتشكيل
const norm = s => s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g,"")
  .replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").trim();

// ====== العرض ======
function renderCats(){
  const cats = [...new Set(PRODUCTS.map(p=>p.cat))];
  $("cats").innerHTML = cats.map(c=>`<div class="c" role="button" tabindex="0" data-c="${esc(c)}">
    <div class="pic" style="position:relative;overflow:hidden">${svg(iconFor(c))}${CATIMG[c]?`<img src="${esc(CATIMG[c].src)}" data-alts="${esc(CATIMG[c].alts.join("|"))}" alt="" referrerpolicy="no-referrer" onerror="imgFail(this)" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`:""}</div><b>${esc(c)}</b><small>${(CATCOUNT[c]||0).toLocaleString("ar-EG")} منتج</small></div>`).join("");
}

function cardHTML(p){
    const q = cart[p.id]||0;
    return `<div class="card ${q?"sel":""}" data-id="${p.id}">
      <div class="ico">${thumb(p)}${offerTag(p)}</div><div class="cat">${esc(p.cat)}</div>
      <div class="nm">${escN(p.name)}</div>${metaHTML(p)}<div class="pr"><small class="pl">سعر العبوة الواحدة</small> ${priceNow(p)}</div>
      ${q? `<div class="qty"><button data-a="plus" data-i="${p.id}" aria-label="زيادة">+</button><span>${q.toLocaleString("ar-EG")}</span><button data-a="minus" data-i="${p.id}" aria-label="نقص">−</button></div>`
         : `<button class="add" ${p.out?"disabled":""} data-a="plus" data-i="${p.id}">${p.out?"غير متوفر":"أضف للفاتورة"}</button>`}
    </div>`;}
function grid(){ renderCats(); }   // الرئيسية: الأقسام بس، من غير منتجات تحتها
const parseK = k => { const [id,u] = String(k).split(":"); return {p:P(id), u:u==="s"?"s":"b"}; };
const ar = v => Number(v).toLocaleString("ar-EG");
// نظام الخصم: لو العميل اشترى "الحد الأدنى" علب أو أكتر، الخصم بيتطبق على "العدد المشمول" علب بس والباقي بسعره العادي
// (لو العدد المشمول فاضي = الخصم على كل العلب). قيمة الخصم: ١٠٪ = نسبة، ورقم عادي = جنيه لكل علبة
const perBox = p => p.discPct ? Math.round(p.price*p.disc)/100 : Math.min(p.disc,p.price);
const covered = (p,boxes) => p.inc>0 ? Math.min(p.inc,boxes) : boxes;
// عرض القطعة الإضافية: لكل علبة بيشتريها العميل بياخد علبة إضافية (هدية أو بنسبة من سعرها) — على قد المتاح في المخزون
const isBonus = p => p.bx!=null;
const hasOff = p => p.disc>0 || isBonus(p);
const hasOffer = p => hasOff(p) || !!p.offer;      // أي نوع عرض: خصم نسبة / سعر عرض / قطعة إضافية (مجانية أو بنص السعر) / عرض مكتوب بنص
const wantEx = (p,q) => Math.floor(q/Math.max(1,p.min)) * (p.bxn||1);
const extraOf = (p,q) => isBonus(p) ? Math.max(0,Math.min(wantEx(p,q),p.stock-q)) : 0;   // لكل (الحد الأدنى) علب = (عدد القطع في العرض) علب إضافية
const bonusWord = p => p.bx===0 ? "هدية" : p.bx===50 ? "بنص السعر" : "بخصم "+(100-p.bx)+"%";
const bonusN = p => Math.max(1,p.min||1);
const cntW = n => n===1?"علبة":n===2?"علبتين":ar(n)+" علب";
const bonusTitle = p => { const n=bonusN(p), m=p.bxn||1, ex = p.bx===0?"هدية":p.bx===50?"بنص السعر":`بخصم ${ar(100-p.bx)}٪`; return `اشتري ${cntW(n)} وخد ${cntW(m)}${p.bx===0?"":" إضافية"} ${ex}${p.bx===0?" 🎁":""}`; };
const r2 = x => Math.round(x*100)/100;
const saveOf = (p,boxes) => isBonus(p) ? r2(extraOf(p,boxes)*p.price*(100-p.bx)/100) : (p.disc>0 && boxes>=p.min) ? covered(p,boxes)*perBox(p) : 0;
const boxCost = (p,q) => isBonus(p) ? r2(q*p.price + extraOf(p,q)*p.price*p.bx/100) : q*p.price - saveOf(p,q);
const discTxt = p => p.discPct ? ar(p.disc)+"٪" : fmt(p.disc);
const boxWord = n => n>2 && n<11 ? "علب" : (n===2 ? "علبتين" : "علبة");
const cnt = n => n===1 ? "علبة واحدة" : n===2 ? "علبتين" : ar(n)+" "+boxWord(n);
const offerLine = p => p.inc>0 ? `اشتري ${cnt(p.min)} أو أكتر: خصم ${discTxt(p)} على ${cnt(p.inc)} فقط` : `اشتري ${cnt(p.min)} أو أكتر: خصم ${discTxt(p)} على كل العلب`;
// شرح العرض بالتفصيل (من غير لبس) مع مثال محسوب
function offerExplain(p){
  if(!(p.inc>0)) return `<div>لما تشتري <b>${cnt(p.min)} أو أكتر</b> بتاخد خصم <b>${discTxt(p)}</b> على <b>كل العلب</b>.</div>`;
  
  return `<div>لما تشتري <b>${cnt(p.min)} أو أكتر</b> بتاخد خصم <b>${discTxt(p)}</b> على <b>${cnt(p.inc)} فقط</b>.</div>
    <div>أي علب زيادة عن كده بتتحسب <b>بسعرها العادي من غير خصم</b>.</div>`;
}
const lineText = id => { const {p,u}=parseK(id), q=cart[id], ex = u==="b" ? extraOf(p,q) : 0; return `${label(id)} × ${q}${ex>0?` (+${ex} ${bonusWord(p)})`:""} = ${lineTotal(id)} ${CURRENCY}`; };
const label = k => { const {p,u} = parseK(k); return p.name + (u==="s" ? " (شريط)" : ""); };
const lineTotal = k => { const {p,u}=parseK(k), q=cart[k]||0; return u==="s" ? q*stripPrice(p) : boxCost(p,q); };
function totals(){
  let n=0,s=0,sav=0; for(const k in cart){ n+=cart[k]; s+=lineTotal(k); const {p,u}=parseK(k); if(u==="b") sav+=saveOf(p,cart[k]); }
  return {n,s,sav};
}
function refresh(skip){
  const {n,s} = totals();
  $("badge").textContent = n.toLocaleString("ar-EG");
  $("badge").hidden = n===0; $("openCart").classList.toggle("has", n>0);
  if(!skip) grid(); save();
}
function change(key,d){
  const pp = P(String(key).split(":")[0]), kk = pp.strips>1?pp.strips:1;
  let q = (cart[key]||0)+d;
  if(String(key).endsWith(":s") && q>=kk){ delete cart[key]; key = pp.id; q = Math.floor(q/kk); toast("تم التحويل إلى علبة"); }
  if(key===pp.id && q>pp.stock){ q = pp.stock; toast("المتاح حاليًا: "+pp.stock.toLocaleString("ar-EG")); }
  cart[key] = q;
  if(cart[key]<=0) delete cart[key];
  refresh(true);
  const pid = String(key).split(":")[0];
  document.querySelectorAll(`.card[data-id="${pid}"]`).forEach(el=>{ const t=document.createElement("div"); t.innerHTML=cardHTML(P(pid)); const n=t.firstElementChild; n.classList.add("pop"); el.replaceWith(n); });
  const b=$("badge"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  if(d>0 && cart[key]===d) toast("تمت إضافة "+label(key));
  if($("ov").classList.contains("show") && $("sheet").dataset.v==="cart") cartView();
}
let toastT;
function toast(m){ const t=$("toast"); t.textContent=m; t.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove("show"),1500); }

// ====== السلة وإتمام الشراء ======
function openSheet(v){ $("sheet").dataset.v=v; $("ov").classList.add("show"); }
function close(){ $("ov").classList.remove("show"); addOpen=false; addQ=""; pvFromCart=false; }
const saveLine = sav => sav>0 ? `<div class="save"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>وفرت ${fmt(sav)} من إجمالي المبلغ</div>` : "";
// حالة لوحة "إضافة منتج" جوه الفاتورة
let addOpen = false, addQ = "", pvFromCart = false;
const toEn = v => String(v==null?"":v).replace(/[٠-٩]/g, x=>"٠١٢٣٤٥٦٧٨٩".indexOf(x));
const nf = n => Number(n).toLocaleString("en-US",{maximumFractionDigits:2});
const TRASH = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg>';
// نتائج البحث: مفيش حاجة تظهر قبل ما العميل يكتب، والاسم الطويل بيتقصّ
function addResults(){
  const words = norm(addQ).split(/\s+/).filter(Boolean);
  if(!words.length) return `<div class="cv-none">اكتب اسم المنتج اللي عايز تضيفه</div>`;
  // نفس بحث الصفحة: تطابق حرفي الأول، وبعده التطابق الصوتي (panadol = بنادول)
  let list = [], seen = new Set();
  for(const p of PRODUCTS){ if(!p.out && words.every(w=>p._h.includes(w))){ list.push(p); seen.add(p); if(list.length>=11) break; } }
  if(list.length<11) for(const p of PRODUCTS){ if(!p.out && !seen.has(p) && words.every(w=>p._h.includes(w)||phon(p,w))){ list.push(p); if(list.length>=11) break; } }
  const more = list.length>10; list = list.slice(0,10);
  if(!list.length) return `<div class="cv-none">مفيش منتج بالاسم ده</div>`;
  return list.map(p=>`<div class="cv-pick"><div class="cv-pi"><b class="cv-pn">${esc(p.name)}</b><small>${p.op?fmt(p.op):fmt(p.price)}${cart[p.id]||cart[p.id+":s"]?` · في الفاتورة ✓`:""}</small></div><button type="button" class="cv-show" data-a="pvshow" data-i="${p.id}">عرض</button></div>`).join("") + (more?`<div class="cv-none">اكتب أكتر عشان تحدد المنتج</div>`:"");
}
// صف الفاتورة: سعر الواحدة، والإجمالي، وتلميح العرض (بيتحدّثوا فوراً لما العدد يتغيّر)
function cvLine(id){
  const {p,u}=parseK(id), q=cart[id]||0, d = u==="b" ? saveOf(p,q) : 0;
  let hint = "";
  if(u==="b" && isBonus(p) && q>0){
    const ex = extraOf(p,q);
    hint = ex>0 ? `<em class="okk">+${ar(ex)} ${bonusWord(p)}${p.bx===0?" 🎁":""}${ex<wantEx(p,q)?" (المتاح من الإضافية "+ar(ex)+" بس)":""}</em>` : (wantEx(p,q)>0 ? `<em class="hintx">الإضافية خلصت من المخزون</em>` : `<em class="hintx">ناقصك ${cnt(bonusN(p)-q)} عشان تاخد العلبة ${p.bx===0?"الهدية":"الإضافية"}</em>`);
  } else if(u==="b" && p.disc>0 && q>0) hint = q>=p.min ? `<em class="okk">العرض شغال ✓ وفرت ${fmt(d)}${p.inc>0&&q>p.inc?" — والباقي بالسعر العادي":""}</em>` : `<em class="hintx">ناقصك ${cnt(p.min-q)} عشان العرض يشتغل</em>`;
  return {tot:(d>0&&!isBonus(p)?`<s>${nf(q*p.price)}</s>`:"")+`<b>${nf(lineTotal(id))}</b>`, hint};
}
function cvTotals(){
  const {s,sav} = totals();
  const t=$("cvTot"); if(t) t.textContent = nf(s)+" "+CURRENCY;
  const v=$("cvSv"); if(v){ v.hidden = !(sav>0); $("cvSvA").textContent = nf(sav)+" "+CURRENCY; }
}
function cartView(){
  openSheet("cart");
  const ids = Object.keys(cart);
  const rows = ids.map(id=>{
    const L = cvLine(id);
    return `<tr><td class="inv-n">${escN(label(id))}<span data-ch="${id}">${L.hint}</span></td><td><input class="cv-in" inputmode="numeric" data-cq="${id}" value="${cart[id]}" aria-label="العدد"></td>
      <td data-lt="${id}">${L.tot}</td>
      <td><button class="cv-rm" data-a="rm" data-i="${id}" aria-label="حذف">${TRASH}</button></td></tr>`;}).join("");
  const {s} = totals();
  $("sheet").innerHTML = `<h2><span class="cv-ttl"><svg viewBox="0 0 24 24">${IC.receipt}</svg>فاتورة الطلب</span> <button class="x" data-a="close" aria-label="إغلاق">✕</button></h2>` +
  `<div class="inv"><div class="inv-h"><b>صيدلية عوف</b><img src="assets/logo.png" alt=""></div>` +
  (ids.length ? `<table class="inv-t cv-t"><thead><tr><th class="inv-n">اسم الصنف</th><th>العدد</th><th>الإجمالي</th><th>حذف</th></tr></thead><tbody>${rows}</tbody>
     <tfoot><tr><td colspan="4"><div class="inv-f"><span>الإجمالي النهائي</span><b id="cvTot">${nf(s)} ${CURRENCY}</b></div><div class="inv-sv" id="cvSv" hidden><span>تم توفير مبلغ</span><b id="cvSvA"></b></div></td></tr></tfoot></table>`
   : `<div class="empty cv-empty"><b>${svg("receipt")}</b>الفاتورة فاضية، ضيف منتج من تحت</div>`) + `</div>` +
  `<button type="button" class="cv-add${addOpen?" on":""}" data-a="addtog"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>إضافة منتج</button>` +
  (addOpen ? `<div class="cv-ap"><input type="search" id="cvQ" class="cv-q" placeholder="ابحث باسم المنتج" autocomplete="off" value="${esc(addQ)}"><div id="cvRes">${addResults()}</div></div>` : "") +
  (ids.length ? `<button class="go" data-a="checkout">متابعة لإتمام الطلب</button>
      <button class="ghost" data-a="clear">إفراغ الفاتورة</button>` : "");
  cvTotals();
}
// تعديل العدد لحظياً وهو بيكتب: بيغيّر الإجمالي في الفاتورة كلها فوراً من غير ما الخانة تفقد التركيز
function cvLive(inp){
  const k = inp.dataset.cq, raw = toEn(inp.value).replace(/\D/g,"");
  if(raw===""){ cart[k]=0; }
  else {
    let v = parseInt(raw,10); const pp = P(String(k).split(":")[0]);
    if(!String(k).endsWith(":s") && pp && v>pp.stock){ v = pp.stock; inp.value = v; toast("المتاح حاليًا: "+ar(pp.stock)); }
    cart[k] = v;
  }
  const L = cvLine(k), t = $("sheet").querySelector(`[data-lt="${k}"]`), h = $("sheet").querySelector(`[data-ch="${k}"]`);
  if(t) t.innerHTML = L.tot; if(h) h.innerHTML = L.hint;
  cvTotals(); refresh(true);
}
function checkoutView(){
  openSheet("checkout");
  $("sheet").innerHTML = `<h2>بيانات الطلب <button class="x" data-a="close" aria-label="إغلاق">✕</button></h2>
   ${saveLine(totals().sav)}<div class="total"><span>الإجمالي <small class="nodel">(بدون التوصيل)</small></span><span>${fmt(totals().s)}</span></div>
   <div id="coForm"></div>
   <div class="f">
     <textarea id="fo" rows="2" placeholder="ملاحظات (اختياري)"></textarea>
     <div class="err" id="err">راجع بياناتك.</div>
   </div>
   <button class="go" data-a="send">تأكيد الطلب</button>
   <button class="ghost" data-a="cartv">رجوع للفاتورة</button>`;
  const R = window.MuradReg;
  if(R){ coF = R.mountForm($("coForm"),"co"); coF.set(R.getProfile()); }
}
// ====== تأكيد الطلب: سؤال الموقع ← إرسال الواتساب ← مشترياتي ======
let SD = null;                     // بيانات الطلب اللي بيتأكد (محفوظة لحد ما العميل يحدد الموقع)
const capP = n => { try{ return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]; }catch(e){ return null; } };
// فتح تطبيق خارجي مباشرة (من غير ما يسأل أي متصفح). لو مفتحش بنجرّب الرابط البديل.
function openExternal(url, fallback){
  const A = capP("App");
  if(A && A.openUrl){
    return Promise.resolve(A.openUrl({url})).then(r=>{ if(r && r.completed===false && fallback) return A.openUrl({url:fallback}); })
      .catch(()=>{ if(fallback){ try{ return A.openUrl({url:fallback}); }catch(e){} } });
  }
  try{ if(!window.open(fallback||url,"_blank")) location.href = fallback||url; }catch(e){}
  return Promise.resolve();
}
const MAPS_RE = /https?:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+\/?)[^\s]*/i;
function mapsLinkOf(s){ const m = String(s||"").match(MAPS_RE); return m ? m[0].replace(/[)\]\.,،;]+$/,"") : ""; }
// أدق موقع ممكن: بنراقب الـ GPS كام ثانية ونختار أدق قراءة
function getPrecise(onProg){
  return new Promise((resolve,reject)=>{
    const G = capP("Geolocation"); let best=null, done=false, wid=null; const t0 = Date.now();
    const stopW = ()=>{ try{ if(wid!=null){ if(G) G.clearWatch({id:wid}); else navigator.geolocation.clearWatch(wid); } }catch(e){} };
    const fin = err => { if(done) return; done=true; clearTimeout(to); stopW(); best ? resolve(best) : reject(err||new Error("noloc")); };
    const upd = p => { if(!p || !p.coords) return; const c=p.coords;
      if(!best || c.accuracy<best.acc){ best={lat:c.latitude,lng:c.longitude,acc:c.accuracy}; if(onProg) onProg(best); }
      const el=Date.now()-t0; if(best.acc<=25 || (best.acc<=60 && el>1800) || el>4500) fin(); };
    const to = setTimeout(()=>fin(), 6000);
    if(G){
      Promise.resolve(G.requestPermissions()).then(r=>{ if(r && r.location==="denied") throw new Error("denied");
        return G.watchPosition({enableHighAccuracy:true,timeout:15000,maximumAge:0},(p,err)=>{ upd(p); }); }).then(id=>{ wid=id; if(done) stopW(); }).catch(e=>fin(e));
    } else if(navigator.geolocation){
      wid = navigator.geolocation.watchPosition(upd, e=>{ if(!best) fin(e); }, {enableHighAccuracy:true,timeout:15000,maximumAge:0});
    } else fin(new Error("unsupported"));
  });
}
const PIN_IC = '<svg viewBox="0 0 24 24"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>';
function send(){
  const R = window.MuradReg, o=$("fo").value.trim();
  if(R && coF && !coF.validate()){ $("err").textContent = "راجع الخانات اللي باللون الأحمر"; $("err").style.display="block"; return; }
  const d = (R && coF) ? coF.get() : PF(), n=d.name, p=d.phone, ad=d.addr;
  $("err").style.display="none";
  const {s,sav} = totals();
  SD = { d, n, p, a:ad, o, s, sav, lines:Object.keys(cart).map(lineText) };
  locAsk();
}
let locWarm = null;   // تحديد الموقع بيبدأ من أول ما سؤال الموقع يظهر، فلما العميل يضغط «نعم» يكون جاهز
function locAsk(){
  if(!locWarm || Date.now()-locWarm.t>30000){ const w={t:Date.now()}; w.p=getPrecise().catch(()=>null); locWarm=w; }
  openSheet("loc");
  $("sheet").innerHTML = `<div class="lc"><b class="lc-ic">${PIN_IC}</b><h2>هل موقعك الحالي الآن هو مكان استلام طلبك؟</h2>
    <p class="lc-p">هنحدد موقعك بدقة علشان المندوب يوصلك بسرعة.</p>
    <div class="lc-st" id="lcSt"></div>
    <button class="go" id="lcYes" data-a="locyes">نعم، أرسل إلى موقعي الحالي الآن</button>
    <button class="ghost lc-other" data-a="locother">تحديد موقع آخر</button>
    <button class="ghost" data-a="checkout">رجوع</button></div>`;
}
function locYes(){
  const b=$("lcYes"), st=$("lcSt"); if(!b || b.dataset.busy) return;
  b.dataset.busy="1"; b.disabled=true; b.textContent="جاري تحديد موقعك بدقة…";
  const W = locWarm && Date.now()-locWarm.t<30000 ? locWarm.p.then(x=> x || getPrecise(y=>{ if(st) st.textContent = "الدقة الحالية: ±"+Math.round(y.acc)+" متر"; })) : getPrecise(x=>{ if(st) st.textContent = "الدقة الحالية: ±"+Math.round(x.acc)+" متر"; });
  locWarm = null;
  W.then(x=>{
    const link = `https://www.google.com/maps?q=${x.lat.toFixed(6)},${x.lng.toFixed(6)}`;
    sv("mrad_loc",{link,lat:x.lat,lng:x.lng,acc:Math.round(x.acc),t:Date.now()});
    finishSend(link);
  }).catch(()=>{
    b.dataset.busy=""; b.disabled=false; b.textContent="نعم، أرسل إلى موقعي الحالي الآن";
    if(st) st.innerHTML = "<em>مقدرناش نحدد موقعك. فعّل الموقع (GPS) واسمح للتطبيق بالوصول له، أو اختار «تحديد موقع آخر».</em>";
  });
}
function locOther(){
  openSheet("loc");
  $("sheet").innerHTML = `<div class="lc"><b class="lc-ic">${PIN_IC}</b><h2>قم بإضافة الموقع المراد التوصيل إليه بمنتهى الدقة</h2>
    <p class="lc-p">اختار الموقع من خرائط جوجل ← مشاركة ← نسخ الرابط، وارجع هنا والصق الرابط تحت.</p>
    <div class="f"><textarea id="lcIn" rows="2" placeholder="الصق لينك الموقع هنا" dir="ltr" autocomplete="off"></textarea></div>
    <div class="lc-st" id="lcSt"></div>
    <button class="go" id="lcGo" data-a="locgo" disabled>توصيل لهذا الموقع</button>
    <button class="ghost lc-other" data-a="locmaps">فتح خرائط جوجل</button>
    <button class="ghost" data-a="locask">رجوع</button></div>`;
  openMaps();                                  // بيفتح خرائط جوجل على طول علشان يختار منها ويعمل نسخ
}
function openMaps(){ openExternal("geo:0,0?q=", "https://www.google.com/maps"); }
function locCheck(){
  const t=$("lcIn"), go=$("lcGo"), st=$("lcSt"); if(!t||!go) return;
  const l = mapsLinkOf(t.value);
  go.disabled = !l;
  if(st) st.innerHTML = !t.value.trim() ? "" : l ? "<b class=\"ok\">✓ لينك موقع صحيح</b>" : "<em>لازم تلصق لينك موقع من خرائط جوجل (مش أي كتابة)</em>";
}
function locGo(){
  const l = mapsLinkOf(($("lcIn")||{}).value); if(!l){ locCheck(); return; }
  sv("mrad_loc",{link:l,t:Date.now(),manual:1});
  finishSend(l);
}
function finishSend(loc){
  const S = SD; if(!S) return; SD = null;
  const R = window.MuradReg, {d,n,p,a,o,s,sav,lines} = S;
  let msg = `*طلب جديد - صيدلية عوف*\n\n` + lines.map(l=>"• "+l).join("\n") + "\n";
  if(sav>0) msg += `\nوفّر العميل: ${sav} ${CURRENCY}\n`;
  msg += `\n*الإجمالي: ${s} ${CURRENCY}*\n\nاسم العميل: ${n}\nالموبايل: ${p}` + (d.gov?`\nالمحافظة: ${d.gov}`:"") + `\nالعنوان: ${a}` + (d.landmark?`\nعلامة مميزة: ${d.landmark}`:"") + (loc?`\nالموقع: ${loc}`:"") + (o?`\nملاحظات: ${o}`:"");
  const enc = encodeURIComponent(msg);
  try{ localStorage.setItem("mrad_pt_phone", String(p||"")); }catch(e){}   // رقم العميل بيتربط بتوكن الإشعارات (بيوصله إشعار أي طلب حتى لو اتعمل قبل التسجيل)
  const wa = `whatsapp://send?phone=${PHARMACY_PHONE}&text=${enc}`, waWeb = `https://wa.me/${PHARMACY_PHONE}?text=${enc}`;
  waLock(()=>openExternal(wa, waWeb));            // قفل الصفحة لحد ما العميل يدخل الواتساب ويرجع
  openExternal(wa, waWeb);                        // الواتساب بيتفتح فوراً، قبل أي شغل تاني
  const ord = window.Orders ? window.Orders.add({name:n,phone:p,gov:d.gov||"",addr:a,landmark:d.landmark||"",notes:o,total:s,sav,items:lines,location:loc||""}) : null;
  saveOrder(s); if(R) R.saveProfile(d); else sv("mrad_profile",d);
  cart = {}; refresh(); close();
  show("orders");
  if(ord && window.Orders && window.Orders.flash) window.Orders.flash(ord.cid);
  try{ if(window.MuradPush) window.MuradPush.init(true); }catch(e){}
}
// شاشة القفل: مفيش أي تحكم في البرنامج لحد ما العميل يدخل الواتساب (يتأكد إنه بعت) ويرجع
function waLock(reopen){
  let el = $("waLock"); if(el) el.remove();
  el = document.createElement("div"); el.id = "waLock";
  el.innerHTML = `<div class="wl-b"><h3>جاري فتح الواتساب…</h3><p>ابعت الرسالة للصيدلية من الواتساب وارجع للتطبيق.</p><button type="button" class="wl-skip">رجوع للتطبيق</button></div>`;
  document.body.appendChild(el);
  let left = false, done = false;
  const end = ()=>{ if(done) return; done = true; clearTimeout(tm); document.removeEventListener("visibilitychange", vc); window.removeEventListener("focus", fc); el.remove(); setTimeout(()=>{ if(window.Orders && window.Orders.flashNow) window.Orders.flashNow(); }, 250); };
  const vc = ()=>{ if(document.hidden) left = true; else if(left) end(); };
  const fc = ()=>{ if(left) end(); };
  document.addEventListener("visibilitychange", vc); window.addEventListener("focus", fc);
  const A = capP("App"); if(A && A.addListener){ try{ A.addListener("appStateChange", st=>{ if(!st.isActive) left = true; else if(left) end(); }); }catch(e){} }
  const sk = el.querySelector(".wl-skip"); sk.onclick = end;
  const tm = setTimeout(()=>{ sk.style.display = "block"; }, 8000);   // لو الواتساب مش متسطّب أو معلّق: زرار رجوع بعد 8 ثواني
}

// ====== الأحداث ======
$("cats").addEventListener("click", e=>{
  const b = e.target.closest("[data-c]"); if(!b) return;
  openCat(b.dataset.c);
});
$("openCart").onclick = cartView;
$("ov").addEventListener("click", e=>{ if(e.target.id==="ov") close(); });
document.addEventListener("click", e=>{
  const b = e.target.closest("[data-a]"); if(!b) return;
  const a=b.dataset.a, i=b.dataset.i;
  if(a==="plus") change(i,1);
  else if(a==="minus") change(i,-1);
  else if(a==="close"){ if(pvFromCart && $("sheet").dataset.v==="product"){ pvFromCart=false; cartView(); } else close(); }
  else if(a==="checkout") checkoutView();
  else if(a==="cartv") cartView();
  else if(a==="send") send();
  else if(a==="locyes") locYes();
  else if(a==="locother") locOther();
  else if(a==="locask") locAsk();
  else if(a==="locgo") locGo();
  else if(a==="locmaps") openMaps();
  else if(a==="need") change(i, +b.dataset.n);
  else if(a==="clear"){ cart={}; refresh(); cartView(); }
  else if(a==="rm"){ change(i,-(cart[i]||0)); }
  else if(a==="addtog"){ addOpen=!addOpen; if(!addOpen) addQ=""; cartView(); if(addOpen){ const q=$("cvQ"); if(q) q.focus(); } }
  else if(a==="pvshow"){ pvFromCart=true; productView(i); }
});
$("sheet").addEventListener("focusin", e=>{ const t=e.target; if(t.dataset && t.dataset.cq){ t.dataset.orig = cart[t.dataset.cq]||0; t.select(); } });
$("sheet").addEventListener("input", e=>{
  const t=e.target;
  if(t.dataset && t.dataset.cq){ cvLive(t); return; }
  if(t.id==="cvQ"){ addQ=t.value; const r=$("cvRes"); if(r) r.innerHTML=addResults(); }
  if(t.id==="lcIn") locCheck();
});
// لما يخلّص كتابة: نظبّط (حذف لو صفر، تحويل شريط/علبة، حد المخزون) ونعيد رسم الفاتورة
$("sheet").addEventListener("change", e=>{
  const t=e.target; if(!t.dataset || !t.dataset.cq) return;
  const k=t.dataset.cq, orig = +t.dataset.orig||0, v = parseInt(toEn(t.value).replace(/\D/g,""),10);
  cart[k] = orig;
  change(k, (isNaN(v)?orig:v)-orig);
});
$("sheet").addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.dataset && e.target.dataset.cq) e.target.blur(); });
// أيقونة الزرار العايم: فاتورة بدل السلة
(function(){ const ic=document.querySelector("#openCart svg"); if(ic) ic.innerHTML=IC.receipt; $("openCart").setAttribute("aria-label","الفاتورة"); })();
document.addEventListener("keydown", e=>{ if(e.key==="Escape") close(); if(e.key==="Enter" && e.target.classList && e.target.classList.contains("c")) openCat(e.target.dataset.c); });

// ====== شريط العروض ======
const AUTO_MS = 3000;   // التنقل التلقائي كل 3 ثواني
const USER_MS = 5000;   // بعد تحريك العميل بإيده: ينتظر 5 ثواني
const track = $("track");
let real = [], N = 0, slides = [], dots = [];
// نسخة من آخر عرض في البداية ونسخة من أول عرض في النهاية => دوران لا نهائي في الاتجاهين
const mk = el => { const c = el.cloneNode(true); c.setAttribute("aria-hidden","true"); c.tabIndex = -1; return c; };
let cur = 0, timer = null, tok = 0, ticking = false;

const realIdx = i => ((i-1)%N+N)%N;
const MAX_DOTS = 12;   // أكتر من كده: عدّاد (٣ / ١٢٠) بدل النقط
const mark = i => {
  cur = realIdx(i);
  if(N>MAX_DOTS) $("dots").textContent = ar(cur+1)+" / "+ar(N);
  else dots.forEach((d,k)=>d.classList.toggle("on",k===cur));
};
const offset = i => { const t=track.getBoundingClientRect(), r=slides[i].getBoundingClientRect(); return (r.left+r.width/2)-(t.left+t.width/2); };
let near = 0;   // آخر كارت كان في النص: بنبدأ البحث منه (بدل ما نمر على كل الكروت)
function nearest(){
  if(!slides.length) return 0;
  const t=track.getBoundingClientRect(), c=t.left+t.width/2;
  const dist = k => { const r=slides[k].getBoundingClientRect(); return Math.abs(r.left+r.width/2-c); };
  let i = Math.min(Math.max(near,0),slides.length-1), d = dist(i);
  for(;;){
    let moved = false;
    for(const j of [i-1,i+1]){ if(j<0||j>=slides.length) continue; const dj = dist(j); if(dj<d-0.5){ i=j; d=dj; moved=true; break; } }
    if(!moved) break;
  }
  return near = i;
}
// تأثير الانتقال: العرض الخارج بيصغر ويخفت ويرجع لورا، والداخل بيكبر ويظهر
function fx(){
  if(!slides.length) return;
  const t=track.getBoundingClientRect(), c=t.left+t.width/2, n=nearest();
  for(let k=Math.max(0,n-2); k<=Math.min(slides.length-1,n+2); k++){        // اللي حوالين النص بس (مهم لو العروض كتير)
    const s=slides[k], r=s.getBoundingClientRect(), d=Math.min(1,Math.abs(r.left+r.width/2-c)/t.width);
    s.style.transform = `scale(${1-0.14*d})`;
    s.style.opacity = 1-0.6*d;
  }
}
// نقل فوري (بدون حركة) لعرض معين ويتوسط
function jumpTo(i){ if(N<2){ fx(); return; } track.scrollLeft += offset(i); mark(i); fx(); }
// النسخة مطابقة للعرض الحقيقي، فننقل الصفحة بنفس المسافة بالظبط: الانتقال غير ملحوظ
function wrapCheck(){
  if(N<2) return false;
  const n = nearest();
  if(n !== 0 && n !== N+1) return false;
  const tgt = n === 0 ? N : 1;
  track.scrollLeft += slides[tgt].offsetLeft - slides[n].offsetLeft;   // offsetLeft مش بيتأثر بالتصغير
  mark(tgt); fx();
  return true;
}
function animateBy(delta, ms=600){
  const my = ++tok, start = track.scrollLeft, t0 = performance.now();
  (function f(now){
    if(my !== tok) return;
    const p = Math.min(1,(now-t0)/ms), e = p<.5 ? 4*p*p*p : 1-Math.pow(-2*p+2,3)/2;
    track.scrollLeft = start + delta*e;
    if(p<1) requestAnimationFrame(f); else wrapCheck();
  })(t0);
}
function step(){
  if(N<2) return;
  wrapCheck();
  animateBy(offset(nearest()+1));
  schedule(AUTO_MS);
}
function schedule(ms){ clearTimeout(timer); if(N<2 || document.body.dataset.view !== "home") return; timer = setTimeout(step, ms); }
const stop = () => { clearTimeout(timer); tok++; };

track.addEventListener("scroll", ()=>{
  if(ticking) return; ticking = true;
  requestAnimationFrame(()=>{ ticking = false; fx(); const n = nearest(); if(realIdx(n) !== cur) mark(n); });
},{passive:true});

// ====== السحب باليد: كل سحبة = عرض واحد بالظبط مهما كانت قوتها ======
let drag = null, wasDrag = false;
track.addEventListener("pointerdown", e=>{
  if(N<2) return;
  if(e.pointerType === "mouse" && e.button !== 0) return;
  stop(); wrapCheck();
  drag = {x:e.clientX, sl:track.scrollLeft, i:nearest(), t:performance.now(), moved:false, id:e.pointerId};
});
track.addEventListener("pointermove", e=>{
  if(!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  if(!drag.moved){ if(Math.abs(dx) < 6) return; drag.moved = true; try{ track.setPointerCapture(e.pointerId); }catch(_){} }
  track.scrollLeft = drag.sl - dx;     // العرض يتبع إصبعك
});
function endDrag(e){
  if(!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if(d.moved){
    wasDrag = true; setTimeout(()=>{ wasDrag = false; }, 0);
    const dx = e.clientX - d.x, v = dx / Math.max(1, performance.now()-d.t), w = track.clientWidth;
    let target = d.i;
    if(Math.abs(dx) > w*0.15 || Math.abs(v) > 0.3) target = d.i + (dx > 0 ? 1 : -1);   // أقصى حد: عرض واحد
    animateBy(offset(target), 380);
  }
  schedule(USER_MS);
}
track.addEventListener("pointerup", endDrag);
track.addEventListener("pointercancel", endDrag);
document.addEventListener("visibilitychange", ()=>document.hidden?stop():schedule(AUTO_MS));
window.addEventListener("resize", ()=>{ if(N>1) jumpTo(Math.min(Math.max(nearest(),1),N)); });
track.addEventListener("click", e=>{
  if(wasDrag) return;
  const s = e.target.closest(".slide"); if(!s) return;
  if(s.dataset.id && P(s.dataset.id)){ pvFromOffer = true; productView(s.dataset.id); }      // من العرض المتحرك: يظهر صورة العرض فورًا
});
window.addEventListener("load", ()=>{ if(N>1 && !drag && nearest()===0) jumpTo(1); });

// ====== بناء العروض من الشيت: أي منتج عليه خصم (عمود قيمة الخصم) بيظهر كارت، و"لينك العرض" = صورة البوستر ======
let offersSig = null;
// تفاصيل العرض مكتوبة على الكارت: خصم على كل قطعة، أو اشتري كمية واحصل على خصم على كمية معينة
function offerDetail(p){
  const lines = [];
  if(p.offer && p.offer!=="عرض خاص") lines.push(`<b class="otag">${esc(p.offer)}</b>`);
  if(p.op){ lines.push(`<b>عرض خاص ولفترة محدودة ⭐</b>`); lines.push(`عرض خصم: السعر بـ <b class="onow">${fmt(p.op)}</b> بدلاً من <s>${fmt(p.price)}</s> لفترة محدودة`); return lines.map(l=>`<p>${l}</p>`).join(""); }
  if(isBonus(p)){ lines.push(`<b>${bonusTitle(p)}</b>`); lines.push(bonusN(p)===1?"وده على كل علبة بتشتريها":"وده بيتكرر على كل "+(bonusN(p)===2?"علبتين":ar(bonusN(p))+" علب")+" بتشتريها"); if(p.price>0) lines.push(`<span class="oprice">${fmt(p.price)} للعلبة${p.bx===0?"":" والتانية بـ"+fmt(r2(p.price*p.bx/100))}</span>`); return lines.map(l=>`<p>${l}</p>`).join(""); }
  if(!(p.disc>0)){ if(!lines.length) lines.push(`<b>عرض خاص ⭐</b>`); if(p.price>0) lines.push(`<span class="oprice">${fmt(p.price)} للعلبة</span>`); return lines.map(l=>`<p>${l}</p>`).join(""); }   // عرض مكتوب بنص بس
  if(p.min<=1 && !(p.inc>0)) lines.push(`خصم <b>${discTxt(p)}</b> على كل علبة`);
  else if(p.min<=1) lines.push(`خصم <b>${discTxt(p)}</b> على أول <b>${cnt(p.inc)}</b>`);
  else if(p.inc>0) lines.push(`اشتري <b>${cnt(p.min)}</b> واحصل على خصم <b>${discTxt(p)}</b> على <b>${cnt(p.inc)}</b>`);
  else lines.push(`اشتري <b>${cnt(p.min)}</b> أو أكتر واحصل على خصم <b>${discTxt(p)}</b> على كل العلب`);
  if(p.price>0){
    const unit = p.price - perBox(p);
    lines.push(`<span class="oprice"><s>${fmt(p.price)}</s> ${fmt(Math.round(unit*100)/100)} للعلبة</span>`);
  }
  return lines.map(l=>`<p>${l}</p>`).join("");
}
// تدريج ألوان متنوع (من ألوان التطبيق) للكارت اللي ملوش صورة: ثابت لكل منتج حسب رقمه
const OGRAD = ["linear-gradient(135deg,#E30613,#FF6B70)","linear-gradient(135deg,#B80010,#FF5A5F)","linear-gradient(135deg,#1A1A1A,#E30613)","linear-gradient(135deg,#2B2B2B,#B80010)","linear-gradient(135deg,#8E0F17,#E30613)","linear-gradient(135deg,#B80010,#1A1A1A)","linear-gradient(135deg,#1A1A1A,#EF3B3B)","linear-gradient(135deg,#C62828,#FF8A8F)"];
const hashS = t => { let h=0; t=String(t); for(let i=0;i<t.length;i++) h=(h*31+t.charCodeAt(i))|0; return Math.abs(h); };
function offerCard(p){
  const img = p.offerImg ? `<img class="oimg" loading="lazy" decoding="async" src="${esc(p.offerImg)}" data-alts="${esc((p.offerAlts||[]).join("|"))}" alt="" referrerpolicy="no-referrer" onerror="imgFail(this)">` : "";
  const bg = OGRAD[hashS(p.id+p.name)%OGRAD.length];
  return `<button class="slide s1 offer-card" data-id="${esc(p.id)}" aria-label="${esc(p.name)}" style="background:${bg}"><div class="ofb"><h3>${escN(p.name)}</h3>${offerDetail(p)}<em>شاهد المنتج</em></div>${img}</button>`;
}
function buildOffers(){
  const list = PRODUCTS.filter(p=>hasOffer(p) && p.offerOn);     // العروض المتحركة: المنتجات اللي عليها عرض وحالة العرض بتاعها "تشغيل" بس
  const sig = list.map(p=>[p.id,p.name,p.disc,p.bx,p.min,p.bxn,p.op,p.offer,p.offerImg].join("~")).join("|");
  if(sig === offersSig) return; offersSig = sig;
  stop(); track.scrollLeft = 0; near = 0;
  track.innerHTML = list.length ? list.map(offerCard).join("") : `<div class="slide offer-empty"><span>لا توجد أي عروض حاليًا</span></div>`;
  real = [...track.children]; N = list.length;
  if(N>1){ track.prepend(mk(real[N-1])); track.append(mk(real[0])); }
  slides = [...track.children];                  // [نسخة آخر، 1..N، نسخة أول]
  $("dots").classList.toggle("cnt", N>MAX_DOTS);
  $("dots").innerHTML = (N>1 && N<=MAX_DOTS) ? real.map(()=>"<i></i>").join("") : "";
  dots = [...$("dots").children]; cur = 0;
  if(!$("v-home").hidden){ requestAnimationFrame(()=>{ if(N>1){ jumpTo(1); schedule(AUTO_MS); } else fx(); }); }
}


// ====== التنقل السفلي: الرئيسية / حسابي / الإعدادات ======
const ld = (k,d) => { try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } };
const sv = (k,v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const esc = t => String(t||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
// للعرض بس: اسم طويل متلزق بعلامة + أو / بيتكسر عند العلامة بدل ما يخرج بره الكارت
const escN = t => esc(t).replace(/([+/،])(?=\S)/g,"$1\u200b");
const PF = () => ld("mrad_profile",{name:"",phone:"",gov:"",addr:"",landmark:""});
function saveOrder(total){
  const list = ld("mrad_orders",[]);
  const items = Object.keys(cart).map(id=>{ const {p,u}=parseK(id), ex = u==="b"?extraOf(p,cart[id]):0; return `${label(id)} × ${cart[id]}${ex>0?` (+${ex} ${bonusWord(p)})`:""}`; });
  list.unshift({d:new Date().toLocaleDateString("ar-EG",{year:"numeric",month:"long",day:"numeric"}), total, items});
  sv("mrad_orders", list.slice(0,20));
}
let accF = null, coF = null;
function accountView(){
  const R = window.MuradReg;
  if(R){ if(!accF) accF = R.mountForm($("accForm"),"ac"); accF.set(R.getProfile()); }
  $("pok").textContent = "";
  const list = ld("mrad_orders",[]);
  $("orders").innerHTML = list.length ? list.map(o=>`<div class="ord"><div>${esc(o.d)}<small>${o.items.map(esc).join("، ")}</small></div><b>${fmt(o.total)}</b></div>`).join("")
    : `<div class="empty" style="padding:20px 0"><b>${svg("receipt")}</b>لسه ما عملتش أي طلب</div>`;
}
const VIEWS = ["home","search","orders","account","settings"];
function show(v){
  [...VIEWS,"cat"].forEach(x=>{ $("v-"+x).hidden = (x!==v); });
  document.body.dataset.view = v;
  const nv = v==="cat" ? "home" : v;      // صفحة القسم تتحسب تحت "الرئيسية" في الشريط السفلي
  $("nav").querySelectorAll("button").forEach(b=>b.classList.toggle("on", b.dataset.v===nv));
  $("ind").style.transform = `translateX(${-100*VIEWS.indexOf(nv)}%)`;
  const vw=$("v-"+v); vw.style.animation="none"; void vw.offsetWidth; vw.style.animation="";
  window.scrollTo(0,0);
  if(v==="home"){ requestAnimationFrame(()=>{ jumpTo(1); schedule(AUTO_MS); }); } else stop();
  if(v==="account") accountView();
  if(v==="orders" && window.Orders) window.Orders.open();
}
$("nav").addEventListener("click", e=>{ const b=e.target.closest("[data-v]"); if(b) show(b.dataset.v); });
$("saveProfile").onclick = ()=>{
  if(!accF) return;
  if(!accF.validate()){ $("pok").style.color="#c62828"; $("pok").textContent = "راجع الخانات اللي باللون الأحمر"; return; }
  const pr = window.MuradReg.saveProfile(accF.get());
  accF.set(pr);
  $("pok").style.color=""; $("pok").textContent = "✓ تم حفظ بياناتك، وهتتعبى تلقائي في الطلب الجاي";
};
// الإعدادات
function setFs(px){ document.documentElement.style.fontSize = px+"px"; sv("mrad_fs",px); [...$("fsz").children].forEach(b=>b.classList.toggle("on", +b.dataset.f===+px)); }
$("fsz").addEventListener("click", e=>{ const b=e.target.closest("[data-f]"); if(b) setFs(b.dataset.f); });
setFs(ld("mrad_fs",16));
// الوضع الداكن / الفاتح
function setTheme(t){
  t = t==="dark" ? "dark" : "light";
  if(t==="dark") document.documentElement.setAttribute("data-theme","dark"); else document.documentElement.removeAttribute("data-theme");
  try{ localStorage.setItem("mrad_theme2", t); }catch(e){}
  const m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute("content", "#141414");
  [...$("thm").children].forEach(b=>b.classList.toggle("on", b.dataset.t===t));
}
$("thm").addEventListener("click", e=>{ const b=e.target.closest("[data-t]"); if(b) setTheme(b.dataset.t); });
setTheme((()=>{ try{ return localStorage.getItem("mrad_theme2") || "dark"; }catch(e){ return "dark"; } })());
$("waLink").href = "https://wa.me/"+PHARMACY_PHONE;
$("telLink").href = "tel:+"+(CFG.PHARMACY_LANDLINE||PHARMACY_PHONE);
$("wipe").onclick = ()=>{
  if(!confirm("هتتمسح بياناتك وطلباتك والفاتورة. متأكد؟")) return;
  try{ ["mrad_profile","mrad_orders","mrad_orders2","mrad_cart","mrad_fs"].forEach(k=>localStorage.removeItem(k)); }catch(e){}
  cart = {}; refresh(); setFs(16); if(window.Orders) window.Orders.reset();
  if(window.MuradReg) window.MuradReg.check();   // البيانات اتمسحت: نرجّع شاشة التسجيل
};
document.body.dataset.view = "home";


// ====== البحث بالاسم + التصوير ======
const pick = {};
const getPick = id => pick[id] || (pick[id] = {u:"b", n:1});
function rowHTML(p){
  return `<div class="pcard ${p.out?"out":""}" data-id="${esc(p.id)}"><div class="pimg">${thumb(p)}${offerTag(p)}${p.out?'<span class="pout">غير متوفر</span>':""}</div>
    <b class="pn">${escN(p.name)}</b>
    ${metaHTML(p)}
    <div class="pp"><small class="pl">سعر العبوة الواحدة</small><span class="pv">${priceNow(p)}</span></div>
    ${hasOff(p)?`<div class="pd">${isBonus(p)?bonusTitle(p):offerLine(p)}</div>`:""}</div>`;
}
const toNum = s => parseInt(String(s).replace(/[٠-٩]/g,x=>"٠١٢٣٤٥٦٧٨٩".indexOf(x)).replace(/\D/g,""),10)||1;
function fixPick(p,pk){
  const k = p.strips>1?p.strips:1, max = p.stock*(pk.u==="s"?k:1);
  pk.n = Math.max(1,pk.n);
  if(pk.n>max){ pk.n = Math.max(1,max); toast("المتاح حاليًا: "+(pk.u==="s"?max:p.stock).toLocaleString("ar-EG")); }
  if(pk.u==="s" && pk.n>=k){ pk.u="b"; pk.n = Math.floor(pk.n/k); toast("تم التحويل إلى علبة"); }
}
function addPick(p,pk){
  const k = p.strips>1?p.strips:1, id = p.id;
  let T = (cart[id]||0)*k + (cart[id+":s"]||0) + (pk.u==="s"?pk.n:pk.n*k);
  if(T>p.stock*k){ T = p.stock*k; toast("المتاح حاليًا: "+p.stock.toLocaleString("ar-EG")); }
  delete cart[id]; delete cart[id+":s"];
  if(k>1 && T<k) cart[id+":s"] = T; else cart[id] = Math.floor(T/k);
  refresh(); toast("تمت إضافة "+p.name);
}
// ====== شاشة المنتج (تظهر لما تدوس على الكارت) ======
let pvId = null;
// أيقونة نوع المنتج (شراب / لبوس / كبسول / برشام ...) بتتحدد من كلمة في عمود النوع
function typeIco(t){
  const n = String(t||"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").toLowerCase();
  const W = d => `<svg class="ic" viewBox="0 0 24 24">${d}</svg>`;
  if(/شراب|محلول|معلق|سائل|syrup|susp|solution/.test(n)) return W('<path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3z"/><path d="M7 13h10"/>');
  if(/لبوس|supp/.test(n)) return W('<path d="M4 20l6-6"/><path d="M10 14c-1-4 3-9 9-10-1 6-6 10-9 10z"/>');
  if(/كبسول|caps/.test(n)) return W('<g transform="rotate(-45 12 12)"><rect x="2.5" y="8" width="19" height="8" rx="4"/><path d="M12 8v8"/></g>');
  if(/حقن|امبول|فيال|inj|amp/.test(n)) return W('<path d="M15 4l5 5M13 6l5 5-8 8-5-5zM5 19l-2 2M9 9l2 2"/>');
  if(/كريم|مرهم|جل|لوشن|cream|gel|oint|lotion/.test(n)) return W('<path d="M7 3h10l-1 4H8z"/><path d="M8 7h8v14H8z"/>');
  if(/نقط|قطر|drop/.test(n)) return W('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>');
  if(/بخاخ|سبراي|spray/.test(n)) return W('<path d="M9 9h6v12H9zM10 9V6h4v3M14 4h4"/>');
  if(/برشام|قرص|اقراص|تابلت|tab|فوار/.test(n)) return W('<circle cx="12" cy="12" r="8"/><path d="M4.5 12h15"/>');
  return W('<g transform="rotate(-45 12 12)"><rect x="2.5" y="8" width="19" height="8" rx="4"/><path d="M12 8v8"/></g>');
}
function productView(id){
  const p = P(id); if(!p) return; pvId = id; openSheet("product");
  const pk = getPick(id), k = p.strips>1?p.strips:1, isS = pk.u==="s" && k>1, inCart = cart[id]||0;
  const boxes = inCart + (isS?0:pk.n), d = saveOf(p,boxes);
  const line = isS ? stripPrice(p)*pk.n : boxCost(p,boxes) - boxCost(p,inCart);
  let ofr = "";
  if(isBonus(p)){
    const ex = extraOf(p,boxes);
    ofr = `<div class="ofr on"><b>${bonusTitle(p)}</b><div>العرض ده بيتكرر على <b>كل ${bonusN(p)===1?"علبة":bonusN(p)===2?"علبتين":ar(bonusN(p))+" علب"}</b> بتشتريها — من غير حد أقصى.</div>` +
      (isS ? "" : ex>0 ? `<em class="okk">هتاخد ${ar(boxes+ex)} علب: ${ar(boxes)} بالسعر الكامل + ${ar(ex)} ${bonusWord(p)}${ex<wantEx(p,boxes)?" (المتاح من الإضافية "+ar(ex)+" بس)":""}</em>` : `<em class="hintx">ناقصك ${cnt(bonusN(p)-boxes)} عشان تاخد العلبة ${p.bx===0?"الهدية":"الإضافية"}</em>`) + `</div>`;
  } else if(p.disc>0){
    const need = p.min - boxes, over = p.inc>0 ? Math.max(0, boxes-p.inc) : 0;
    ofr = `<div class="ofr ${need<=0?"on":""}"><b>${esc(p.offer)}</b>${offerExplain(p)}`+
      (need>0 ? `<em class="hintx">لسه ناقصك ${cnt(need)} عشان العرض يشتغل</em>`
              : `<em class="okk">العرض شغال ✓ وفرت ${fmt(d)} على ${cnt(covered(p,boxes))}${over>0?" — و"+cnt(over)+" الزيادة بالسعر العادي":""}</em>`)+`</div>`;
  }
  // صورة العرض تظهر لو: فتحنا من العروض المتحركة، أو العميل حقق شرط العرض (الحد الأدنى من العلب)
  const showPoster = !!(p.offerImg && hasOff(p) && p.offerOn && (pvFromOffer || boxes>=p.min));
  const dis = p.out?"disabled":"";
  const sub = [p.type, p.company?coName(p.company):""].filter(Boolean).join(" - ");
  $("sheet").innerHTML = `<div class="pv-top"><button class="pv-back" data-a="close" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><b>${esc(p.cat)}</b></div>
    <div class="pv-body">
    <div class="pimg big${showPoster?" poster":""}">${thumb(showPoster ? {...p, img:p.offerImg, alts:p.offerAlts} : p)}${offerTag(p)}</div>
    <h1 class="pv-name">${escN(p.name)}</h1>
    ${p.company?`<div class="pv-co"><span class="pv-colg">${p.coLogo?`<img src="${esc(p.coLogo)}" data-alts="${esc((p.coLogoAlts||[]).join("|"))}" alt="" referrerpolicy="no-referrer" onerror="imgFail(this)">`:`<svg class="ic" viewBox="0 0 24 24"><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 10h5a1 1 0 0 1 1 1v10M3 21h18M8 8h2M8 12h2M8 16h2"/></svg>`}</span><b>${esc(coName(p.company))}</b></div>`:""}
    ${p.type&&p.type!=="أخرى"?`<div class="pv-ty"><span class="pv-tyi">${typeIco(p.type)}</span><span>النوع:</span><b>${esc(p.type)}</b></div>`:""}
    <div class="pv-price"><span class="pv-old">${p.op&&!isS?fmt(p.price):""}</span><span class="pv-now">${isS?fmt(stripPrice(p)):(p.op?fmt(p.op):fmt(p.price))}</span></div>
    <div class="pv-unit">${isS?"سعر الشريط الواحد":"سعر العبوة الواحدة"}</div>
    ${inCart?`<div class="inc">في فاتورتك: ${ar(inCart)} ${boxWord(inCart)}</div>`:""}
    ${ofr}
    <div class="prow"><b class="pv-ql">الكمية المطلوبة</b><div class="qty"><button data-pv="inc" ${dis} aria-label="زيادة">+</button><input class="qin" data-pv="inp" inputmode="numeric" value="${pk.n}" ${dis}><button data-pv="dec" ${dis} aria-label="نقص">−</button></div></div>
    ${k>1?`<div class="seg sm pv-seg"><button data-pv="ub" class="${isS?"":"on"}">علبة</button><button data-pv="us" class="${isS?"on":""}">شريط</button></div>`:""}
    </div>
    <div class="pv-bar"><button class="go pv-add" data-pv="add" ${dis}>${p.out?"غير متوفر":`<span>أضف للفاتورة</span><b>${fmt(line)}</b>`}</button></div>`;
}
function pvAct(a,val,n){
  const p = P(pvId), pk = getPick(pvId); if(!p) return;
  if(a==="ub"){ pk.u="b"; pk.n=1; } else if(a==="us"){ pk.u = p.strips>1?"s":"b"; pk.n=1; }
  else if(a==="inc") pk.n++; else if(a==="dec") pk.n--; else if(a==="inp") pk.n = toNum(val);
  else if(a==="need"){ pk.u="b"; pk.n += n; }
  else if(a==="add"){ addPick(p,pk); pk.n=1; pk.u="b"; if(pvFromCart){ pvFromCart=false; cartView(); } else close(); return; }
  fixPick(p,pk); productView(pvId);
}
$("sheet").addEventListener("click", e=>{ const b = e.target.closest("[data-pv]"); if(!b || b.tagName==="INPUT") return; pvAct(b.dataset.pv, null, +b.dataset.n||0); });
$("sheet").addEventListener("change", e=>{ if(e.target.dataset && e.target.dataset.pv==="inp") pvAct("inp", e.target.value); });
document.addEventListener("click", e=>{ const c = e.target.closest(".pcard"); if(c && !c.classList.contains("out")){ pvFromOffer = false; productView(c.dataset.id); } });
// تطابق صوتي: "panadol" = "بنادول" و "senor" = "سنيور" = "سينيور" (بنقارن بصمة الحروف الساكنة لكل كلمة)
function phon(p,w){
  if(!/[a-zء-ي]/.test(w)) return false;
  const kw = skel(w); if(kw.length<3) return false;
  const sks = p._sk2 || (p._sk2 = norm(p.name+" "+p.alias).split(/\s+/).map(skel).filter(k=>k.length>=2));
  return sks.some(k=>k===kw || k.startsWith(kw));
}
function nameSearch(){
  const raw = $("q").value, t = norm(raw).split(/\s+/).filter(Boolean), box = $("sres");
  if(!t.length){ box.innerHTML = `<div class="empty"><b>${svg("search")}</b>اكتب اسم الدواء أو المنتج (عربي أو إنجليزي)</div>`; return; }
  const list = [], seen = new Set();
  for(const p of PRODUCTS){ if(t.every(w=>p._h.includes(w))){ list.push(p); seen.add(p); if(list.length>=40) break; } }          // تطابق حرفي الأول
  if(list.length<40) for(const p of PRODUCTS){ if(!seen.has(p) && t.every(w=>p._h.includes(w) || phon(p,w))){ list.push(p); if(list.length>=40) break; } }  // وبعده التطابق الصوتي (عربي <-> إنجليزي)
  box.innerHTML = list.length ? list.map(rowHTML).join("") : `<div class="empty"><b>${svg("search")}</b>مفيش نتيجة لـ "${esc(raw)}"<br>جرّب اسم تاني أو صوّر العلبة</div>`;
}
const debounce = (f,ms)=>{ let t; return (...a)=>{ clearTimeout(t); t = setTimeout(()=>f(...a),ms); }; };
$("q").addEventListener("input", debounce(nameSearch,150));

// ====== صفحة القسم: منتجات القسم + بحث خاص بالقسم بس ======
let curCat = "";
const CAT_PAGE = 40;
let catList = [], catShown = 0;
const moreBtn = n => `<button class="go" id="catMore" style="display:block;margin:14px auto">عرض المزيد (${n.toLocaleString("ar-EG")} متبقي)</button>`;

function catSearch(){
  const t = norm($("cq").value).split(/\s+/).filter(Boolean);
  catList = PRODUCTS.filter(p=>p.cat===curCat && t.every(w=>p._hc.includes(w) || phon(p,w)));
  if(window.catPost) catList = window.catPost(catList);   // ترتيب/تصفية (home2.js)
  catShown = Math.min(CAT_PAGE, catList.length);
  $("ccount").textContent = catList.length ? catList.length.toLocaleString("ar-EG")+" منتج" : "";
  $("cres").innerHTML = catList.length ? catList.slice(0,catShown).map(window.catRow||rowHTML).join("") + (catShown<catList.length ? moreBtn(catList.length-catShown) : "")
    : `<div class="empty"><b>${svg("search")}</b>${t.length?`مفيش نتيجة لـ "${esc($("cq").value)}" في ${esc(curCat)}`:"مفيش منتجات في القسم ده"}</div>`;
}
$("cres").addEventListener("click", e=>{
  const b = e.target.closest("#catMore"); if(!b) return;
  const next = catList.slice(catShown, catShown+CAT_PAGE); catShown += next.length; b.remove();
  $("cres").insertAdjacentHTML("beforeend", next.map(window.catRow||rowHTML).join("") + (catShown<catList.length ? moreBtn(catList.length-catShown) : ""));
});
function openCat(c){
  curCat = c; $("ctitle").textContent = c; $("cq").value = "";
  show("cat"); catSearch();
  if(window.catOpened) window.catOpened(c);
}
$("cq").addEventListener("input", debounce(catSearch,150));
$("cback").onclick = ()=>show("home");

function setTab(t){
  $("stabs").querySelectorAll("button").forEach(b=>b.classList.toggle("on", b.dataset.t===t));
  $("t-name").hidden = t!=="name"; $("t-scan").hidden = t!=="scan";
}
$("stabs").addEventListener("click", e=>{ const b=e.target.closest("[data-t]"); if(b) setTab(b.dataset.t); });
nameSearch();

// --- التعرف على الأسماء من النص ---
// "بصمة صوتية": بنحوّل الاسم (عربي أو إنجليزي) لهيكل حروفه الساكنة عشان "Panadol" و"بنادول" يطلعوا نفس البصمة (bndl)
const AR_K = {"ب":"b","ت":"t","ط":"t","ث":"s","س":"s","ص":"s","ج":"j","غ":"j","ح":"h","خ":"h","ه":"h","ة":"h","د":"d","ض":"d","ذ":"z","ز":"z","ظ":"z","ر":"r","ش":"X","ك":"k","ق":"k","ل":"l","م":"m","ن":"n","ف":"f"};
function skel(w){
  w = norm(String(w)).replace(/[^a-zء-ي]/g,"");
  w = w.replace(/ph/g,"f").replace(/sh/g,"X").replace(/ch/g,"X").replace(/th/g,"t").replace(/ck/g,"k").replace(/x/g,"ks").replace(/c(?=[eiy])/g,"s");
  let o = "";
  for(const ch of w){
    let k = AR_K[ch];
    if(k===undefined){ if(/[a-z]/.test(ch)) k = {p:"b",v:"f",q:"k",c:"k",g:"j",w:"",y:"",a:"",e:"",i:"",o:"",u:""}[ch] ?? ch; else k = ""; }
    if(k && o[o.length-1]!==k) o += k;
  }
  return o;
}
const STOPW = ["مجم","ملجم","قرص","اقراص","شراب","كبسولات","مضاد","حيوي","للشعر","للقشرة","للبرد","للوجه","للبشره","كريم","زيت","جهاز","سيروم","معجون","اسنان","بلسم","غسول","قياس","اطفال","فيتامين","vitamin","شامبو","tablets","tablet","capsules","cream","gel","syrup","drops","mg","extra","اكسترا","forte","فورت","plus","بلس","advance","كولد","cold","flu","new","for","and","the"];
const STOP = new Set(STOPW.map(norm)), STOPK = new Set(STOPW.map(skel).filter(Boolean));
function lev(a,b){
  if(Math.abs(a.length-b.length)>2) return 9;
  const m=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){ let prev=m[0]; m[0]=i; for(let j=1;j<=b.length;j++){ const t=m[j]; m[j]=Math.min(m[j]+1,m[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=t; } }
  return m[b.length];
}
function matchText(text){
  const nt = norm(text), raw = nt.split(/[^a-z0-9ء-ي]+/).filter(w=>w.length>=3);
  const words = [...new Set(raw.filter(w=>w.length>=4))];
  const wk = [...new Set(raw.map(skel).filter(k=>k.length>=4))], out = [];
  PRODUCTS.forEach(p=>{
    const toks = p._tk || (p._tk = [...new Set(norm(p.name+" "+p.alias).split(/\s+/).filter(t=>t.length>=3 && !/^\d+$/.test(t) && !STOP.has(t)))]);
    const sks = p._sk || (p._sk = toks.map(skel));
    let sc = 0;
    toks.forEach((t,ti)=>{
      if(t.length>=4 && nt.includes(t)){ sc+=3; return; }
      const k = sks[ti];
      if(k.length<4 || STOPK.has(k)){ return; }                                      // بصمات قصيرة بتتطابق مع أي خربشة: نتجاهلها
      if(wk.includes(k)) sc += 3;                                                    // نفس البصمة الصوتية (عربي/إنجليزي)
    });
    if(sc>0) out.push({p,sc});
  });
  out.sort((a,b)=>b.sc-a.sc);
  const best = out.length ? out[0].sc : 0;
  // نعرض بس النتايج القوية: لو مفيش تطابق واضح منعرضش حاجة بدل ما نطلّع أدوية ملهاش علاقة
  const min = Math.ceil(best*0.6);
  const list = best<3 ? [] : out.filter(r=>r.sc>=min).slice(0,10).map(r=>r.p);
  list.best = best; return list;
}
// --- قراءة الصورة ---
let tesLoad = null;
function loadTes(){
  return tesLoad || (tesLoad = new Promise((res,rej)=>{
    if(window.Tesseract) return res();
    const urls = ["https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js","https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"];
    const next = i => {
      if(i>=urls.length){ tesLoad=null; return rej(new Error("load")); }
      const sc = document.createElement("script"); sc.src = urls[i];
      sc.onload = res; sc.onerror = ()=>{ sc.remove(); next(i+1); };
      document.head.appendChild(sc);
    };
    next(0);
  }));
}
// تجهيز الصورة: تكبير الصغيرة، رمادي + رفع التباين (بيحسّن قراءة العلب والروشتات)
function prepImage(file){
  return new Promise((res,rej)=>{
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = ()=>{
      const m = Math.max(im.width,im.height), k = m>2000 ? 2000/m : (m<1200 ? 1200/m : 1), c = document.createElement("canvas");
      c.width = Math.round(im.width*k); c.height = Math.round(im.height*k);
      const x = c.getContext("2d"); x.drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u);
      const d = x.getImageData(0,0,c.width,c.height), a = d.data; let lo=255, hi=0;
      for(let i=0;i<a.length;i+=4){ const g = (a[i]*.299+a[i+1]*.587+a[i+2]*.114)|0; a[i]=a[i+1]=a[i+2]=g; if(g<lo)lo=g; if(g>hi)hi=g; }
      const sp = Math.max(40,hi-lo);
      for(let i=0;i<a.length;i+=4){ const v = Math.max(0,Math.min(255,((a[i]-lo)*255/sp)|0)); a[i]=a[i+1]=a[i+2]=v; }
      x.putImageData(d,0,0); res(c);
    };
    im.onerror = rej; im.src = u;
  });
}
function inkImage(src){
  const w=src.width, h=src.height, c=document.createElement("canvas"); c.width=w; c.height=h;
  const x=c.getContext("2d"), d=src.getContext("2d").getImageData(0,0,w,h), a=d.data;
  const I=new Float64Array((w+1)*(h+1));                                  // integral image لمتوسط الإضاءة المحلي
  for(let y=1;y<=h;y++){ let row=0; for(let xx=1;xx<=w;xx++){ row+=a[((y-1)*w+xx-1)*4]; I[y*(w+1)+xx]=I[(y-1)*(w+1)+xx]+row; } }
  const r=Math.max(12,Math.round(Math.min(w,h)/18)), out=x.createImageData(w,h), o=out.data;
  for(let y=0;y<h;y++){ const y0=Math.max(0,y-r), y1=Math.min(h,y+r+1);
    for(let xx=0;xx<w;xx++){ const x0=Math.max(0,xx-r), x1=Math.min(w,xx+r+1);
      const m=(I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0])/((x1-x0)*(y1-y0));
      const v=a[(y*w+xx)*4]<m*0.72?0:255, i=(y*w+xx)*4; o[i]=o[i+1]=o[i+2]=v; o[i+3]=255; } }
  x.putImageData(out,0,0); return c;
}
async function ocrLang(canvas, lang, base, span, prog){
  const w = await Tesseract.createWorker(lang, 1, {logger:m=>{ if(m.status==="recognizing text") prog(base+m.progress*span,"جاري قراءة الصورة..."); }});
  try{
    try{ await w.setParameters({tessedit_pageseg_mode:"11"}); }catch(_){}      // نص متفرق: أنسب للعلب
    return (await w.recognize(canvas)).data.text || "";
  } finally { try{ await w.terminate(); }catch(_){} }
}
async function readText(canvas, prog){
  if(RECOGNIZE_URL){
    const r = await fetch(RECOGNIZE_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:canvas.toDataURL("image/jpeg",.85)})});
    const j = await r.json(); return (j.names||[]).join("\n")+"\n"+(j.text||"");
  }
  prog(0,"جاري تجهيز قارئ النصوص (أول مرة بياخد وقت)...");
  await loadTes();
  // قراءة إنجليزي وعربي كل واحدة لوحدها (أدق من دمجهم)، ولو واحدة فشلت نكمل بالتانية
  let text = "", ok = 0, err = null;
  for(const [lang,base] of [["eng",0],["ara",.5]]){
    try{ text += "\n" + await ocrLang(canvas, lang, base, .5, prog); ok++; }catch(e){ err = e; }
  }
  if(!ok) throw err || new Error("ocr");
  return text;
}
async function scan(file){
  if(!file) return;
  const stat=$("stat"), pgb=$("pgb"), stx=$("stx"), out=$("scanRes");
  out.innerHTML=""; stat.hidden=false; pgb.style.width="3%"; stx.textContent="جاري تحضير الصورة...";
  try{
    const c = await prepImage(file);
    $("prev").src = c.toDataURL("image/jpeg",.7); $("prev").hidden = false;
    const text = await readText(c,(p,m)=>{ pgb.style.width = Math.max(3,Math.round(p*100))+"%"; stx.textContent = m; });
    let list = matchText(text), fullText = text;
    if(!list.length && !RECOGNIZE_URL){                                    // محاولة تانية مخصوص للخط اليدوي / الورق المسطّر
      try{ const t2 = await readText(inkImage(c),(p,m)=>{ pgb.style.width = Math.max(3,Math.round(p*100))+"%"; stx.textContent = "محاولة تانية لقراءة الخط اليدوي..."; });
           fullText = text+"\n"+t2; list = matchText(fullText); }catch(_){}
    }
    stat.hidden = true;
    out.innerHTML = list.length
      ? `<div class="found"><h2>لقينا ${list.length.toLocaleString("ar-EG")} ${list.length>2?"أدوية":"دواء"}</h2></div>`+`<div class="pgrid">${list.map(rowHTML).join("")}</div>`+
        `<button class="go" id="addAll">أضف الكل للفاتورة</button>`+rawBox(fullText)
      : `<div class="empty"><b>${svg("search")}</b>مقدرناش نتعرف على اسم دواء واضح<br>الخط اليدوي صعب على القارئ. جرب صورة أقرب وأوضح، أو ابحث بالاسم</div><button class="go" id="toName">ابحث بالاسم</button>`+rawBox(fullText);
    out._list = list;
  }catch(err){
    stat.hidden = true;
    out.innerHTML = `<div class="empty"><b>${svg("alert")}</b>حصلت مشكلة في قراءة الصورة (محتاجة إنترنت).<br>جرب تاني أو ابحث بالاسم</div><button class="go" id="toName">ابحث بالاسم</button>`;
  }
}
const rawBox = t => t.trim() ? `<details class="raw"><summary>النص اللي اتقرا من الصورة</summary><pre>${esc(t.trim())}</pre></details>` : "";
$("fcam").addEventListener("change", e=>{ scan(e.target.files[0]); e.target.value=""; });
$("fgal").addEventListener("change", e=>{ scan(e.target.files[0]); e.target.value=""; });
$("scanRes").addEventListener("click", e=>{
  if(e.target.id==="toName"){ setTab("name"); $("q").focus(); }
  if(e.target.id==="addAll"){
    const list = $("scanRes")._list || []; let n=0;
    list.forEach(p=>{ if(p.out) return; const pk=getPick(p.id); addPick(p,pk); pk.n=1; pk.u="b"; n++; });
    toast("تمت إضافة "+n.toLocaleString("ar-EG")+" صنف للفاتورة");
  }
});

fillIcons(); boot();

// ====== النسخة والتحديث (PWA) ======
$("ver").textContent = "الإصدار " + (CFG.APP_VERSION||"1.0.0") + " · " + (CFG.BUILD||"dev");
function showUpdate(w){
  $("upd").hidden = false;
  $("updBtn").onclick = ()=>{ $("updBtn").textContent = "جاري التحديث..."; w.postMessage({type:"SKIP_WAITING"}); };
}
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  let reg = null, reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(!reloading){ reloading = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js").then(r=>{
    reg = r;
    if(r.waiting && navigator.serviceWorker.controller) showUpdate(r.waiting);
    r.addEventListener("updatefound", ()=>{ const w = r.installing; w.addEventListener("statechange", ()=>{ if(w.state==="installed" && navigator.serviceWorker.controller) showUpdate(w); }); });
    setInterval(()=>r.update(), 30*60*1000);
  }).catch(()=>{});
  $("chkUpd").onclick = async ()=>{
    if(!reg){ toast("التحديث متاح على النسخة المنشورة بس"); return; }
    try{ await reg.update(); }catch(e){}
    toast(reg.installing || reg.waiting ? "في نسخة جديدة، هتظهر لك رسالة التحديث" : "أنت على آخر نسخة");
  };
} else { $("chkUpd").onclick = ()=>toast("التحديث متاح على النسخة المنشورة بس"); }

// ===== شغل برنامج مش متصفح: ممنوع القائمة المنبثقة (كليك يمين / ضغطة مطولة) والتحديد والسحب (إلا داخل خانات الكتابة علشان اللصق يشتغل) =====
(function () {
  var isField = function (t) { return !!(t && t.closest && t.closest("input,textarea,[contenteditable='true']")); };
  document.addEventListener("contextmenu", function (e) { if (!isField(e.target)) e.preventDefault(); }, true);
  document.addEventListener("selectstart", function (e) { if (!isField(e.target)) e.preventDefault(); }, true);
  document.addEventListener("dragstart", function (e) { e.preventDefault(); }, true);
  ["copy", "cut"].forEach(function (n) { document.addEventListener(n, function (e) { if (!isField(e.target)) e.preventDefault(); }, true); });
  document.addEventListener("keydown", function (e) {
    var k = String(e.key || "").toLowerCase();
    if (e.key === "F12" || ((e.ctrlKey || e.metaKey) && (k === "u" || k === "s" || k === "p")) || ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === "i" || k === "j" || k === "c"))) e.preventDefault();
  }, true);
})();

// ===== إشعارات النظام (توصل حتى لو البرنامج مقفول) — بتشتغل في نسخة الأندرويد (APK) لما Firebase يكون متركّب =====
(function(){
  const PN = () => capP("PushNotifications");
  let tok = ""; try{ tok = localStorage.getItem("mrad_pt") || ""; }catch(e){}
  async function sync(){
    const url = (window.APP_CONFIG||{}).ORDERS_URL; if(!tok || !url) return;
    const all = (window.Orders && window.Orders.cids) ? window.Orders.cids() : [];
    let done = {}; try{ done = JSON.parse(localStorage.getItem("mrad_pt_done") || "{}"); }catch(e){}
    let ph = ""; try{ ph = localStorage.getItem("mrad_pt_phone") || ""; }catch(e){}
    let dev = ""; try{ dev = localStorage.getItem("mrad_dev") || ""; if(!dev){ dev = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2,10); localStorage.setItem("mrad_dev", dev); } }catch(e){}
    const needC = all.filter(c => done[c] !== tok).slice(0, 30), needP = ph && done["tel:"+ph] !== tok, needD = dev && done["dev:"+dev] !== tok;
    if(!needC.length && !needP && !needD) return;
    try{
      const r = await fetch(url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body: JSON.stringify({action:"custToken", token: tok, cids: needC, phone: needP ? ph : "", device: needD ? dev : ""}), redirect:"follow"});
      const j = await r.json();
      if(j && j.ok){ needC.forEach(c => done[c] = tok); if(needP) done["tel:"+ph] = tok; if(needD) done["dev:"+dev] = tok; try{ localStorage.setItem("mrad_pt_done", JSON.stringify(done)); }catch(e){} }
    }catch(e){}
  }
  // الضغط على إشعار عرض: يفتح المنتج مباشرة زي ما العميل داس على الكارت المتحرك (يستنى المنتجات تتحمّل لو التطبيق لسه بيفتح)
  function openOfferFromPush(id){
    const t0 = Date.now();
    const iv = setInterval(() => {
      const b = document.body, locked = b && (b.classList.contains("intro-lock") || document.getElementById("mgate"));
      if(locked && Date.now()-t0 < 25000) return;
      if(!id){ clearInterval(iv); try{ show("home"); }catch(e){} return; }
      if(typeof P === "function" && P(id)){ clearInterval(iv); try{ show("home"); pvFromOffer = true; productView(id); }catch(e){} return; }
      if(Date.now()-t0 > 20000){ clearInterval(iv); try{ show("home"); }catch(e){} }
    }, 300);
  }
  async function init(ask){
    const p = PN(); if(!p) return;
    try{
      let s = await p.checkPermissions();
      if(s.receive !== "granted"){ if(!ask || s.receive === "denied") return; s = await p.requestPermissions(); if(s.receive !== "granted") return; }
      try{ await p.createChannel({id:"ouf_orders_v2", name:"حالة الطلب", description:"إشعارات حالة طلبك", importance:5, visibility:1, vibration:true, lights:true}); }catch(e){}
      try{ await p.createChannel({id:"ouf_chat_v1", name:"رسائل المندوب", description:"رسائل المحادثة مع المندوب", importance:5, visibility:1, vibration:true, lights:true}); }catch(e){}
      try{ await p.createChannel({id:"ouf_brand_v2", name:"رسائل الصيدلية", description:"رسائل وعروض من صيدلية عوف", importance:5, visibility:1, vibration:true, lights:true}); }catch(e){}
      try{ await p.createChannel({id:"ouf_brand_quiet_v2", name:"رسائل الصيدلية (ليلاً)", description:"رسائل الصيدلية بالليل", importance:4, visibility:1, vibration:true}); }catch(e){}
      await p.removeAllListeners();
      p.addListener("registration", t => { tok = t.value; try{ localStorage.setItem("mrad_pt", tok); }catch(e){} sync(); });
      p.addListener("pushNotificationReceived", () => { try{ if(window.Orders) window.Orders.sync(); }catch(e){} });
      p.addListener("pushNotificationActionPerformed", a => {
        const d = (a && a.notification && a.notification.data) || {};
        try{
          if(d.type === "offer"){ openOfferFromPush(d.id); return; }
          if(d.type === "brand"){ show("home"); return; }
          if(d.type === "chat"){ show("orders"); if(window.Orders) window.Orders.sync(); setTimeout(() => { try{ window.Chat && window.Chat.open(+d.bon); }catch(e){} }, 450); return; }
          show("orders"); if(window.Orders) window.Orders.sync();
        }catch(e){}
      });
      await p.register();
    }catch(e){}
  }
  window.MuradPush = { init, sync };
  setTimeout(() => init(false), 2500);
  document.addEventListener("visibilitychange", () => { if(!document.hidden){ try{ init(false); }catch(e){} } });
})();

// ===== الصلاحيات الإجبارية (بعد الانترو مباشرة) =====
(function(){

  // ===== بوابة الصلاحيات: مفيش استخدام للتطبيق قبل ما كل الصلاحيات المطلوبة تتوافق عليها =====
  var Gate = (function (cfg) {
    var el = null, started = false, busy = false, done = false, autoTries = 0, timer = null;
    var P_ = function (n) { try { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]; } catch (e) { return null; } };
    var isNative = function () { try { return !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() !== "web"); } catch (e) { return false; } };
    var norm = function (s) { return s === "granted" ? "granted" : (s === "denied" ? "denied" : "prompt"); };
    function needs() {
      var L = [{
        id: "loc", icon: "📍", title: "الموقع الدقيق", desc: cfg.locDesc,
        check: function () {
          var G = P_("Geolocation");
          if (G && G.checkPermissions) return Promise.resolve(G.checkPermissions()).then(function (s) { return s.location === "granted" ? "granted" : norm(s.location === "denied" ? "denied" : s.location); });
          if (navigator.permissions && navigator.permissions.query) return navigator.permissions.query({ name: "geolocation" }).then(function (p) { return norm(p.state); }).catch(function () { return "prompt"; });
          return Promise.resolve("prompt");
        },
        ask: function () {
          var G = P_("Geolocation");
          if (G && G.requestPermissions) return Promise.resolve(G.requestPermissions({ permissions: ["location"] }));
          return new Promise(function (ok) { try { navigator.geolocation.getCurrentPosition(function () { ok(); }, function () { ok(); }, { timeout: 9000 }); } catch (e) { ok(); } });
        }
      }];
      var PN = P_("PushNotifications");
      if (cfg.notif() && PN) L.unshift({
        id: "ntf", icon: "🔔", title: "الإشعارات", desc: cfg.ntfDesc,
        check: function () { return Promise.resolve(PN.checkPermissions()).then(function (s) { return norm(s.receive); }); },
        ask: function () { return Promise.resolve(PN.requestPermissions()); }
      });
      return L;
    }
    function css() {
      if (document.getElementById("mgateCss")) return;
      var s = document.createElement("style"); s.id = "mgateCss";
      s.textContent = "#mgate{position:fixed;inset:0;z-index:2147483647;background:#0F1115;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;direction:rtl;overflow:auto;-webkit-user-select:none;user-select:none}" +
        "#mgate .g-b{width:100%;max-width:380px}#mgate h2{margin:0 0 6px;font-size:1.3rem;text-align:center}#mgate .g-s{margin:0 0 18px;text-align:center;opacity:.75;font-size:.9rem;line-height:1.7}" +
        "#mgate .g-i{display:flex;align-items:center;gap:12px;padding:14px;border-radius:14px;background:#1A1D24;border:1.5px solid #3a3f4a;margin-bottom:10px}" +
        "#mgate .g-i.ok{border-color:#39FF14}#mgate .g-i.no{border-color:#FF4D4D}#mgate .g-ic{font-size:1.5rem}#mgate .g-t{flex:1}#mgate .g-t b{display:block;font-size:1rem}#mgate .g-t small{opacity:.7;font-size:.8rem;line-height:1.5}" +
        "#mgate .g-st{font-weight:800;font-size:1.2rem}#mgate .ok .g-st{color:#39FF14}#mgate .no .g-st{color:#FF4D4D}" +
        "#mgate button{display:block;width:100%;margin-top:14px;border:0;border-radius:14px;padding:15px;font:inherit;font-weight:800;font-size:1.05rem;background:#39FF14;color:#06210a}" +
        "#mgate .g-h{margin-top:12px;padding:12px;border-radius:12px;background:rgba(255,77,77,.12);border:1px solid #FF4D4D;font-size:.85rem;line-height:1.8;display:none}";
      document.head.appendChild(s);
    }
    function draw(list, st) {
      css();
      if (!el) { el = document.createElement("div"); el.id = "mgate"; document.body.appendChild(el); el.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".g-go")) { autoTries = 0; ask(); } }); }
      var denied = st.some(function (s) { return s === "denied"; });
      el.innerHTML = '<div class="g-b"><h2>صلاحيات مطلوبة</h2><p class="g-s">علشان ' + cfg.appName + ' يشتغل لازم توافق على الصلاحيات دي. مش هتقدر تكمل من غيرها.</p>' +
        list.map(function (n, i) { var g = st[i] === "granted"; return '<div class="g-i ' + (g ? "ok" : "no") + '"><span class="g-ic">' + n.icon + '</span><span class="g-t"><b>' + n.title + "</b><small>" + n.desc + '</small></span><span class="g-st">' + (g ? "✓" : "✗") + "</span></div>"; }).join("") +
        '<button type="button" class="g-go">السماح بالصلاحيات</button>' +
        '<div class="g-h" style="display:' + (denied ? "block" : "none") + '">الصلاحية متقفلة من إعدادات الموبايل. افتح <b>الإعدادات ← التطبيقات ← ' + cfg.appName + ' ← الأذونات</b> وفعّلها، وبعدين ارجع للتطبيق وهيكمل لوحده.</div></div>';
    }
    function states() { var list = needs(); return Promise.all(list.map(function (n) { return n.check().catch(function () { return "prompt"; }); })).then(function (st) { return { list: list, st: st }; }); }
    function refresh() {
      if (!started || !isNative()) return Promise.resolve(true);
      return states().then(function (r) {
        var miss = r.st.some(function (s) { return s !== "granted"; });
        if (!miss) { if (el) { el.remove(); el = null; } if (!done) { done = true; try { cfg.onGranted && cfg.onGranted(); } catch (e) {} } return true; }
        done = false; draw(r.list, r.st); return false;
      });
    }
    function ask() {
      if (busy) return Promise.resolve(); busy = true;
      return states().then(function (r) {
        return r.list.reduce(function (p, n, i) { return p.then(function () { return r.st[i] === "granted" ? 0 : n.ask().catch(function () {}); }); }, Promise.resolve());
      }).then(function () { busy = false; return refresh(); }, function () { busy = false; }).then(function (ok) {
        if (ok === false) return states().then(function (r) {   // لو لسه ينفع يتسأل (لغى الرسالة) نرجّعها تاني لحد ما يوافق
          if (r.st.some(function (s) { return s === "prompt"; }) && autoTries++ < 8) setTimeout(function () { if (el && !busy) ask(); }, 800);
        });
      });
    }
    function start() {
      if (started || !isNative()) return; started = true;
      refresh().then(function (ok) { if (!ok) ask(); });
      var A = P_("App"); if (A && A.addListener) { try { A.addListener("appStateChange", function (s) { if (s && s.isActive) refresh(); }); } catch (e) {} }
      document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
      window.addEventListener("focus", function () { refresh(); });
      timer = setInterval(function () { if (el) refresh(); }, 1500);
    }
    return { start: start, refresh: refresh };
  })({ appName: "تطبيق الصيدلية", locDesc: "علشان نحسب التوصيل ونوصّلك طلبك لمكانك بدقة", ntfDesc: "علشان توصلك حالة طلبك (قبول، تجهيز، في الطريق، وصول) حتى لو التطبيق مقفول", notif: function () { return !!capP("PushNotifications"); }, onGranted: function () { try { if (window.MuradPush) window.MuradPush.init(true); } catch (e) {} } });

  window.MuradGate = Gate;
  function go(){
    const t0 = Date.now();
    const iv = setInterval(()=>{ const b = document.body; if(!b || !b.classList.contains("intro-lock") || Date.now()-t0 > 20000){ clearInterval(iv); Gate.start(); } }, 250);
  }
  if(document.readyState === "complete") go(); else window.addEventListener("load", go);
})();
