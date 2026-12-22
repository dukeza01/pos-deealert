/**
 * Dee Alert POS — app.js (UI)
 * ข้อมูลผ่าน store.js (Firebase หรือ Demo) · วิเคราะห์ผ่าน analytics.js
 */
import { esc, r2, money, dayKey, addDays, parseOptions, calcTotals, priceLines, itemsText, customerKey,
  promptPayPayload, emvInfo, emvWithAmount, TEMP_LABEL, allowedToppings, optionPrices,
  isDelivery, channelPrice, autoChannelPrice, channelAddonPrice, autoAddonPrice, groupsOf, defaultChoices, asksSweet, gpOf, roundUp, optKey,
  loyaltyCfg, memberPhone, countsCup, earnedCups, cardQty, telQty, canBeFree, markFree, unfree } from './core.js';
import { createStore, sampleMenuItems, SHOP_TOPPINGS } from './store.js';
import { drinkArt, artBg } from './art.js';
import { analyze, insights, toCSV, DOW } from './analytics.js';

const CONFIG = window.CAFE_CONFIG || {};
const QS = new URLSearchParams(location.search);
const MODE = QS.get('mode') === 'customer' ? 'customer' : 'staff';
const TABLE = (QS.get('table') || '').slice(0, 20);
/** ลิงก์ลูกค้าที่ไม่มีเลขโต๊ะ = สั่งล่วงหน้า มารับเองที่ร้าน */
const PICKUP = MODE === 'customer' && !TABLE;
const APP_URL = String(CONFIG.publicUrl || (location.origin + location.pathname)).replace(/\/index\.html$/, '/').replace(/\/?$/, '/');

/* ---------------- helpers ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const STATUS_TH = { pending: 'ค้างชำระ', paid: 'ชำระแล้ว', served: 'เสิร์ฟแล้ว', cancelled: 'ยกเลิก' };
const METHOD_TH = { cash: 'เงินสด', promptpay: 'QR พร้อมเพย์', card: 'บัตร', platform: 'ผ่านแอป' };
function loadLocal(k, d) { try { const v = localStorage.getItem('deealert_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function saveLocal(k, v) { try { localStorage.setItem('deealert_' + k, JSON.stringify(v)); } catch (e) {} }
function toast(msg, isErr) {
  const t = document.createElement('div'); t.className = 'toast' + (isErr ? ' err' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), isErr ? 4200 : 2400);
}
let busyN = 0;
function busy(on) {
  busyN = Math.max(0, busyN + (on ? 1 : -1));
  let el = $('#loading');
  if (busyN && !el) { el = document.createElement('div'); el.id = 'loading'; el.className = 'loading'; el.innerHTML = '<div class="spinner"></div>'; document.body.appendChild(el); }
  if (!busyN && el) el.remove();
}
async function run(fn) {
  busy(true);
  try { return await fn(); } catch (e) { console.error(e); toast(friendlyErr(e), true); throw e; } finally { busy(false); }
}
function friendlyErr(e) {
  const m = (e && (e.code || e.message)) || String(e);
  if (/permission-denied|insufficient permissions/i.test(m)) return 'ไม่มีสิทธิ์ทำรายการนี้ (ตรวจสอบ Firestore Rules / สิทธิ์พนักงาน)';
  if (/unavailable|offline|network/i.test(m)) return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้';
  return (e && e.message) || m;
}
function modal(html, opts = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal" style="' + (opts.width ? 'max-width:' + opts.width + 'px' : '') + '">' + html + '</div>';
  bg.addEventListener('click', e => { if (e.target === bg && !opts.sticky) closeModal(bg); });
  $('#modal-root').appendChild(bg); hydrateIcons(bg); return bg;
}
function closeModal(el) { (el || $('#modal-root').lastElementChild)?.remove(); }
function closeAllModals() { $('#modal-root').innerHTML = ''; }
const head = (title, sub) => '<div class="modal-head"><div class="grow"><h3>' + title + '</h3>' + (sub ? '<div class="muted small">' + sub + '</div>' : '') + '</div><button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>';
const maskPhone = s => String(s || '').replace(/(\d{3})\d{3}(\d{4})/, '$1-xxx-$2');

/* ---------------- icons & logo ---------------- */
const ICONS = {
  cart: '<path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  chart: '<path d="M5 20V11M11 20V5M17 20v-6M3 20h18"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  print: '<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="M5 12l5 5L20 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM20 14v.01M14 20h2M18 18h2v2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  cup: '<path d="M4 9h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7S10.5 3 8.3 3a2 2 0 0 0 0 4zM12 7s1.5-4 3.7-4a2 2 0 0 1 0 4z"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  compress: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  bike: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-8h5l3 8M10 9H8M15 9l-1-3h-2"/>',
  store: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-5h6v5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  del: '<path d="M20 6H9l-6 6 6 6h11z"/><path d="M12 10l4 4M16 10l-4 4"/>'
};
const ic = (n, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
function hydrateIcons(root) { (root || document).querySelectorAll('i[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); }); }
const placeholderHtml = () => ic('cup');
const logoSrc = () => (S.settings && S.settings.logoUrl) || 'assets/logo.webp';
function applyLogo() { $$('img[data-logo]').forEach(i => { if (i.getAttribute('src') !== logoSrc()) i.src = logoSrc(); }); }

/* ---------------- QR ---------------- */
function qrDataUrl(text, size = 320) {
  if (!window.QRCode || !text) return '';
  const div = document.createElement('div');
  new QRCode(div, { text, width: size, height: size, correctLevel: QRCode.CorrectLevel.M });
  const c = div.querySelector('canvas');
  return c ? c.toDataURL('image/png') : (div.querySelector('img')?.src || '');
}
/** QR รับเงินตามโหมดที่ตั้งไว้ → { src, label, note, dynamic } */
function payQr(amount) {
  const s = S.settings;
  if (s.payQrMode === 'image-amount' && s.payQrPayload) {
    const p = emvWithAmount(s.payQrPayload, amount);
    if (p) return { src: qrDataUrl(p), label: s.payQrLabel || 'Thai QR Payment', dynamic: true };
  }
  if (s.payQrMode === 'image' && s.payQrImage) return { src: s.payQrImage, label: s.payQrLabel || 'QR ร้าน', note: 'ลูกค้ากรอกยอดเงินเอง', dynamic: false, raw: true };
  if (s.promptpayId) return { src: qrDataUrl(promptPayPayload(s.promptpayId, amount)), label: 'PromptPay', sub: (s.promptpayName || '') + ' ' + maskId(s.promptpayId), dynamic: true };
  if (s.payQrImage) return { src: s.payQrImage, label: s.payQrLabel || 'QR ร้าน', note: 'ลูกค้ากรอกยอดเงินเอง', dynamic: false, raw: true };
  return null;
}
function payQrBox(amount) {
  const q = payQr(amount);
  if (!q) return '<div class="qrbox"><div class="muted small">ยังไม่ได้ตั้งค่า QR รับเงิน<br>ไปที่ ตั้งค่า → QR รับเงิน</div></div>';
  return '<div class="qrbox"><div class="pp-head">' + esc(q.label) + '</div>' +
    (q.src ? '<img class="' + (q.raw ? 'raw' : '') + '" src="' + q.src + '" alt="QR">' : '<div class="muted small">โหลดตัวสร้าง QR ไม่สำเร็จ</div>') +
    '<div class="amt">฿' + money(amount) + '</div>' +
    (q.sub ? '<div class="small muted">' + esc(q.sub) + '</div>' : '') +
    (q.note ? '<div class="small" style="color:var(--warn)">' + esc(q.note) + '</div>' : '') + '</div>';
}
function maskId(id) { const s = String(id).replace(/\D/g, ''); return s.length > 4 ? s.slice(0, 3) + 'x'.repeat(Math.max(0, s.length - 7)) + s.slice(-4) : s; }

/* =========================================================
 *  STATE
 * ========================================================= */
const S = { channel: loadLocal('channel', 'store'), settings: {}, menu: [], cart: [], staffDisc: false, member: null, freeNext: '', cat: 'ทั้งหมด', orders: [], ordFilter: 'pending', user: null, tab: 'pos', report: null, reportOrders: [] };
let store, unsubOrders = null, knownPending = null;
const menuMap = () => Object.fromEntries(S.menu.map(m => [m.id, m]));
/** ส่วนลดพนักงาน (บาท/บิล) — ตั้งค่าได้ที่ ตั้งค่า → ส่วนลดพนักงาน, 0 = ปิดปุ่ม */
const STAFF_DISC_NOTE = 'ส่วนลดพนักงาน';
const staffDiscAmt = () => { const v = S.settings.staffDiscount; return Math.max(0, v === undefined || v === '' ? 5 : Number(v) || 0); };
const cartQty = () => S.cart.reduce((a, c) => a + c.qty, 0);
/* ---- สะสมแก้ว ---- */
const loy = () => loyaltyCfg(S.settings);
const loyText = c => 'ซื้อ ' + c.goal + ' แถม 1 แก้ว เลือกเมนูได้';
/** แถวแก้วสะสม: filled = สะสมแล้ว, plus = กำลังจะได้จากบิลนี้ */
function stampsHtml(cups, plus = 0) {
  const g = loy().goal, f = Math.max(0, Math.min(g, cups)), p = Math.max(0, Math.min(g, cups + plus)) - f;
  if (g > 15) return '<div class="lv-bar"><i style="width:' + f / g * 100 + '%"></i><i class="plus" style="width:' + p / g * 100 + '%"></i></div>';
  return '<div class="lv-stamps" style="--g:' + g + '">' + Array.from({ length: g }, (_, i) => '<i class="' + (i < f ? 'on' : i < f + p ? 'plus' : '') + '">' + ic('cup') + '</i>').join('') + '</div>';
}
const freeAvail = (m, earn) => Math.max(0, Math.floor(((m ? m.cups : 0) + earn) / loy().goal));
/** แถบสมาชิกในตะกร้า / หน้าชำระเงิน — m = null คือสมาชิกใหม่ · tel = แก้วที่แลกในบิลนี้ · inPay = เลือกได้เฉพาะแก้วที่อยู่ในบิล */
function memberStrip(st, earn, tel, inPay) {
  const c = loy(), m = st.data, cups = m ? m.cups : 0;
  if (st.loading) return '<div class="lv-strip"><span class="muted small">กำลังดูแก้วสะสม…</span></div>';
  if (st.error) return '<div class="lv-strip"><span class="small" style="color:var(--bad)">ดูแก้วสะสมไม่ได้: ' + esc(st.error) + '</span></div>';
  const avail = freeAvail(m, earn) - tel, left = cups + earn - tel * c.goal, can = inPay ? left - 1 >= c.goal : avail > 0;
  return '<div class="lv-strip' + (avail > 0 || tel ? ' full' : '') + '"><div class="lv-top"><b class="grow">' + esc((m && m.name) || fmtPhone(st.phone)) + (m ? '' : ' <span class="lv-new">สมาชิกใหม่</span>') + '</b><span class="lv-n"><b>' + cups + '</b>/' + c.goal + ' แก้ว</span></div>' +
    stampsHtml(cups, earn) +
    '<div class="small muted">' + (earn || tel ? 'บิลนี้ +' + earn + ' แก้ว · หลังชำระเหลือสะสม ' + left + ' แก้ว' : avail > 0 ? 'ครบ ' + c.goal + ' แก้วแล้ว' : 'อีก ' + (c.goal - cups) + ' แก้ว ได้ฟรี 1 แก้ว') + (m ? ' · สะสมทั้งหมด ' + m.total + ' แก้ว' : '') + '</div>' +
    (tel ? '<div class="lv-used">' + ic('gift') + 'แลกแก้วแถมในบิลนี้ ' + tel + ' แก้ว</div>' : '') +
    (can ? '<div class="lv-redeem"><button data-rd>' + ic('gift') + '<span class="grow">แลกแก้วแถม (เลือกเมนูได้)</span><b>ฟรี</b></button></div>' : inPay && avail > 0 && !tel ? '<div class="small" style="color:#7a4e00;font-weight:600;margin-top:4px">หลังชำระบิลนี้ ลูกค้าได้สิทธิ์แก้วแถม 1 แก้ว</div>' : '') + '</div>';
}
/** โหลดแก้วสะสมของเบอร์ แล้วเรียก cb (ข้ามผลที่มาช้ากว่าเบอร์ล่าสุด) */
async function loadMember(st, cb) {
  st.loading = true; cb();
  try { st.data = await store.getMember(st.phone); } catch (e) { st.error = friendlyErr(e); }
  st.loading = false; cb();
}
/* ---- แก้วแถมจากบัตรสะสมกระดาษ ---- */
const cardOn = () => S.settings.cardFreeOn !== 'off';
/** หน้าต่างเลือกว่าแก้วไหนในบิลที่แถม · onNew = ให้ไปกดเมนูใหม่แทน */
function pickFree(lines, onPick, onNew) {
  const mm = menuMap(), rows = lines.map((l, i) => ({ l, i })).filter(x => canBeFree(x.l, mm));
  if (!rows.length) return onNew ? onNew() : toast('ไม่มีแก้วที่แถมได้ในบิลนี้', true);
  const bg = modal(head('แก้วไหนที่แถม?', 'แตะแก้วที่ลูกค้าเลือก จะคิดราคา 0 บาท 1 แก้ว') +
    '<div class="pf-list">' + rows.map(({ l, i }) => '<button data-i="' + i + '"><span class="grow"><b>' + esc(l.name) + (l.option ? ' (' + esc(l.option) + ')' : '') + '</b><small>' + esc(lineDetail(l).join(' · ')) + '</small></span><span class="pf-p">฿' + money(l.unitPrice) + '</span>' + ic('gift') + '</button>').join('') + '</div>' +
    (onNew ? '<button class="pf-new" id="pf-new">' + ic('plus') + 'เลือกเมนูอื่นที่ยังไม่อยู่ในบิล</button>' : ''), { width: 440 });
  bg.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeModal(bg); onPick(Number(b.dataset.i)); });
  if (onNew) bg.querySelector('#pf-new').onclick = () => { closeModal(bg); onNew(); };
}
const cartKey = it => [it.itemId, it.option, (it.addons || []).map(a => a.name).sort().join('+'), (it.choices || []).map(c => c.gid + ':' + c.name).sort().join('+'), it.sweet, it.note, it.free ? (it.card ? 'card' : 'tel') : ''].join('|');
/** รวมบรรทัดที่เหมือนกันหลังทำแถม/ยกเลิกแถม */
function setCart(lines) {
  S.cart = [];
  lines.forEach(({ lineTotal, ...l }) => { const key = cartKey(l), ex = S.cart.find(c => c.key === key); ex ? ex.qty += l.qty : S.cart.push({ ...l, key }); });
}
const memCups = () => S.member && S.member.data ? S.member.data.cups : 0;
/** กด "แก้วแถม": มีแก้วในตะกร้า → เลือกจากตะกร้า · ยังไม่มี → แตะเมนูถัดไปเป็นแก้วแถม */
function requestFree(kind) {
  if (S.freeNext) { S.freeNext = ''; return renderCart(); }
  const next = () => { S.freeNext = kind; toggleCartSheet(false); renderCart(); };
  // แลกจากแก้วสะสม: ถ้าทำแก้วในตะกร้าให้ฟรีแล้วแต้มไม่ถึง ต้องเลือกแก้วใหม่ (แก้วแถมไม่นับแต้ม)
  if (kind === 'tel' && memCups() + cartEarn() - 1 < loy().goal * (telQty(S.cart) + 1)) return next();
  pickFree(S.cart, i => { setCart(markFree(S.cart, i, kind === 'card')); freeToast(kind); refreshCartViews(); }, next);
}
const freeToast = kind => toast('แถมฟรี 1 แก้วแล้ว' + (kind === 'card' ? ' · อย่าลืมเก็บ/ประทับบัตร' : ''));
function unfreeCart(i) { setCart(unfree(S.cart, (l, k) => k === i)); refreshCartViews(); }
function removeCart(i) { S.cart.splice(i, 1); refreshCartViews(); }
/** จากหน้าต่างเช็กแก้วสะสม */
function cardFreeFromMembers() { closeModal(); showTab('pos'); if (isDelivery(curCh())) setChannel('store'); toggleCartSheet(true); S.freeNext = ''; requestFree('card'); }
const cartEarn = () => earnedCups(S.cart, menuMap());
let memTimer = null;
function onPosPhone(now) {
  clearTimeout(memTimer);
  const phone = loy().on ? memberPhone($('#pos-customer').value) : '';
  if (S.member && S.member.phone === phone) return;
  S.member = null; setCart(unfree(S.cart, l => !l.card)); if (S.freeNext === 'tel') S.freeNext = ''; renderCart();
  if (!phone) return;
  const go = () => { const st = S.member = { phone }; loadMember(st, () => { if (S.member === st) renderCart(); }); };
  now ? go() : memTimer = setTimeout(go, 300);
}
function renderPosMember() {
  const box = $('#pos-member'), on = S.member && loy().on && !isDelivery(curCh());
  let off = false;
  if (!on || !S.member.loading) while (telQty(S.cart) && (!on || memCups() + cartEarn() < loy().goal * telQty(S.cart))) { setCart(unfree(S.cart, l => !l.card)); off = true; }
  if (off && on) toast('แก้วสะสมไม่พอแล้ว เปลี่ยนแก้วแถมเป็นราคาปกติ', true);
  if (S.freeNext === 'tel' && (!on || freeAvail(S.member.data, cartEarn()) <= telQty(S.cart))) S.freeNext = '';
  box.classList.toggle('hidden', !on);
  box.innerHTML = on ? memberStrip(S.member, cartEarn(), telQty(S.cart)) : '';
  const rb = box.querySelector('[data-rd]'); if (rb) rb.onclick = () => requestFree('tel');
  $('#member-btn').classList.toggle('hidden', !loy().on);
}

/** หน้าต่างสมาชิก: เช็กแก้วสะสมให้ลูกค้าด้วยเบอร์โทร · เจ้าของเห็นรายชื่อทั้งหมดและปรับแก้วได้ */
function openMembers(phone = '') {
  const c = loy();
  const bg = modal(head('สมาชิกสะสมแก้ว', loyText(c) + ' · ครบแล้วเริ่มนับใหม่') +
    '<input id="mb-q" type="tel" inputmode="tel" maxlength="15" placeholder="กรอกเบอร์โทรลูกค้า" value="' + esc(phone) + '" class="mb-q">' +
    '<div id="mb-card"></div>' + (cardOn() ? '<button class="mb-paper" onclick="cardFreeFromMembers()">' + ic('gift') + 'ลูกค้ามีบัตรกระดาษครบแล้ว: แถมฟรี 1 แก้ว</button>' : '') + (isOwner() ? '<div id="mb-list"></div>' : ''), { width: 480 });
  const q = bg.querySelector('#mb-q'), card = bg.querySelector('#mb-card'), listEl = bg.querySelector('#mb-list');
  let all = null, cur = '', t = null;
  const drawList = () => {
    if (!listEl) return;
    if (!all) { listEl.innerHTML = '<div class="muted small" style="padding:12px 0">กำลังโหลดรายชื่อ…</div>'; return; }
    const d = q.value.replace(/\D/g, ''), rows = all.filter(m => !d || m.phone.includes(d));
    listEl.innerHTML = cur ? '' : '<div class="im-lbl" style="margin-top:14px">สมาชิกทั้งหมด ' + all.length + ' คน</div>' + (rows.length ? '<div class="mb-rows">' + rows.map(m => '<button data-p="' + esc(m.phone) + '"><span class="grow"><b>' + esc(m.name || fmtPhone(m.phone)) + '</b><small>' + (m.name ? esc(fmtPhone(m.phone)) + ' · ' : '') + 'ทั้งหมด ' + m.total + ' แก้ว · แถมแล้ว ' + m.redeemed + '</small></span><span class="lv-n' + (m.cups >= c.goal ? ' ok' : '') + '"><b>' + m.cups + '</b>/' + c.goal + '</span></button>').join('') + '</div>' : '<div class="muted small">ไม่พบเบอร์นี้</div>');
    listEl.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { q.value = b.dataset.p; look(true); });
  };
  const loadAll = async () => { if (!listEl) return; try { all = await store.listMembers(); } catch (e) { all = []; toast(friendlyErr(e), true); } drawList(); };
  const drawCard = m => {
    const p = cur, cups = m ? m.cups : 0, avail = freeAvail(m, 0), edit = m || isOwner();
    card.innerHTML = '<div class="mb-card' + (avail ? ' full' : '') + '"><div class="mb-num"><b>' + cups + '</b><span>/' + c.goal + ' แก้ว</span></div><div class="mb-who">' + esc((m && m.name ? m.name + ' · ' : '') + fmtPhone(p)) + '</div>' + stampsHtml(cups) +
      '<div class="mb-msg">' + (avail ? ic('gift') + 'รับฟรี ' + avail + ' แก้ว เลือกเมนูได้เลย' : m ? 'อีก ' + (c.goal - cups) + ' แก้ว ได้ฟรี 1 แก้ว เลือกเมนูได้' : 'ยังไม่เคยสะสม เริ่มนับเมื่อชำระบิลแรก') + '</div>' +
      '<div class="mb-stats"><div><b>' + (m ? m.total : 0) + '</b>สะสมทั้งหมด (แก้ว)</div><div><b>' + (m ? m.redeemed : 0) + '</b>รับแก้วแถมแล้ว</div></div></div>' +
      '<div class="row" style="margin-top:10px"><button class="grow' + (avail ? '' : ' btn-primary') + '" data-use="0">ใช้เบอร์นี้กับบิล</button>' + (avail ? '<button class="btn-ok grow" data-use="1">' + ic('gift') + 'แลกแก้วแถม</button>' : '') + '</div>' +
      (edit ? '<div class="mb-edit"><div class="grow"><label>ชื่อลูกค้า</label><input id="mb-name" maxlength="40" value="' + esc(m ? m.name : '') + '" placeholder="ไม่บังคับ"></div>' + (isOwner() ? '<div style="width:110px"><label>แก้วสะสม</label><input id="mb-cups" type="number" min="0" step="1" value="' + cups + '"></div>' : '') + '<button id="mb-save">บันทึก</button>' + (isOwner() && m ? '<button class="btn-ghost btn-icon" id="mb-del" title="ลบสมาชิก">' + ic('trash') + '</button>' : '') + '</div>' : '');
    card.querySelectorAll('[data-use]').forEach(b => b.onclick = async () => {
      closeModal(bg); showTab('pos'); if (isDelivery(curCh())) setChannel('store');
      $('#pos-customer').value = p; S.member = { phone: p, data: m }; S.freeNext = ''; renderCart(); toggleCartSheet(true); if (b.dataset.use === '1') requestFree('tel');
    });
    if (!edit) return;
    card.querySelector('#mb-save').onclick = async () => {
      const cu = card.querySelector('#mb-cups');
      await run(() => store.saveMember(p, { name: card.querySelector('#mb-name').value, ...(cu && Number(cu.value) !== cups ? { cups: cu.value } : {}) }));
      toast('บันทึกสมาชิกแล้ว'); if (S.member && S.member.phone === p) { S.member = null; onPosPhone(true); } look(true); loadAll();
    };
    if (card.querySelector('#mb-del')) card.querySelector('#mb-del').onclick = async () => {
      if (!confirm('ลบสมาชิก ' + fmtPhone(p) + ' และแก้วสะสมทั้งหมด?')) return;
      await run(() => store.deleteMember(p)); toast('ลบสมาชิกแล้ว'); q.value = ''; look(true); loadAll();
    };
  };
  const look = now => {
    clearTimeout(t);
    cur = memberPhone(q.value); card.innerHTML = cur ? '<div class="muted small" style="padding:14px 0">กำลังค้นหา…</div>' : ''; drawList();
    if (!cur) return;
    const p = cur;
    t = setTimeout(async () => { try { const m = await store.getMember(p); if (cur === p) drawCard(m); } catch (e) { if (cur === p) card.innerHTML = '<div class="note-warn">' + esc(friendlyErr(e)) + '</div>'; } }, now ? 0 : 300);
  };
  q.oninput = () => look(false);
  look(true); loadAll(); if (!phone) setTimeout(() => q.focus(), 50);
}
/** การ์ดแก้วสะสมที่ลูกค้าเห็นหลังชำระเงิน */
function custLoyalty(o) {
  const l = o.loyalty; if (!l || !loy().on || o.status === 'cancelled') return '';
  const cups = Math.max(0, l.after), c = loy();
  return '<div class="lv-strip cust' + (cups >= c.goal ? ' full' : '') + '"><div class="lv-top"><b class="grow">แก้วสะสมของคุณ</b><span class="lv-n"><b>' + cups + '</b>/' + c.goal + ' แก้ว</span></div>' + stampsHtml(cups) +
    '<div class="small muted">' + (l.free ? 'รับแก้วแถม ' + l.free + ' แก้วแล้ว · ' : '') + (cups >= c.goal ? 'ครบแล้ว! แจ้งเบอร์โทรที่ร้าน รับฟรี 1 แก้ว เลือกเมนูได้' : 'อีก ' + (c.goal - cups) + ' แก้ว ได้ฟรี 1 แก้ว เลือกเมนูได้') + '</div></div>';
}
window.addEventListener('loyalty-denied', () => setTimeout(() => toast('ขายสำเร็จ แต่ยังไม่ได้สะสมแก้ว: ต้อง Publish firestore.rules ใหม่ก่อน', true), 600));

const isPickupO = o => o && o.orderType === 'pickup';
const pickupOpen = () => S.settings.pickupOn !== 'off';
const prepMin = () => Math.max(0, Number(S.settings.pickupPrep) || 10);
const pickupTimeTh = o => o.pickupTime ? 'รับเวลา ' + o.pickupTime + ' น.' : 'รับเร็วที่สุด';
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');

/* =========================================================
 *  MENU GRID / ITEM MODAL / CART
 * ========================================================= */
const LARGE = 'เย็นแก้วใหญ่';
const TEMP_CLASS = { ร้อน: 'hot', เย็น: 'iced', ปั่น: 'blended', [LARGE]: 'iced lgcup' };
const optClass = name => 't-pill ' + (TEMP_CLASS[name] || 'other');
const toppingsOf = m => allowedToppings(m, S.settings.toppings);
const isDrinkMenu = m => asksSweet(m);
const allGroups = () => Array.isArray(S.settings.optionGroups) ? S.settings.optionGroups : [];
const priceOpts = (ch, extra = {}) => ({ toppings: S.settings.toppings, groups: allGroups(), channel: ch, ...extra });
/* ---- ระดับความหวาน: เรียงจากน้อยไปมาก + สีไล่ระดับ ---- */
/** แปลงชื่อระดับเป็นค่า 0 (ไม่หวาน) – 4 (หวานมาก) */
function sweetLevel(name) {
  const s = String(name || '').toLowerCase();
  if (/ไม่หวาน|ไม่ใส่น้ำตาล|no sugar|^0\s*%/.test(s)) return 0;
  const pct = s.match(/(\d+)\s*%/);
  if (pct) return Math.min(4, Number(pct[1]) / 100 * 3);
  if (/น้อยมาก|นิดเดียว/.test(s)) return 0.6;
  if (/น้อย|less|low/.test(s)) return 1;
  if (/กลาง|ครึ่ง|half/.test(s)) return 1.5;
  if (/ปกติ|normal|regular/.test(s)) return 3;
  if (/มากพิเศษ|หวานจัด|extra/.test(s)) return 4.5;
  if (/มาก|เพิ่ม|more/.test(s)) return 4;
  return 2.5;
}
const sweetList = () => String(S.settings.sweetLevels || '').split(',').map(s => s.trim()).filter(Boolean)
  .map((s, i) => ({ s, i, l: sweetLevel(s) })).sort((a, b) => a.l - b.l || a.i - b.i).map(x => x.s);
/** ค่าเริ่มต้น = "หวานปกติ" (หรือระดับกลาง) */
const defaultSweet = list => list.find(x => /ปกติ|normal/i.test(x)) || list[Math.floor((list.length - 1) / 2)] || '';
const sweetCls = name => 'swl swl-' + Math.min(4, Math.max(0, Math.round(sweetLevel(name))));
const sweetDots = name => { const n = Math.min(4, Math.max(0, Math.round(sweetLevel(name)))); return '<span class="sw-dots">' + [1, 2, 3, 4].map(i => '<i class="' + (i <= n ? 'on' : '') + '"></i>').join('') + '</span>'; };
/* ---- ช่องทางขาย ---- */
const STORE_CH = { key: 'store', name: 'หน้าร้าน', color: '#0b2c5f' };
const allChannels = () => (Array.isArray(S.settings.channels) ? S.settings.channels : []).filter(c => c && c.key);
const channels = () => [STORE_CH, ...allChannels().filter(c => c.enabled !== false)];
const chOf = key => (!key || key === 'store') ? STORE_CH : (allChannels().find(c => c.key === key) || { key, name: key, color: '#666', markup: 0, round: 1, gp: 0 });
const curCh = () => MODE === 'customer' ? STORE_CH : chOf(S.channel);
const totalsFor = (sub, disc, ch) => calcTotals(sub, disc, isDelivery(ch) ? { ...S.settings, servicePercent: 0 } : S.settings);
const chBadge = (ch, extra = '') => '<span class="ch-badge" style="--ch:' + esc(ch.color || '#0b2c5f') + '">' + ic(isDelivery(ch) ? 'bike' : 'store') + esc(ch.name) + extra + '</span>';
const sweetChip = name => name ? '<span class="' + sweetCls(name) + ' sw-chip">' + esc(name) + '</span>' : '';
/** สีประจำหมวด (ตามลำดับหมวดในเมนู) */
const catIdx = c => Math.max(0, categories().slice(1).indexOf(c)) % 6;
function categories() { const c = []; S.menu.forEach(m => { if (!c.includes(m.category)) c.push(m.category); }); return ['ทั้งหมด', ...c]; }
function renderCats(el, onPick, onlyAvail) {
  if (!categories().includes(S.cat)) S.cat = 'ทั้งหมด';
  const n = c => S.menu.filter(m => (!onlyAvail || m.available !== false) && (c === 'ทั้งหมด' || m.category === c)).length;
  el.innerHTML = categories().map(c => '<span class="chip cat-chip ' + (c === 'ทั้งหมด' ? 'cat-all' : 'cat-' + catIdx(c)) + (c === S.cat ? ' active' : '') + '" data-c="' + esc(c) + '"><i class="dot"></i>' + esc(c) + ' <span class="cnt">' + n(c) + '</span></span>').join('');
  el.querySelectorAll('.chip').forEach(ch => ch.onclick = () => { S.cat = ch.dataset.c; onPick(); });
}
const artHtml = m => '<div class="art-wrap" style="background:' + artBg(m) + '">' + drinkArt(m) + '</div>';
function thumbHtml(m, cls = 'thumb') {
  return m.image ? '<img class="' + cls + '" src="' + esc(m.image) + '" referrerpolicy="no-referrer">' : '<div class="' + cls + ' art-thumb" style="background:' + artBg(m) + '">' + drinkArt(m) + '</div>';
}
function itemCard(m, showOff) {
  const inCart = S.cart.filter(c => c.itemId === m.id).reduce((a, c) => a + c.qty, 0);
  const img = m.image ? '<span class="bgblur"></span><img src="' + esc(m.image) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="fitImg(this)" onerror="this.remove()">' : drinkArt(m);
  const ops = optionPrices(m, curCh());
  const pills = ops.length
    ? ops.map(o => '<button class="' + optClass(o.name) + '" data-opt="' + esc(o.name) + '"><span>' + esc(o.name === LARGE && ops.length > 1 ? 'แก้วใหญ่' : o.name) + '</span><b>' + fmtPrice(o.price) + '</b></button>').join('')
    : '<button class="t-pill other" data-opt=""><span>ราคา</span><b>' + fmtPrice(channelPrice(m, '', curCh())) + '</b></button>';
  return '<div class="card' + (m.available === false && showOff ? ' off' : '') + '" data-id="' + esc(m.id) + '">' +
    '<div class="img' + (m.image ? ' photo' : '') + '" style="background:' + (m.image ? 'var(--cream)' : artBg(m)) + '">' + img + (inCart ? '<span class="incart">' + inCart + '</span>' : '') + '</div>' +
    '<div class="info"><div class="name">' + esc(m.name) + '</div><div class="pills">' + pills + '</div></div></div>';
}
/** แสดงรูปเต็มไม่ครอป: ถ้ารูปไม่ใช่สี่เหลี่ยมจัตุรัส ใช้รูปเดียวกันแบบเบลอเป็นพื้นหลัง */
function fitImg(img) {
  const bg = img.previousElementSibling, r = img.naturalWidth / (img.naturalHeight || 1);
  const box = img.parentElement; if (!box) return;
  const square = Math.abs(r - 1) < 0.06;
  box.classList.toggle('fit', !square);
  if (bg && !square && !bg.style.backgroundImage) bg.style.backgroundImage = 'url("' + img.currentSrc.replace(/"/g, '%22') + '")';
}
window.fitImg = fitImg;
const fmtPrice = n => Number(n) % 1 ? money(n) : String(Number(n));
function filteredMenu(q, onlyAvail) {
  q = (q || '').trim().toLowerCase();
  return S.menu.filter(m => (!onlyAvail || m.available !== false) && (S.cat === 'ทั้งหมด' || m.category === S.cat) && (!q || m.name.toLowerCase().includes(q)));
}
/** แสดงเมนูแบ่งตามหมวด (เมื่อเลือก "ทั้งหมด") เหมือนป้ายเมนูหน้าร้าน */
function menuGridHtml(list, showOff) {
  if (!list.length) return '<div class="empty">ไม่พบเมนู</div>';
  if (S.cat !== 'ทั้งหมด') return '<div class="grid">' + list.map(m => itemCard(m, showOff)).join('') + '</div>';
  const cats = [...new Set(list.map(m => m.category))];
  return cats.map(c => '<div class="cat-sec cat-' + catIdx(c) + '"><div class="cat-h"><span class="cat-bar"></span><h3>' + esc(c) + '</h3><span class="muted small">' + list.filter(m => m.category === c).length + ' เมนู</span></div>' +
    '<div class="grid">' + list.filter(m => m.category === c).map(m => itemCard(m, showOff)).join('') + '</div></div>').join('');
}
/** ผูกการแตะการ์ด: แตะปุ่มราคา = เพิ่มด่วน (พนักงาน) / เปิดตัวเลือก (ลูกค้า) · แตะการ์ด = เปิดตัวเลือก */
function bindCards(root, onChange, quick) {
  root.querySelectorAll('.card').forEach(card => {
    const id = card.dataset.id;
    card.onclick = e => {
      const pill = e.target.closest('.t-pill');
      const m = S.menu.find(x => x.id === id);
      if (!m || m.available === false) return;
      if (pill && quick) {
        const opt = pill.dataset.opt;
        const price = channelPrice(m, opt, curCh());
        const dc = defaultChoices(m, allGroups());
        let up = price, chs = [];
        try { const l = priceLines([{ itemId: m.id, option: opt, choices: dc, qty: 1 }], menuMap(), priceOpts(curCh()))[0]; up = l.unitPrice; chs = l.choices; } catch (e) { return openItemModal(id, onChange, { option: opt }); }
        addToCart({ itemId: m.id, name: m.name, option: opt, addons: [], choices: chs, sweet: isDrinkMenu(m) ? defaultSweet(sweetList()) : '', note: '', qty: 1, unitPrice: r2(up) });
        card.classList.remove('bump'); void card.offsetWidth; card.classList.add('bump');
        return onChange();
      }
      openItemModal(id, onChange, pill ? { option: pill.dataset.opt } : {});
    };
  });
}
/**
 * หน้าต่างเลือกรายละเอียด
 * preset: {option, sweet, addons:[], note, qty, cartIndex} — cartIndex = แก้ไขรายการในตะกร้า
 */
function openItemModal(id, onDone, preset = {}) {
  const m = S.menu.find(x => x.id === id);
  if (!m || m.available === false) return;
  const ch = curCh();
  const ops = optionPrices(m, ch), tops = toppingsOf(m).map(t => ({ ...t, add: channelAddonPrice(t.add, ch, t.name) })), sweets = isDrinkMenu(m) ? sweetList() : [];
  const grps = groupsOf(m, allGroups()).map(g => ({ ...g, choices: g.choices.map(c => ({ ...c, price: channelAddonPrice(Number(c.add) || 0, ch, null) })) }));
  const editing = preset.cartIndex != null, giving = MODE !== 'customer' && !editing && S.freeNext && countsCup(m);
  const sel = {
    option: ops.some(o => o.name === preset.option) ? preset.option : (ops[0]?.name || ''),
    sweet: preset.sweet != null && preset.sweet !== '' ? preset.sweet : defaultSweet(sweets),
    addons: new Set((preset.addons || []).map(a => a.name || a)),
    choices: new Map(grps.map(g => [g.id, new Set()])),
    qty: preset.qty || 1
  };
  const pre = preset.choices && preset.choices.length ? preset.choices : defaultChoices(m, allGroups());
  pre.forEach(c => { if (sel.choices.has(c.gid) && grps.find(g => g.id === c.gid).choices.some(x => x.name === c.name)) sel.choices.get(c.gid).add(c.name); });
  const bg = modal(
    '<div class="im-head">' + (m.image ? '<img class="im-art" src="' + esc(m.image) + '" referrerpolicy="no-referrer">' : '<div class="im-art" style="background:' + artBg(m) + '">' + drinkArt(m) + '</div>') +
      '<div class="grow"><div class="muted small">' + esc(m.category) + (isDelivery(ch) ? ' · ' + chBadge(ch, ' ราคาเดลิเวอรี่') : '') + '</div><h3>' + esc(m.name) + '</h3><div class="im-from" id="im-unit"></div></div>' +
      '<button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
    (ops.length > 1 || (ops.length === 1 && ops[0].name) ? '<div class="im-sec"><div class="im-lbl">เลือกแบบ</div><div class="seg-opts" id="im-opt">' +
      ops.map(o => '<button class="' + optClass(o.name) + ' big" data-v="' + esc(o.name) + '"><span>' + esc(o.name) + '</span><b>฿' + fmtPrice(o.price) + '</b></button>').join('') + '</div></div>' : '') +
    (sweets.length ? '<div class="im-sec"><div class="im-lbl">ความหวาน <span class="muted">(น้อย → มาก)</span></div><div class="sweet-seg" id="im-sweet">' + sweets.map(s => '<button class="' + sweetCls(s) + '" data-v="' + esc(s) + '"><span>' + esc(s) + '</span>' + sweetDots(s) + '</button>').join('') + '</div></div>' : '') +
    grps.map(g => '<div class="im-sec"><div class="im-lbl">' + esc(g.name) + ' <span class="muted">(' + (g.multi ? 'เลือกได้หลายอย่าง' : 'เลือก 1 อย่าง') + ')</span>' + (g.required ? ' <span class="req">ต้องเลือก</span>' : '') + '</div>' +
      '<div class="tops grp-opts' + (g.multi ? '' : ' single') + '" data-gid="' + esc(g.id) + '">' + g.choices.map(c => '<button data-v="' + esc(c.name) + '"><span class="tick">' + ic('check') + '</span><span class="grow">' + esc(c.name) + '</span>' + (c.price ? '<b>+฿' + fmtPrice(c.price) + '</b>' : '<span class="muted small">ฟรี</span>') + '</button>').join('') + '</div></div>').join('') +
    (tops.length ? '<div class="im-sec"><div class="im-lbl">ท็อปปิ้ง <span class="muted">(เลือกได้หลายอย่าง)</span></div><div class="tops" id="im-tops">' +
      tops.map(t => '<button data-v="' + esc(t.name) + '"><span class="tick">' + ic('check') + '</span><span class="grow">' + esc(t.name) + '</span><b>+฿' + fmtPrice(t.add) + '</b></button>').join('') + '</div></div>' : '') +
    '<div class="im-sec"><input id="im-note" maxlength="100" placeholder="หมายเหตุ เช่น ไม่ใส่น้ำแข็ง, แยกน้ำแข็ง" value="' + esc(preset.note || '') + '"></div>' +
    '<div class="im-foot"><div class="qty big"><button data-q="-1">' + ic('minus') + '</button><strong id="im-qty">1</strong><button data-q="1">' + ic('plus') + '</button></div>' +
    '<button class="btn-primary btn-lg grow" id="im-add"><span>' + (editing ? 'บันทึก' : giving ? 'เพิ่มเป็นแก้วแถม' : 'เพิ่มลงตะกร้า') + '</span><span id="im-price"></span></button></div>', { width: 460 });
  bg.querySelector('.modal').classList.add('item-modal');
  const pickedChoices = () => grps.flatMap(g => g.choices.filter(c => sel.choices.get(g.id).has(c.name)).map(c => ({ gid: g.id, group: g.name, name: c.name, price: c.price })));
  const unit = () => r2(channelPrice(m, sel.option, ch) + tops.filter(t => sel.addons.has(t.name)).reduce((a, t) => a + t.add, 0) + pickedChoices().reduce((a, c) => a + c.price, 0));
  const refresh = () => {
    bg.querySelectorAll('#im-opt button').forEach(c => c.classList.toggle('active', c.dataset.v === sel.option));
    bg.querySelectorAll('#im-sweet button').forEach(c => c.classList.toggle('active', c.dataset.v === sel.sweet));
    bg.querySelectorAll('#im-tops button').forEach(c => c.classList.toggle('active', sel.addons.has(c.dataset.v)));
    bg.querySelectorAll('.grp-opts').forEach(box => box.querySelectorAll('button').forEach(c => c.classList.toggle('active', sel.choices.get(box.dataset.gid).has(c.dataset.v))));
    bg.querySelector('#im-qty').textContent = sel.qty;
    bg.querySelector('#im-unit').textContent = '฿' + money(unit()) + ' / แก้ว';
    bg.querySelector('#im-price').textContent = preset.free || giving && sel.qty === 1 ? 'ฟรี' : '฿' + money(unit() * (sel.qty - (giving ? 1 : 0)));
  };
  if (preset.free) bg.querySelector('.im-foot .qty').classList.add('hidden');
  bg.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { sel.qty = Math.max(1, Math.min(99, sel.qty + Number(b.dataset.q))); refresh(); });
  bg.querySelectorAll('#im-opt button').forEach(c => c.onclick = () => { sel.option = c.dataset.v; refresh(); });
  bg.querySelectorAll('#im-sweet button').forEach(c => c.onclick = () => { sel.sweet = c.dataset.v; refresh(); });
  bg.querySelectorAll('#im-tops button').forEach(c => c.onclick = () => { sel.addons.has(c.dataset.v) ? sel.addons.delete(c.dataset.v) : sel.addons.add(c.dataset.v); refresh(); });
  bg.querySelectorAll('.grp-opts').forEach(box => {
    const g = grps.find(x => x.id === box.dataset.gid), set = sel.choices.get(g.id);
    box.querySelectorAll('button').forEach(c => c.onclick = () => {
      const v = c.dataset.v;
      if (g.multi) { set.has(v) ? set.delete(v) : set.add(v); }
      else if (set.has(v)) { if (!g.required) set.clear(); }   // แตะซ้ำ = ยกเลิก (ถ้าไม่บังคับ)
      else { set.clear(); set.add(v); }
      box.classList.remove('need'); refresh();
    });
  });
  bg.querySelector('#im-add').onclick = () => {
    const miss = grps.find(g => g.required && !sel.choices.get(g.id).size);
    if (miss) { const box = bg.querySelector('.grp-opts[data-gid="' + miss.id + '"]'); box.classList.add('need'); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('กรุณาเลือก ' + miss.name, true); }
    const it = { itemId: m.id, name: m.name, option: sel.option, sweet: sweets.length ? sel.sweet : '', note: bg.querySelector('#im-note').value.trim(), qty: sel.qty,
      addons: tops.filter(t => sel.addons.has(t.name)).map(t => ({ name: t.name, price: t.add })), choices: pickedChoices(), unitPrice: unit() };
    if (preset.free) Object.assign(it, { free: true, card: !!preset.card, listPrice: unit(), unitPrice: 0, qty: preset.qty });
    if (editing) S.cart.splice(preset.cartIndex, 1);
    addToCart(it, editing ? preset.cartIndex : null);
    closeModal(bg); onDone && onDone();
  };
  refresh();
}
function addToCart(it, at) {
  if (MODE !== 'customer' && S.freeNext && at == null && !it.free) {
    if (!countsCup(menuMap()[it.itemId])) toast('เมนูนี้ไม่ร่วมโปรแก้วแถม เพิ่มเป็นราคาปกติ', true);
    else {
      const kind = S.freeNext; S.freeNext = '';
      const [a, b] = markFree([it], 0, kind === 'card');
      if (b) addToCart(a);
      it = b || a; freeToast(kind);
    }
  }
  const key = cartKey(it);
  const ex = S.cart.find(c => c.key === key);
  if (ex) ex.qty = Math.min(99, ex.qty + it.qty);
  else if (at != null) S.cart.splice(at, 0, { ...it, key }); else S.cart.push({ ...it, key });
}
const cartSubtotal = () => r2(S.cart.reduce((a, c) => a + c.unitPrice * c.qty, 0));
const cartPayload = () => S.cart.map(c => ({ itemId: c.itemId, option: c.option, addons: (c.addons || []).map(a => a.name), choices: (c.choices || []).map(x => ({ gid: x.gid, name: x.name })), sweet: c.sweet, note: c.note, qty: c.qty, free: !!c.free, card: !!c.card }));
function changeQty(i, d) { S.cart[i].qty += d; if (S.cart[i].qty <= 0) S.cart.splice(i, 1); refreshCartViews(); }
function editCartItem(i) { const c = S.cart[i]; if (c) openItemModal(c.itemId, refreshCartViews, { ...c, cartIndex: i }); }
function refreshCartViews() { if (MODE === 'customer') renderCustCartModal(); else { renderCart(); renderPosGrid(); } }
function cartItemsHtml() {
  return S.cart.map((c, i) => '<div class="cart-item' + (c.free ? ' free' : '') + '">' +
    '<div class="meta" onclick="editCartItem(' + i + ')" title="แตะเพื่อแก้ไข"><div class="ci-name">' + (c.free ? ic('gift') : '') + esc(c.name) + (c.option ? ' <span class="' + optClass(c.option) + ' mini-pill">' + esc(c.option) + '</span>' : '') + '</div>' +
    ((c.choices || []).length ? '<div class="sub choice">' + c.choices.map(x => '<span class="ch-chip">' + esc(x.name) + '</span>').join('') + '</div>' : '') +
    ((c.addons || []).length ? '<div class="sub addon">+ ' + c.addons.map(a => esc(a.name)).join(' + ') + '</div>' : '') +
    (c.sweet || c.note ? '<div class="sub">' + sweetChip(c.sweet) + (c.note ? ' ' + esc(c.note) : '') + '</div>' : '') +
    (c.free ? '<div class="sub"><span class="lv-free">แถมฟรี · ' + (c.card ? 'บัตร' : 'แก้วสะสม') + '</span> <s>฿' + money(c.listPrice) + '</s></div></div>' : '<div class="sub">฿' + money(c.unitPrice) + ' / แก้ว</div></div>') +
    (c.free ? '<div class="right"><div class="fr-acts"><strong>×' + c.qty + '</strong><button onclick="unfreeCart(' + i + ')">ไม่แถม</button><button class="btn-icon" onclick="removeCart(' + i + ')" title="ลบ">' + ic('trash') + '</button></div><div class="ci-total">฿0.00</div></div></div>' :
    '<div class="right"><div class="qty"><button onclick="changeQty(' + i + ',-1)">' + ic(c.qty === 1 ? 'trash' : 'minus') + '</button><strong>' + c.qty + '</strong><button onclick="changeQty(' + i + ',1)">' + ic('plus') + '</button></div>' +
    '<div class="ci-total">฿' + money(c.unitPrice * c.qty) + '</div></div></div>')).join('');
}
const lineDetail = it => [(it.choices || []).map(c => c.name).join(', '), (it.addons || []).length ? '+ ' + it.addons.map(a => a.name).join(' + ') : '', it.sweet, it.note].filter(Boolean);
const lineDetailHtml = it => { const t = [(it.addons || []).length ? '+ ' + it.addons.map(a => a.name).join(' + ') : '', it.note].filter(Boolean).map(esc).join(' · ');
  const chs = (it.choices || []).map(c => '<span class="ch-chip">' + esc(c.name) + '</span>').join('');
  return it.sweet || t || chs ? '<div class="small muted line-d">' + chs + sweetChip(it.sweet) + (t ? ' ' + t : '') + '</div>' : ''; };

/** สร้างข้อมูลออเดอร์ (คำนวณราคาจากเมนูล่าสุด) */
function buildOrder({ source, table = '', customer = '', note = '', discount = 0, discountNote = '', pay = null, ref = '', extra = null }) {
  const ch = source === 'customer' ? STORE_CH : curCh();
  const lines = pay && pay.lines ? pay.lines : priceLines(cartPayload(), menuMap(), priceOpts(ch, { allowFree: source !== 'customer' }));
  if (pay) customer = withMember(customer, pay.phone);
  const lo = pay ? loyaltyOf(lines, pay, customer) : null;
  const t = totalsFor(lines.reduce((a, l) => a + l.lineTotal, 0), discount, ch);
  const o = {
    dayKey: dayKey(), source, table: String(table).slice(0, 30), customer: String(customer).slice(0, 40), customerKey: customerKey(customer),
    items: lines, itemsText: itemsText(lines), subtotal: t.subtotal, discount: t.discount, service: t.service, total: t.total,
    paymentMethod: '', received: '', change: '', status: 'pending', note: String(note).slice(0, 200)
  };
  // ช่องทางขาย (เฉพาะออเดอร์จากพนักงาน — ออเดอร์ลูกค้าผ่าน QR = หน้าร้านเสมอ)
  if (extra) Object.assign(o, extra);
  if (source !== 'customer' && discountNote && t.discount) o.discountNote = String(discountNote).slice(0, 40);
  if (source !== 'customer') Object.assign(o, { channel: ch.key, channelName: ch.name, channelRef: String(ref).slice(0, 40), ...gpOf(t.total, ch) });
  if (pay) applyPay(o, pay);
  if (lo) o.loyalty = lo;
  return o;
}
/** ใส่เบอร์ที่กรอกในหน้าชำระเงินลงในบิล (ถ้าบิลยังไม่มีเบอร์) */
const withMember = (customer, phone) => phone && memberPhone(customer) !== phone ? (String(customer || '').trim() + ' ' + phone).trim() : customer;
/** ข้อมูลแต้มของบิล (คิดจากรายการที่ซื้อ ไม่รวมแก้วแถม) */
function loyaltyOf(lines, pay, name) {
  const c = loy(), earned = earnedCups(lines, menuMap()), free = telQty(lines);
  if (free && (!c.on || !pay.phone)) throw new Error('แก้วแถมจากแก้วสะสมต้องมีเบอร์สมาชิก');
  if (!c.on || !pay.phone || (!earned && !free)) return null;
  return { phone: pay.phone, earned, free, used: free * c.goal, goal: c.goal, name: String(name || '').replace(/[\d+()-]/g, '').trim() };
}
function applyPay(o, pay) {
  const m = ['cash', 'promptpay', 'card', 'platform'].includes(pay.paymentMethod) ? pay.paymentMethod : 'cash';
  const rec = m === 'cash' ? Number(pay.received) || 0 : o.total;
  if (m === 'cash' && rec < o.total) throw new Error('รับเงินไม่พอ');
  Object.assign(o, { paymentMethod: m, received: r2(rec), change: r2(rec - o.total), status: 'paid' });
  if (pay.discountNote != null) o.discountNote = o.discount ? String(pay.discountNote).slice(0, 40) : '';
  return o;
}

/* =========================================================
 *  STAFF: AUTH (passcode 6 หลัก / อีเมล) + บทบาท เจ้าของ / ลูกน้อง
 * ========================================================= */
const isOwner = () => S.user && S.user.role === 'owner';
let pinBuf = '', pinBusy = false, emailMode = false;
function showLogin(noAccessUid) {
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  const usePin = !noAccessUid && !emailMode && store.hasPasscode();
  $('#pin-box').classList.toggle('hidden', !usePin);
  $('#login-form').classList.toggle('hidden', !!noAccessUid || usePin);
  $('#no-access').classList.toggle('hidden', !noAccessUid);
  if (noAccessUid) $('#no-access-uid').textContent = noAccessUid;
  $('#login-hint').textContent = store.mode === 'demo' ? 'โหมดทดลอง: เจ้าของ 123456 · ลูกน้อง 253425' : '';
  pinBuf = ''; drawPin('ใส่ passcode 6 หลัก');
}
function showEmailLogin(on) { emailMode = on; showLogin(); }
function drawPin(msg, err) {
  $('#pin-dots').innerHTML = Array.from({ length: 6 }, (_, i) => '<span class="' + (i < pinBuf.length ? 'on' : '') + '"></span>').join('');
  $('#pin-dots').classList.toggle('shake', !!err);
  if (msg) { $('#pin-msg').textContent = msg; $('#pin-msg').style.color = err ? 'var(--bad)' : ''; }
}
$('#pinpad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map(k => '<button type="button" data-k="' + k + '">' + (k === '⌫' ? ic('del') : k === 'C' ? '<span class="small">ล้าง</span>' : k) + '</button>').join('');
$('#pinpad').querySelectorAll('button').forEach(b => b.onclick = () => pinKey(b.dataset.k));
document.addEventListener('keydown', e => {
  if ($('#login').classList.contains('hidden') || $('#pin-box').classList.contains('hidden')) return;
  if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('⌫'); else if (e.key === 'Escape') pinKey('C');
});
async function pinKey(k) {
  if (pinBusy) return;
  if (k === 'C') pinBuf = ''; else if (k === '⌫') pinBuf = pinBuf.slice(0, -1); else if (pinBuf.length < 6) pinBuf += k;
  drawPin(pinBuf.length ? ' ' : 'ใส่ passcode 6 หลัก');
  if (pinBuf.length < 6) return;
  pinBusy = true; drawPin('กำลังตรวจสอบ...');
  try { await store.signInPasscode(pinBuf); pinBuf = ''; }
  catch (e) { pinBuf = ''; drawPin(e.message || 'passcode ไม่ถูกต้อง', true); setTimeout(() => $('#pin-dots').classList.remove('shake'), 500); }
  finally { pinBusy = false; }
}
$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#login-btn'); btn.disabled = true;
  try { await run(() => store.signIn($('#login-email').value.trim(), $('#login-pass').value)); $('#login-pass').value = ''; emailMode = false; }
  catch (err) {} finally { btn.disabled = false; }
});
/** อธิบายสาเหตุที่ยังเข้าไม่ได้ ให้แก้ตรงจุด */
function showNoAccessReason(u) {
  const why = u.reason === 'denied'
    ? 'Firestore ไม่ยอมให้อ่านสิทธิ์ → ยังไม่ได้ <b>Publish Rules</b> ใหม่ (Firestore → Rules → วาง firestore.rules → Publish)'
    : u.reason === 'missing'
      ? 'ไม่พบเอกสาร <b>staff/' + esc(u.uid) + '</b> ในโปรเจกต์ <b>' + esc(u.projectId || '') + '</b> → ตรวจว่า Document ID ตรงกับด้านบนทุกตัวอักษร และอยู่ในฐานข้อมูล (default)'
      : u.reason ? 'เกิดข้อผิดพลาด: ' + esc(u.reason) : '';
  $('#no-access-why').innerHTML = (u.email ? 'บัญชี: <b>' + esc(u.email) + '</b><br>' : '') + why;
}
async function logout() { closeAllModals(); if (unsubOrders) { unsubOrders(); unsubOrders = null; } await store.signOut(); }
let lastAuthKey = null;
function onAuthChange(u) {
  const key = u ? u.uid + ':' + u.isStaff + ':' + u.role : '';
  if (key === lastAuthKey) return;          // demo store แจ้งซ้ำทุกครั้งที่ข้อมูลเปลี่ยน
  lastAuthKey = key;
  S.user = u;
  if (unsubOrders) { unsubOrders(); unsubOrders = null; }
  document.body.classList.toggle('role-owner', !!u && u.role === 'owner');
  document.body.classList.toggle('role-staff', !!u && u.role !== 'owner');
  if (!u) return showLogin();
  if (!u.isStaff) { showLogin(u.uid); showNoAccessReason(u); return; }
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#role-badge').textContent = isOwner() ? 'เจ้าของ' : 'ลูกน้อง';
  $('#role-badge').className = 'role-badge ' + (isOwner() ? 'owner' : 'staff');
  $('#acct-info').textContent = 'บัญชี: ' + (isOwner() ? 'เจ้าของร้าน' : 'ลูกน้อง') + ' · ' + (u.email || u.uid) + (store.mode === 'demo' ? ' (โหมดทดลอง)' : '');
  if (!isOwner()) $('#ord-date').value = dayKey();
  S.report = null; S.reportOrders = [];
  subscribeOrders(); renderBell(); updateFsUI(); applyWake();
  showTab(isOwner() || S.tab !== 'report' ? S.tab : 'pos');
  armAutoLock();
}

/* ---- ล็อกหน้าจออัตโนมัติ (เฉพาะเจ้าของ) เพื่อไม่ให้ลูกน้องใช้สิทธิ์เจ้าของต่อ ---- */
let lastActive = Date.now(), lockTimer = null;
['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
function armAutoLock() {
  clearInterval(lockTimer); lastActive = Date.now();
  if (!isOwner()) return;
  lockTimer = setInterval(() => {
    const min = Number(loadLocal('autoLock', 15));
    if (min && isOwner() && Date.now() - lastActive > min * 60000) { clearInterval(lockTimer); toast('ล็อกหน้าจออัตโนมัติ'); logout(); }
  }, 20000);
}
async function changePasscode() {
  const role = $('#pc-role').value, old = $('#pc-old').value.trim(), n1 = $('#pc-new').value.trim(), n2 = $('#pc-new2').value.trim();
  if (!/^\d{6}$/.test(n1)) return toast('passcode ใหม่ต้องเป็นตัวเลข 6 หลัก', true);
  if (n1 !== n2) return toast('passcode ใหม่ทั้งสองช่องไม่ตรงกัน', true);
  if (n1 === old) return toast('passcode ใหม่ต้องไม่ซ้ำของเดิม', true);
  await run(() => store.changePasscode(role, old, n1));
  ['#pc-old', '#pc-new', '#pc-new2'].forEach(s => $(s).value = '');
  toast('เปลี่ยน passcode ' + (role === 'owner' ? 'เจ้าของ' : 'ลูกน้อง') + ' แล้ว');
}

/* =========================================================
 *  STAFF: TABS
 * ========================================================= */
$$('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
function showTab(t) {
  if (t === 'report' && !isOwner()) t = 'pos';
  toggleCartSheet(false);
  document.body.dataset.tab = t;
  S.tab = t;
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  $$('main .page').forEach(p => p.classList.toggle('hidden', p.id !== 'page-' + t));
  ({ pos: renderPos, orders: renderOrders, menu: renderMenuTable, report: () => S.report ? renderReport() : loadReport(), settings: renderSettings })[t]();
}

/* =========================================================
 *  STAFF: POS
 * ========================================================= */
function renderPos() { renderCats($('#pos-cats'), renderPos); renderPosGrid(); renderCart(); }
function renderPosGrid() {
  const list = filteredMenu($('#pos-search').value);
  $('#pos-grid').innerHTML = menuGridHtml(list, true);
  bindCards($('#pos-grid'), () => { renderCart(); renderPosGrid(); }, true);
}
function renderCart() {
  renderChannelUI();
  renderPosMember();
  const cardOk = cardOn() && !isDelivery(curCh());
  if (!cardOk && S.freeNext === 'card') S.freeNext = '';
  const cardN = cardQty(S.cart), cb = $('#card-free-btn');
  cb.classList.toggle('hidden', !cardOk); cb.classList.toggle('on', S.freeNext === 'card');
  cb.querySelector('span').textContent = S.freeNext === 'card' ? 'แตะเมนูที่แถม…' : cardN ? 'แถมเพิ่ม (แถมแล้ว ' + cardN + ')' : 'แก้วแถม (บัตรครบ)';
  $('#free-banner').classList.toggle('hidden', !S.freeNext);
  $('#pos-cart').innerHTML = S.cart.length ? cartItemsHtml() : '<div class="empty">' + ic('cart') + '<br>แตะเมนูเพื่อเพิ่มรายการ</div>';
  const n = cartQty(), del = isDelivery(curCh()), amt = staffDiscAmt();
  if (del || !amt || !n) S.staffDisc = false;
  const t = totalsFor(cartSubtotal(), S.staffDisc ? amt : 0, curCh());
  $('#cart-count').textContent = n + ' รายการ'; $('#cart-count').classList.toggle('hidden', !n);
  $('#pos-n').textContent = n ? '(' + n + ' รายการ' + (S.cart.length > 1 && S.cart.length !== n ? ' · ' + S.cart.length + ' เมนู' : '') + ')' : '';
  $('#pos-sub').textContent = money(t.subtotal);
  $('#pos-disc-row').classList.toggle('hidden', !t.discount); $('#pos-disc').textContent = '-' + money(t.discount);
  const sb = $('#staff-disc-btn');
  sb.classList.toggle('hidden', del || !amt); sb.classList.toggle('on', S.staffDisc); sb.disabled = !n;
  $('#staff-disc-amt').textContent = (S.staffDisc ? '−' : '') + '฿' + money(amt).replace(/\.00$/, '');
  $('#pos-svc-row').classList.toggle('hidden', !t.service);
  $('#pos-svc-p').textContent = S.settings.servicePercent; $('#pos-svc').textContent = money(t.service);
  $('#pos-total').textContent = '฿' + money(t.total);
  $('#btn-checkout').disabled = !S.cart.length;
  $('#btn-checkout').textContent = isDelivery(curCh()) ? 'บันทึกออเดอร์ ' + curCh().name : 'ชำระเงิน';
  renderCartBar();
}
/* ---- มือถือ: แถบตะกร้าด้านล่าง + ตะกร้าแบบเลื่อนขึ้น ---- */
function renderCartBar() {
  const n = cartQty();
  document.body.classList.toggle('cart-has', n > 0);
  $('#cb-n').textContent = n;
  $('#cb-label').textContent = 'ดูตะกร้า' + (isDelivery(curCh()) ? ' · ' + curCh().name : '');
  $('#cb-total').textContent = '฿' + money(totalsFor(cartSubtotal(), S.staffDisc ? staffDiscAmt() : 0, curCh()).total);
  if (!n && !S.member) toggleCartSheet(false);
}
function toggleCartSheet(on) { document.body.classList.toggle('sheet-open', !!on); }
/** ปุ่มเลือกช่องทาง + สีตะกร้า + แถบเตือนราคา */
function renderChannelUI() {
  const ch = curCh(), list = channels();
  if (!list.some(c => c.key === S.channel)) S.channel = 'store';
  $('#ch-switch').classList.toggle('hidden', list.length < 2);
  $('#ch-switch').innerHTML = list.map(c => '<button class="' + (c.key === S.channel ? 'active' : '') + '" data-ch="' + esc(c.key) + '" style="--ch:' + esc(c.color || '#0b2c5f') + '">' + ic(isDelivery(c) ? 'bike' : 'store') + esc(c.name) + '</button>').join('');
  $('#ch-switch').querySelectorAll('button').forEach(b => b.onclick = () => setChannel(b.dataset.ch));
  document.body.style.setProperty('--ch', ch.color || '#0b2c5f');
  document.body.classList.toggle('ch-delivery', isDelivery(ch));
  $('#ch-banner').classList.toggle('hidden', !isDelivery(ch));
  if (isDelivery(ch)) $('#ch-banner').innerHTML = ic('bike') + '<b>กำลังขายราคา ' + esc(ch.name) + '</b><span>ราคาบนการ์ดเป็นราคาเดลิเวอรี่ · GP ' + (Number(ch.gp) || 0) + '%</span><button class="btn-ghost small" onclick="setChannel(\'store\')">กลับหน้าร้าน</button>';
  $('#pos-table').placeholder = isDelivery(ch) ? 'เลขออเดอร์ในแอป ' + ch.name : 'โต๊ะ / ชื่อเรียก';
  $('#pos-customer').classList.toggle('hidden', isDelivery(ch));
}
/** เปลี่ยนช่องทาง → คำนวณราคาในตะกร้าใหม่ */
function setChannel(key) {
  if (key === S.channel) return;
  S.channel = key; saveLocal('channel', key);
  if (isDelivery(curCh())) { S.freeNext = ''; setCart(unfree(S.cart)); }
  const ch = curCh(), mm = menuMap();
  S.cart = S.cart.map(c => {
    try { const l = priceLines([{ itemId: c.itemId, option: c.option, addons: (c.addons || []).map(a => a.name), choices: (c.choices || []).map(x => ({ gid: x.gid, name: x.name })), qty: c.qty }], mm, priceOpts(ch, { requireAvailable: false }))[0];
      return { ...c, unitPrice: l.unitPrice, addons: l.addons, choices: l.choices }; } catch (e) { return c; }
  });
  renderPos();
  if (S.cart.length) toast('เปลี่ยนเป็นราคา ' + ch.name + ' แล้ว');
}
function toggleStaffDisc() {
  if (!S.cart.length) return;
  S.staffDisc = !S.staffDisc; renderCart();
  toast(S.staffDisc ? 'ใช้ส่วนลดพนักงาน -฿' + money(staffDiscAmt()) : 'ยกเลิกส่วนลดพนักงาน');
}
function resetPosInputs() { S.staffDisc = false; S.member = null; S.freeNext = ''; S.cart = []; $('#pos-table').value = ''; $('#pos-customer').value = ''; renderCart(); }
function clearCart() { if (S.cart.length && !confirm('ล้างรายการทั้งหมด?')) return; resetPosInputs(); }
async function holdOrder() {
  if (!S.cart.length) return toast('ยังไม่มีรายการ', true);
  const had = telQty(S.cart); if (had) setCart(unfree(S.cart, l => !l.card));   // แลกแก้วสะสมจริงตอนรับชำระเท่านั้น
  const del = isDelivery(curCh());
  const o = await run(() => store.createOrder(buildOrder({ source: 'pos', table: del ? '' : $('#pos-table').value, ref: del ? $('#pos-table').value : '', customer: del ? '' : $('#pos-customer').value, ...(S.staffDisc ? { discount: staffDiscAmt(), discountNote: STAFF_DISC_NOTE } : {}) })));
  resetPosInputs(); toast('พักบิลแล้ว คิว #' + o.queue + (had ? ' · แลกแก้วแถมได้ตอนรับชำระ' : ''));
}

/* ---------------- Payment ---------------- */
function openPayNew() {
  if (!S.cart.length) return;
  const ch = curCh(), del = isDelivery(ch);
  const table = del ? '' : $('#pos-table').value, ref = del ? $('#pos-table').value.trim() : '', customer = del ? '' : $('#pos-customer').value;
  let draft;
  try { draft = buildOrder({ source: 'pos', table, customer, ref }); } catch (e) { return toast(e.message, true); }
  openPayModal({ lines: draft.items, ch, ref, staff: S.staffDisc, phone: memberPhone(customer), title: del ? 'บันทึกออเดอร์ ' + esc(ch.name) + (ref ? ' · #' + esc(ref) : '') : 'ชำระเงิน' + (table ? ' · ' + esc(table) : ''), onConfirm: async pay => {
    const o = await run(() => store.createOrder(buildOrder({ source: 'pos', table, customer, ref: pay.ref != null ? pay.ref : ref, discount: pay.discount, pay })));
    resetPosInputs(); return o;
  }});
}
/** ออเดอร์ค้างชำระ: คำนวณราคาใหม่จากเมนูปัจจุบัน (กันราคาจากเครื่องลูกค้า) */
function repriced(o) {
  const mm = menuMap(), ch = chOf(o.channel);
  const lines = o.items.map(it => {
    if (!mm[it.itemId]) return it;
    try { return priceLines([{ ...it, choices: (it.choices || []).map(x => ({ gid: x.gid, name: x.name })) }], mm, priceOpts(ch, { requireAvailable: false, allowFree: o.source !== 'customer' }))[0]; } catch (e) { return it; }
  });
  return { lines, subtotal: r2(lines.reduce((a, l) => a + l.lineTotal, 0)) };
}
function openPayExisting(id) {
  const o = S.orders.find(x => x.id === id); if (!o) return;
  const rp = repriced(o), ch = chOf(o.channel);
  openPayModal({ lines: rp.lines, ch, ref: o.channelRef || '', phone: memberPhone(o.customer), staff: o.discountNote === STAFF_DISC_NOTE, extra: o.discountNote === STAFF_DISC_NOTE ? r2(Number(o.discount) - staffDiscAmt()) : Number(o.discount) || 0, title: 'รับชำระ คิว #' + o.queue + (o.table ? ' · ' + esc(o.table) : '') + (isDelivery(ch) ? ' · ' + esc(ch.name) : ''),
    warn: Math.abs(rp.subtotal - o.subtotal) > 0.001 ? 'ราคาถูกปรับตามเมนูปัจจุบัน (เดิม ฿' + money(o.subtotal) + ')' : '',
    onConfirm: async pay => {
      const lines = pay.lines, t = totalsFor(linesTotal(lines), pay.discount, ch);
      const customer = withMember(o.customer, pay.phone), lo = loyaltyOf(lines, pay, isPickupO(o) ? o.table : customer);
      const patch = applyPay({ items: lines, itemsText: itemsText(lines), subtotal: t.subtotal, discount: t.discount, service: t.service, total: t.total }, pay);
      if (o.channel) Object.assign(patch, gpOf(t.total, ch), pay.ref != null ? { channelRef: pay.ref } : {});
      if (customer !== o.customer) Object.assign(patch, { customer: customer.slice(0, 40), customerKey: customerKey(customer) });
      if (lo) patch.loyalty = lo;
      const rec = await run(() => store.updateOrder(id, patch, lo ? 'earn' : undefined));
      delete patch.loyalty; if (rec) patch.loyalty = rec;
      return { ...o, ...patch, paidAt: new Date().toLocaleString('sv-SE').slice(0, 19) };
    }});
}
const linesTotal = lines => r2(lines.reduce((a, l) => a + l.lineTotal, 0));
function openPayModal(ctx) {
  const del = isDelivery(ctx.ch);
  const useLoy = !del && loy().on;
  let mem = null, lines = ctx.lines;
  const sub = () => linesTotal(lines), earn = () => earnedCups(lines, menuMap());
  let method = del ? 'platform' : 'cash', received = 0, staff = !del && !!ctx.staff && staffDiscAmt() > 0;
  const bg = modal(head(ctx.title) +
    (ctx.warn ? '<div class="note-warn">' + esc(ctx.warn) + '</div>' : '') +
    (useLoy ? (ctx.phone ? '' : '<input id="pm-phone" type="tel" inputmode="tel" maxlength="15" placeholder="เบอร์สมาชิก (สะสมแก้ว ไม่บังคับ)" style="margin-bottom:8px">') + '<div id="pm-member"></div>' : '') +
    (!del ? '<div id="pm-free"></div>' : '') +
    '<div class="sumrow"><span>รวม</span><span id="pm-sub"></span></div>' +
    (!del && staffDiscAmt() > 0 ? '<button class="staff-disc-btn" id="pm-staff">' + ic('tag') + '<span>ส่วนลดพนักงาน</span><b></b></button>' : '') +
    '<div class="row" style="margin:6px 0"><span class="grow muted small">ส่วนลดอื่น (บาท หรือ %)</span><input id="pm-disc" placeholder="0 หรือ 10%" style="width:130px;text-align:right" value="' + (ctx.extra > 0 ? esc(ctx.extra) : '') + '"></div>' +
    '<div class="sumrow small" id="pm-extra"></div>' +
    '<div class="sumrow total"><span>ยอดชำระ</span><span id="pm-total"></span></div>' +
    (del ? '<div class="pay-tabs one"><button data-m="platform" style="--ch:' + esc(ctx.ch.color) + '">' + ic('bike') + 'ลูกค้าชำระผ่านแอป ' + esc(ctx.ch.name) + '</button></div>'
      : '<div class="pay-tabs"><button data-m="cash">' + ic('cash') + 'เงินสด</button><button data-m="promptpay">' + ic('qr') + 'QR โอนเงิน</button><button data-m="card">' + ic('card') + 'บัตร</button></div>') +
    '<div id="pm-body"></div><button class="btn-ok btn-lg" style="width:100%;margin-top:14px" id="pm-ok">' + (del ? 'บันทึกออเดอร์ (ลูกค้าชำระผ่านแอปแล้ว)' : 'ยืนยันชำระเงิน') + '</button>', { sticky: true });
  const totals = () => {
    const raw = bg.querySelector('#pm-disc').value.trim();
    const d = /%$/.test(raw) ? r2(sub() * (parseFloat(raw) || 0) / 100) : (parseFloat(raw) || 0);
    return totalsFor(sub(), Math.max(0, d) + (staff ? staffDiscAmt() : 0), ctx.ch);
  };
  const drawChange = () => {
    const el = bg.querySelector('#pm-change'); if (!el) return;
    const ch = r2(received - totals().total);
    el.style.color = ch < 0 ? 'var(--bad)' : 'var(--ok)';
    el.textContent = received ? (ch < 0 ? 'ขาดอีก ฿' + money(-ch) : 'เงินทอน ฿' + money(ch)) : '';
  };
  const draw = keep => {
    const t = totals();
    bg.querySelector('#pm-total').textContent = '฿' + money(t.total); bg.querySelector('#pm-sub').textContent = '฿' + money(sub());
    const sb = bg.querySelector('#pm-staff');
    if (sb) { sb.classList.toggle('on', staff); sb.querySelector('b').textContent = (staff ? '−' : '') + '฿' + money(staffDiscAmt()).replace(/\.00$/, ''); }
    bg.querySelector('#pm-extra').innerHTML = (t.discount ? '<span>ส่วนลด' + (staff ? ' (รวมส่วนลดพนักงาน)' : '') + ' -' + money(t.discount) + '</span>' : '<span></span>') + (t.service ? '<span>Service ' + money(t.service) + '</span>' : '');
    bg.querySelectorAll('.pay-tabs button').forEach(b => b.classList.toggle('active', b.dataset.m === method));
    const body = bg.querySelector('#pm-body');
    if (method === 'cash') {
      if (!keep || !body.querySelector('#pm-recv')) {
        const quick = [...new Set([t.total, Math.ceil(t.total / 20) * 20, Math.ceil(t.total / 100) * 100, Math.ceil(t.total / 500) * 500, 1000])].filter(v => v >= t.total).slice(0, 4);
        body.innerHTML = '<label>รับเงินมา</label><input id="pm-recv" type="number" inputmode="decimal" style="font-size:22px;text-align:right" placeholder="0.00">' +
          '<div class="quick">' + quick.map(v => '<button data-v="' + v + '">' + (v === t.total ? 'พอดี' : v.toLocaleString()) + '</button>').join('') + '</div><div class="change" id="pm-change"></div>';
        body.querySelector('#pm-recv').oninput = e => { received = parseFloat(e.target.value) || 0; drawChange(); };
        body.querySelectorAll('.quick button').forEach(b => b.onclick = () => { received = Number(b.dataset.v); body.querySelector('#pm-recv').value = received; drawChange(); });
        setTimeout(() => body.querySelector('#pm-recv')?.focus(), 50);
      }
      drawChange();
    } else if (method === 'platform') {
      const g = gpOf(t.total, ctx.ch);
      if (!keep || !body.querySelector('#pm-ref')) body.innerHTML = '<label>เลขออเดอร์ในแอป ' + esc(ctx.ch.name) + ' <span class="muted">(ไม่บังคับ)</span></label><input id="pm-ref" value="' + esc(ctx.ref || '') + '" placeholder="เช่น GF-123 / LM-456">' +
        '<div class="gp-box" id="pm-gp"></div>';
      body.querySelector('#pm-gp').innerHTML = '<div class="sumrow"><span>ยอดขายในแอป</span><b>฿' + money(t.total) + '</b></div><div class="sumrow"><span>หัก GP ' + g.gpPercent + '%</span><span>-฿' + money(g.gpAmount) + '</span></div><div class="sumrow net"><span>ร้านได้รับสุทธิ</span><b>฿' + money(g.net) + '</b></div>';
    } else if (method === 'promptpay') {
      body.innerHTML = payQrBox(t.total) + '<p class="small muted" style="text-align:center">ตรวจสอบยอดเงินเข้าก่อนกดยืนยัน</p>';
    } else body.innerHTML = '<p class="muted" style="text-align:center;padding:20px 0">รูดบัตรที่เครื่อง EDC แล้วกดยืนยัน</p>';
  };
  const drawMem = () => {
    const box = bg.querySelector('#pm-member'); if (!box) return;
    box.innerHTML = mem ? memberStrip(mem, earn(), telQty(lines), true) : '';
    const rb = box.querySelector('[data-rd]'); if (rb) rb.onclick = () => give(false);
  };
  const setLines = l => { lines = l; received = 0; drawMem(); drawFree(); draw(); };
  const give = card => pickFree(lines, i => { setLines(markFree(lines, i, card)); freeToast(card ? 'card' : 'tel'); });
  const drawFree = () => {
    const box = bg.querySelector('#pm-free'); if (!box) return;
    box.innerHTML = lines.map((l, i) => l.free ? '<div class="pm-fr">' + ic('gift') + '<span class="grow">' + esc(l.name) + (l.option ? ' (' + esc(l.option) + ')' : '') + ' ×' + l.qty + ' <span class="lv-free">แถมฟรี' + (l.card ? ' · บัตร' : '') + '</span></span>' + (l.listPrice != null ? '<button data-uf="' + i + '">ไม่แถม</button>' : '') + '</div>' : '').join('') +
      (cardOn() ? '<button class="card-btn" id="pm-card">' + ic('gift') + '<span>แก้วแถม (บัตรครบ)</span></button>' : '');
    box.querySelectorAll('[data-uf]').forEach(b => b.onclick = () => setLines(unfree(lines, (l, i) => i === Number(b.dataset.uf))));
    if (box.querySelector('#pm-card')) box.querySelector('#pm-card').onclick = () => give(true);
  };
  const setPhone = phone => { if (mem && mem.phone === phone) return; if (telQty(lines) && mem) setLines(unfree(lines, l => !l.card)); const st = mem = phone ? { phone } : null; if (st) loadMember(st, () => { if (mem === st) drawMem(); }); else drawMem(); };
  if (useLoy && ctx.phone) setPhone(ctx.phone);
  if (bg.querySelector('#pm-phone')) bg.querySelector('#pm-phone').oninput = e => setPhone(memberPhone(e.target.value));
  bg.querySelector('#pm-disc').oninput = () => draw(true);
  if (bg.querySelector('#pm-staff')) bg.querySelector('#pm-staff').onclick = () => { staff = !staff; draw(true); };
  bg.querySelectorAll('.pay-tabs button').forEach(b => b.onclick = () => { method = b.dataset.m; draw(); });
  bg.querySelector('#pm-ok').onclick = async () => {
    const t = totals();
    if (method === 'cash' && received < t.total) return toast('รับเงินไม่พอ', true);
    if (mem && mem.loading) return toast('กำลังดูแก้วสะสม รอสักครู่', true);
    if (!lines.length) return toast('ยังไม่มีรายการ', true);
    if (mem && telQty(lines) && (mem.data ? mem.data.cups : 0) + earn() < loy().goal * telQty(lines)) return toast('แก้วสะสมไม่พอแลกแก้วแถม', true);
    const btn = bg.querySelector('#pm-ok'); btn.disabled = true;
    try {
      const order = await ctx.onConfirm({ phone: mem ? mem.phone : '', lines, paymentMethod: method, received: method === 'cash' ? received : t.total, discount: t.discount, discountNote: staff ? STAFF_DISC_NOTE : '', ref: bg.querySelector('#pm-ref') ? bg.querySelector('#pm-ref').value.trim() : null });
      closeModal(bg); showReceipt(order);
      if (loadLocal('autoPrint', false)) printReceipt(order);
    } catch (e) { btn.disabled = false; }
  };
  drawFree(); draw();
}

/* ---------------- Receipt / Print ---------------- */
function receiptHtml(o) {
  const s = S.settings, vat = Number(s.vatPercent) || 0, vatAmt = vat ? r2(o.total * vat / (100 + vat)) : 0;
  const isBill = o.status === 'pending';
  const lines = (o.items || []).map(it => '<tr><td colspan="2">' + esc(it.name) + (it.option ? ' (' + esc(it.option) + ')' : '') + (it.card ? ' (แถมฟรี-บัตรสะสม)' : it.free ? ' (แถมฟรี)' : '') + '</td></tr>' +
    '<tr><td style="padding-left:8px">' + it.qty + ' x ' + money(it.unitPrice) + ((it.choices || []).length ? '<br>' + it.choices.map(c => esc(c.name)).join(', ') : '') + ((it.addons || []).length ? '<br>+ ' + it.addons.map(a => esc(a.name)).join(' + ') : '') + (it.sweet ? '<br>' + esc(it.sweet) : '') + (it.note ? '<br>* ' + esc(it.note) : '') + '</td><td class="right">' + money(it.lineTotal) + '</td></tr>').join('');
  let qr = '';
  if (isBill) { const q = payQr(o.total); if (q && q.src) qr = '<hr><div class="c">สแกนจ่าย · ' + esc(q.label) + '</div><img class="qr" src="' + q.src + '">' + (q.note ? '<div class="c">' + esc(q.note) + ' ฿' + money(o.total) + '</div>' : ''); }
  return '<div class="receipt" style="width:' + (Number(s.paperWidth) === 58 ? '52mm' : '74mm') + '">' +
    (s.receiptLogo !== 'off' ? '<img class="r-logo" src="' + logoSrc() + '">' : '') +
    '<div class="c shop">' + esc(s.shopName) + '</div>' + (s.address ? '<div class="c">' + esc(s.address) + '</div>' : '') +
    (s.phone ? '<div class="c">โทร ' + esc(s.phone) + '</div>' : '') + (s.taxId ? '<div class="c">TAX ID ' + esc(s.taxId) + (vat ? ' (VAT Included)' : '') + '</div>' : '') +
    '<hr><div class="c" style="font-weight:700">' + (o.status === 'cancelled' ? '*** ยกเลิกแล้ว (VOID) ***' : isBill ? 'ใบแจ้งรายการ (ยังไม่ชำระ)' : 'ใบเสร็จรับเงิน') + '</div>' +
    (o.status === 'cancelled' && o.voidReason ? '<div class="c">เหตุผล: ' + esc(o.voidReason) + '</div>' : '') +
    '<div class="c">คิว</div><div class="c queue">' + esc(o.queue) + '</div>' +
    '<table><tr><td>เลขที่</td><td class="right">' + esc(o.dayKey.replace(/-/g, '').slice(2) + '-' + String(o.queue).padStart(4, '0')) + '</td></tr>' +
    '<tr><td>วันที่</td><td class="right">' + esc(o.paidAt || o.createdAt) + '</td></tr>' +
    (isPickupO(o) ? '<tr><td>มารับเอง</td><td class="right"><b>' + esc(o.table) + '</b></td></tr><tr><td>โทร</td><td class="right">' + esc(o.customer) + '</td></tr><tr><td>เวลารับ</td><td class="right">' + esc(o.pickupTime || 'เร็วที่สุด') + '</td></tr>'
      : o.table ? '<tr><td>โต๊ะ/ชื่อ</td><td class="right">' + esc(o.table) + '</td></tr>' : '') +
    (o.channel && o.channel !== 'store' ? '<tr><td>ช่องทาง</td><td class="right"><b>' + esc(o.channelName || chOf(o.channel).name) + (o.channelRef ? ' #' + esc(o.channelRef) : '') + '</b></td></tr>' : '') + '</table><hr><table>' + lines + '</table><hr><table>' +
    '<tr><td>รวม</td><td class="right">' + money(o.subtotal) + '</td></tr>' +
    (Number(o.discount) ? '<tr><td>' + esc(o.discountNote || 'ส่วนลด') + '</td><td class="right">-' + money(o.discount) + '</td></tr>' : '') +
    (Number(o.service) ? '<tr><td>Service ' + esc(s.servicePercent) + '%</td><td class="right">' + money(o.service) + '</td></tr>' : '') +
    '<tr class="tot"><td>ยอดสุทธิ</td><td class="right">฿' + money(o.total) + '</td></tr>' +
    (vatAmt ? '<tr><td class="small">VAT ' + vat + '% (รวมในราคา)</td><td class="right">' + money(vatAmt) + '</td></tr>' : '') +
    (!isBill ? '<tr><td>ชำระโดย ' + esc(METHOD_TH[o.paymentMethod] || o.paymentMethod) + '</td><td class="right">' + money(o.received) + '</td></tr>' +
      (o.paymentMethod === 'cash' ? '<tr><td>เงินทอน</td><td class="right">' + money(o.change) + '</td></tr>' : '') : '') +
    '</table>' + receiptLoyalty(o) + qr + (o.note ? '<hr><div>หมายเหตุ: ' + esc(o.note) + '</div>' : '') +
    '<hr><div class="c">' + esc(s.receiptFooter || '') + '</div><div class="c" style="font-size:10px;margin-top:4px">&nbsp;</div></div>';
}
function receiptLoyalty(o) {
  const l = o.loyalty; if (!l || o.status === 'cancelled') return '';
  const cups = Math.max(0, l.after);
  return '<hr><table><tr><td>สมาชิก</td><td class="right">' + esc(maskPhone(l.phone)) + '</td></tr>' +
    '<tr><td>บิลนี้</td><td class="right">+' + l.earned + ' แก้ว' + (l.free ? ' / แถม ' + l.free : '') + '</td></tr>' +
    '<tr class="b"><td><b>แก้วสะสม</b></td><td class="right"><b>' + cups + '/' + l.goal + '</b></td></tr></table>' +
    '<div class="c">' + (cups >= l.goal ? 'ครบแล้ว! ครั้งหน้ารับฟรี 1 แก้ว เลือกเมนูได้' : 'อีก ' + (l.goal - cups) + ' แก้ว ได้ฟรี 1 แก้ว') + '</div>';
}
function showReceipt(o) {
  if (!o) return;
  const bg = modal(head(o.status === 'pending' ? 'บิลค้างชำระ' : 'ชำระเงินสำเร็จ') +
    (o.paymentMethod === 'cash' && o.status !== 'pending' ? '<div class="change">เงินทอน ฿' + money(o.change) + '</div>' : '') +
    '<div class="preview" style="width:fit-content">' + receiptHtml(o) + '</div>' +
    '<div class="row"><button class="btn-ghost grow" onclick="closeModal()">ปิด</button><button class="btn-primary grow btn-lg" id="rc-print">' + ic('print') + 'พิมพ์</button></div>', { width: 420 });
  bg.querySelector('#rc-print').onclick = () => printReceipt(o);
}
function printReceipt(o) { doPrint(receiptHtml(o), (Number(S.settings.paperWidth) === 58 ? 58 : 80) + 'mm auto'); }
function doPrint(html, pageSize) {
  const area = $('#print-area');
  area.innerHTML = '<style>@page{size:' + pageSize + ';margin:0}</style>' + html;
  const imgs = [...area.querySelectorAll('img')];
  Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 150));
}

/* =========================================================
 *  STAFF: ORDERS (realtime)
 * ========================================================= */
$('#ord-date').value = dayKey();
$('#ord-date').onchange = () => subscribeOrders();
function subscribeOrders() {
  if (unsubOrders) unsubOrders();
  knownPending = null;
  unsubOrders = store.onOrdersLive(isOwner() ? ($('#ord-date').value || dayKey()) : dayKey(), list => {
    S.orders = list;
    const pend = list.filter(o => o.status === 'pending');
    const b = $('#pending-badge'); b.textContent = pend.length; b.classList.toggle('hidden', !pend.length);
    const custIds = pend.filter(o => o.source === 'customer').map(o => o.id);
    if (knownPending) custIds.filter(id => !knownPending.has(id)).forEach(id => {
      const o = list.find(x => x.id === id);
      notify({ type: 'new', orderId: id, title: 'คิว #' + o.queue + ' · ' + orderWho(o), body: (isPickupO(o) ? pickupTimeTh(o) + ' · ' : '') + orderSummary(o) + ' · ฿' + money(o.total) });
    });
    knownPending = new Set(custIds);
    if (S.tab === 'orders') renderOrders();
    syncPopups();
  }, isOwner() ? 'owner' : 'staff');
}
const STATUS_IC = { pending: 'clock', paid: 'cash', served: 'check', cancelled: 'x', all: 'list', pickup: 'bag' };
/** ตัวกรอง "มารับเอง" = ออเดอร์มารับเองที่ลูกค้ายังไม่ได้รับ */
const ordMatch = (o, k) => k === 'all' || (k === 'pickup' ? isPickupO(o) && (o.status === 'pending' || o.status === 'paid') : o.status === k);
function renderOrderFilters() {
  const f = [['pending', 'ค้างชำระ'], ['paid', 'ชำระแล้ว'], ['pickup', 'มารับเอง'], ['served', 'เสิร์ฟแล้ว'], ['cancelled', 'ยกเลิก'], ['all', 'ทั้งหมด']];
  const cnt = k => S.orders.filter(o => ordMatch(o, k)).length;
  $('#ord-filters').innerHTML = f.map(([k, t]) => '<span class="chip st-chip st-' + k + (S.ordFilter === k ? ' active' : '') + '" data-k="' + k + '">' + ic(STATUS_IC[k]) + t + ' <span class="cnt">' + cnt(k) + '</span></span>').join('');
  $('#ord-filters').querySelectorAll('.chip').forEach(c => c.onclick = () => { S.ordFilter = c.dataset.k; renderOrders(); });
}
const METHOD_CLS = { cash: 'm-cash', promptpay: 'm-qr', card: 'm-card', platform: 'm-app' };
function renderOrders() {
  renderOrderFilters();
  const list = S.orders.filter(o => ordMatch(o, S.ordFilter));
  $('#ord-list').innerHTML = list.length ? list.map(o => {
    const och = chOf(o.channel), odel = isDelivery(och);
    const pk = isPickupO(o), live = o.status === 'pending' || o.status === 'paid';
    const who = pk ? (o.table || '-') : odel ? och.name + (o.channelRef ? ' #' + o.channelRef : '') : o.table ? (TABLE_RE.test(o.table) ? 'โต๊ะ ' : '') + o.table : (o.source === 'customer' ? 'สั่งผ่าน QR' : 'หน้าร้าน');
    return '<div class="ocard st-' + o.status + (odel ? ' is-delivery' : '') + (pk ? ' is-pickup' : '') + '" data-oid="' + o.id + '" style="--ch:' + esc(och.color || '#0b2c5f') + '">' +
      '<div class="oc-head"><div class="q">#' + o.queue + '</div><div class="grow"><div class="oc-who">' + esc(who) + '</div>' +
        '<div class="oc-meta">' + ic('clock') + esc(o.createdAt.slice(11, 16)) + ' · ' + (pk ? '<span class="pk-badge">' + ic('bag') + 'มารับเอง</span>' : odel ? chBadge(och) : o.source === 'customer' ? 'QR โต๊ะ' : 'หน้าร้าน') + (o.customer && !pk ? ' · ' + esc(maskPhone(o.customer)) : '') + '</div></div>' +
        '<span class="st-tag">' + ic(STATUS_IC[o.status]) + STATUS_TH[o.status] + '</span></div>' +
      (pk ? '<div class="oc-pickup"><a class="pk-tel" href="' + esc(telHref(o.customer)) + '">' + ic('phone') + esc(o.customer || '-') + '</a><span class="pk-time' + (o.pickupTime ? ' set' : '') + '">' + ic('clock') + esc(pickupTimeTh(o)) + '</span>' +
        (o.readyAt && live ? '<span class="pk-ready">' + ic('bell') + 'แจ้งพร้อมรับแล้ว ' + new Date(o.readyAt).toTimeString().slice(0, 5) + '</span>' : '') + '</div>' : '') +
      '<ul class="oc-items">' + o.items.map(it => '<li><span class="oc-qty">' + it.qty + '×</span><div class="grow"><b>' + esc(it.name) + '</b>' + (it.option ? ' <span class="' + optClass(it.option) + ' mini-pill">' + esc(it.option) + '</span>' : '') + (it.free ? ' <span class="lv-free">แถมฟรี' + (it.card ? ' · บัตร' : '') + '</span>' : '') +
        lineDetailHtml(it) + '</div></li>').join('') + '</ul>' +
      (o.loyalty && o.status !== 'cancelled' ? '<div class="oc-loy">' + ic('cup') + 'สะสม +' + o.loyalty.earned + ' แก้ว' + (o.loyalty.free ? ' · แถม ' + o.loyalty.free + ' แก้ว' : '') + ' → ' + o.loyalty.after + '/' + o.loyalty.goal + '</div>' : '') +
      (o.note ? '<div class="oc-note">' + ic('edit') + esc(o.note) + '</div>' : '') +
      (o.status === 'cancelled' && o.voidPrev ? '<div class="oc-void">' + ic('x') + '<div><b>ยกเลิกบิลที่' + (o.voidPrev === 'served' ? 'เสิร์ฟแล้ว' : 'ชำระแล้ว') + '</b> · ' + esc(o.voidReason || '-') +
        '<div class="small muted">' + (o.voidAt ? new Date(o.voidAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '') + (o.voidBy ? ' · โดย ' + esc(o.voidBy) : '') + (o.refund ? ' · คืนเงิน ' + esc(o.refund) : '') + '</div></div></div>' : '') +
      (odel && o.status !== 'cancelled' && o.gpAmount != null ? '<div class="oc-gp">หัก GP ' + (o.gpPercent || 0) + '% · ร้านได้สุทธิ <b>฿' + money(o.net) + '</b></div>' : '') +
      '<div class="oc-total"><span class="grow">ยอดรวม <span class="muted small">(' + (o.items || []).reduce((a, i) => a + (Number(i.qty) || 0), 0) + ' รายการ)</span>' + (Number(o.discount) ? ' <span class="oc-disc">' + esc(o.discountNote || 'ส่วนลด') + ' -' + money(o.discount) + '</span>' : '') + '</span>' + (o.paymentMethod ? '<span class="pm-tag ' + METHOD_CLS[o.paymentMethod] + '">' + METHOD_TH[o.paymentMethod] + '</span>' : '') + '<b>฿' + money(o.total) + '</b></div>' +
      '<div class="acts">' +
        (o.status === 'pending' ? '<button class="btn-ok" onclick="openPayExisting(\'' + o.id + '\')">' + ic('cash') + 'รับชำระ</button><button onclick="printById(\'' + o.id + '\')">' + ic('print') + 'บิล</button><button class="btn-bad" onclick="setStatus(\'' + o.id + '\',\'cancelled\')">ยกเลิก</button>' : '') +
        (pk && live && !o.readyAt ? '<button class="btn-ready" onclick="setReady(\'' + o.id + '\')">' + ic('bell') + 'แจ้งลูกค้า: พร้อมรับ</button>' : '') +
        (o.status === 'paid' ? '<button class="btn-serve" onclick="setStatus(\'' + o.id + '\',\'served\')">' + ic('check') + (pk ? 'ลูกค้ารับแล้ว' : 'เสิร์ฟแล้ว') + '</button>' : '') +
        (o.status === 'paid' || o.status === 'served' ? '<button onclick="printById(\'' + o.id + '\')">' + ic('print') + 'ใบเสร็จ</button>' : '') +
        ((o.status === 'paid' || o.status === 'served') && isOwner() ? '<button class="btn-bad owner-only" onclick="voidOrder(\'' + o.id + '\')">' + ic('x') + 'ยกเลิกบิล</button>' : '') +
        (o.status === 'cancelled' && o.voidPrev && isOwner() ? '<button class="owner-only" onclick="restoreOrder(\'' + o.id + '\')">' + ic('refresh') + 'กู้คืนบิล</button><button onclick="printById(\'' + o.id + '\')">' + ic('print') + 'พิมพ์</button>' : '') +
      '</div></div>';
  }).join('') : '<div class="empty" style="grid-column:1/-1">' + ic('receipt') + '<br>ไม่มีออเดอร์ในสถานะนี้</div>';
}
const TABLE_RE = /^\d{1,3}$/;
async function setReady(id) {
  await run(() => store.updateOrder(id, { readyAt: Date.now() }));
  toast('แจ้งลูกค้าแล้ว: เครื่องดื่มพร้อมรับ');
}
function printById(id) { const o = S.orders.find(x => x.id === id); if (o) showReceipt(o); }
/** เจ้าของ: ยกเลิกบิลที่ชำระ/เสิร์ฟแล้ว (รวมบิลย้อนหลัง) — ต้องระบุเหตุผล */
const VOID_REASONS = ['ลูกค้ายกเลิก', 'คีย์รายการผิด', 'ทำเครื่องดื่มผิด', 'ชำระเงินซ้ำ', 'ทดสอบระบบ'];
function voidOrder(id) {
  if (!isOwner()) return toast('เฉพาะเจ้าของร้านเท่านั้น', true);
  const o = S.orders.find(x => x.id === id); if (!o) return;
  const refundable = o.paymentMethod && o.paymentMethod !== 'platform';
  const bg = modal(head('ยกเลิกบิล คิว #' + o.queue, esc(o.createdAt) + ' · ' + esc(orderWho(o))) +
    '<div class="void-sum"><div>' + o.items.map(it => it.qty + '× ' + esc(it.name) + (it.option ? ' (' + esc(it.option) + ')' : '')).join('<br>') + '</div><b>฿' + money(o.total) + '</b></div>' +
    '<div class="im-lbl" style="margin-top:14px">เหตุผลที่ยกเลิก *</div><div class="seg" id="vd-reasons">' + VOID_REASONS.map(r => '<button data-v="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>' +
    '<input id="vd-reason" maxlength="120" placeholder="หรือพิมพ์เหตุผลเอง" style="margin-top:8px">' +
    (refundable ? '<label class="switch" style="margin-top:12px"><input type="checkbox" id="vd-refund" checked> คืนเงินลูกค้าแล้ว ฿' + money(o.total) + ' (' + esc(METHOD_TH[o.paymentMethod]) + ')</label>' : '') +
    (o.paymentMethod === 'platform' ? '<div class="note-warn small" style="margin-top:10px">ออเดอร์จาก ' + esc(chOf(o.channel).name) + ': ต้องยกเลิก/ขอคืนเงินในแอปของแพลตฟอร์มด้วย</div>' : '') +
    (o.loyalty ? '<div class="note-warn small" style="margin-top:10px">แก้วสะสมของ ' + esc(fmtPhone(o.loyalty.phone)) + ' จะถูกปรับคืน: หักแก้วที่ได้จากบิลนี้ ' + o.loyalty.earned + ' แก้ว' + (o.loyalty.free ? ' และคืน ' + o.loyalty.used + ' แก้วที่ใช้แลก' : '') + '</div>' : '') +
    '<div class="note-warn small" style="margin-top:10px">บิลที่ยกเลิกจะไม่นับในยอดขายและรายงาน แต่ยังเก็บประวัติไว้ และกู้คืนได้</div>' +
    '<div class="row" style="margin-top:14px"><button class="grow" onclick="closeModal()">ไม่ยกเลิก</button><button class="btn-bad grow" id="vd-ok" style="background:var(--bad);color:#fff;border-color:var(--bad)">' + ic('x') + 'ยืนยันยกเลิกบิล</button></div>', { width: 460 });
  bg.querySelectorAll('#vd-reasons button').forEach(b => b.onclick = () => { bg.querySelectorAll('#vd-reasons button').forEach(x => x.classList.toggle('active', x === b)); bg.querySelector('#vd-reason').value = b.dataset.v; });
  bg.querySelector('#vd-ok').onclick = async () => {
    const reason = bg.querySelector('#vd-reason').value.trim();
    if (!reason) return toast('กรุณาระบุเหตุผล', true);
    const refund = bg.querySelector('#vd-refund') && bg.querySelector('#vd-refund').checked ? '฿' + money(o.total) + ' ' + METHOD_TH[o.paymentMethod] : '';
    await run(() => store.updateOrder(id, { status: 'cancelled', voidPrev: o.status, voidReason: reason, voidAt: Date.now(), voidBy: (S.user && (S.user.name || S.user.email)) || 'เจ้าของ', refund }, o.loyalty ? 'void' : undefined));
    closeModal(bg); toast('ยกเลิกบิลคิว #' + o.queue + ' แล้ว');
  };
}
async function restoreOrder(id) {
  const o = S.orders.find(x => x.id === id); if (!o || !o.voidPrev) return;
  if (!confirm('กู้คืนบิลคิว #' + o.queue + ' กลับเป็น "' + STATUS_TH[o.voidPrev] + '" และนับยอดขายอีกครั้ง?')) return;
  await run(() => store.updateOrder(id, { status: o.voidPrev, voidPrev: '', voidReason: '', voidAt: 0, voidBy: '', refund: '', restoredAt: Date.now() }, o.loyalty ? 'restore' : undefined));
  toast('กู้คืนบิลแล้ว');
}
async function setStatus(id, st) {
  if (st === 'cancelled' && !confirm('ยืนยันยกเลิกออเดอร์นี้?')) return;
  await run(() => store.updateOrder(id, { status: st }));
}
function beep(times = 2) {
  if (!loadLocal('sound', true)) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, .18, .36].slice(0, times).forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.2, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .15); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .16); });
  } catch (e) {}
}

/* =========================================================
 *  การแจ้งเตือน: popup บนจอ + กระดิ่งประวัติ + แจ้งเตือนระบบ
 * ========================================================= */
const NOTIF_KEY = () => 'notifs_' + dayKey();
S.notifs = loadLocal(NOTIF_KEY(), []);
const NOTIF_TYPE = {
  new:  { icon: 'cart',  cls: 'n-new',  label: 'ออเดอร์ใหม่' },
  late: { icon: 'clock', cls: 'n-late', label: 'ค้างชำระนาน' },
  info: { icon: 'bell',  cls: 'n-info', label: 'แจ้งเตือน' }
};
let titleTimer = null; const baseTitle = () => S.settings.shopName || 'Dee Alert POS';
function orderWho(o) { if (isPickupO(o)) return 'มารับเอง · ' + (o.table || '-'); if (isDelivery(chOf(o.channel))) return chOf(o.channel).name + (o.channelRef ? ' #' + o.channelRef : ''); return o.table ? (TABLE_RE.test(o.table) ? 'โต๊ะ ' : '') + o.table : (o.source === 'customer' ? 'สั่งผ่าน QR' : 'หน้าร้าน'); }
function orderSummary(o) { return o.items.map(it => it.name + (it.option ? ' (' + it.option + ')' : '') + ' ×' + it.qty).join(', '); }

/** เพิ่มการแจ้งเตือน */
function notify(n) {
  const item = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ts: Date.now(), read: false, ...n };
  S.notifs.unshift(item); S.notifs = S.notifs.slice(0, 50);
  saveLocal(NOTIF_KEY(), S.notifs);
  renderBell();
  if (loadLocal('popupOn', true)) showPopup(item);
  beep(n.type === 'late' ? 1 : 2);
  flashTitle();
  if (document.hidden && loadLocal('sysNotif', false) && 'Notification' in window && Notification.permission === 'granted') {
    try { const sn = new Notification(n.title, { body: n.body, icon: 'assets/icon-192.png', tag: n.orderId || item.id }); sn.onclick = () => { window.focus(); openNotif(item.id); sn.close(); }; } catch (e) {}
  }
}
function flashTitle() {
  clearInterval(titleTimer);
  let on = false;
  titleTimer = setInterval(() => {
    const unread = S.notifs.filter(x => !x.read).length;
    if (!unread || !document.hidden && !$('#popups').children.length) { clearInterval(titleTimer); document.title = baseTitle(); return; }
    on = !on; document.title = on ? '🔔 (' + unread + ') ออเดอร์ใหม่!' : baseTitle();
  }, 1000);
}
function showPopup(n) {
  const root = $('#popups');
  if (root.querySelector('[data-oid="' + n.orderId + '"][data-type="' + n.type + '"]')) return;
  const o = S.orders.find(x => x.id === n.orderId);
  const t = NOTIF_TYPE[n.type] || NOTIF_TYPE.info;
  const el = document.createElement('div');
  el.className = 'popup ' + t.cls; el.dataset.nid = n.id; el.dataset.oid = n.orderId || ''; el.dataset.type = n.type;
  el.innerHTML = '<div class="pp-top"><span class="pp-ic">' + ic(t.icon) + '</span><div class="grow"><div class="pp-label">' + t.label + '</div><div class="pp-title">' + esc(n.title) + '</div></div>' +
    '<button class="btn-ghost btn-icon pp-x" title="ปิด">' + ic('x') + '</button></div>' +
    (o ? '<ul class="pp-items">' + o.items.slice(0, 4).map(it => '<li><b>' + it.qty + '×</b> ' + esc(it.name) + (it.option ? ' <span class="' + optClass(it.option) + ' mini-pill">' + esc(it.option) + '</span>' : '') + '</li>').join('') + (o.items.length > 4 ? '<li class="muted">และอีก ' + (o.items.length - 4) + ' รายการ</li>' : '') + '</ul>' +
      '<div class="pp-total"><span class="muted small">' + esc(o.createdAt.slice(11, 16)) + (isPickupO(o) ? ' · <b style="color:#1f7a4d">' + esc(pickupTimeTh(o)) + '</b> · ' + esc(o.customer) : '') + (o.note ? ' · หมายเหตุ: ' + esc(o.note) : '') + '</span><b>฿' + money(o.total) + '</b></div>' : '<div class="pp-body">' + esc(n.body || '') + '</div>') +
    '<div class="pp-acts">' + (o && o.status === 'pending' ? '<button class="btn-ok pp-pay">' + ic('cash') + 'รับชำระ</button>' : '') + '<button class="pp-view">ดูออเดอร์</button></div>';
  el.querySelector('.pp-x').onclick = () => dismissPopup(el, n.id);
  el.querySelector('.pp-view').onclick = () => { dismissPopup(el, n.id); openNotif(n.id); };
  el.querySelector('.pp-pay') && (el.querySelector('.pp-pay').onclick = () => { dismissPopup(el, n.id); markRead(n.id); openPayExisting(n.orderId); });
  root.prepend(el);
  while (root.children.length > 4) root.lastElementChild.remove();
}
function dismissPopup(el, nid) { el.classList.add('out'); setTimeout(() => el.remove(), 200); markRead(nid); }
/** ปิด popup อัตโนมัติเมื่อออเดอร์ถูกจัดการแล้ว (เช่น เครื่องอื่นกดรับชำระ) */
function syncPopups() {
  $$('#popups .popup').forEach(el => {
    const o = S.orders.find(x => x.id === el.dataset.oid);
    if (el.dataset.oid && (!o || o.status !== 'pending')) dismissPopup(el, el.dataset.nid);
  });
}
function markRead(id) { const n = S.notifs.find(x => x.id === id); if (n && !n.read) { n.read = true; saveLocal(NOTIF_KEY(), S.notifs); renderBell(); } }
function openNotif(id) {
  const n = S.notifs.find(x => x.id === id); if (!n) return;
  markRead(id); $('#notif-panel').classList.add('hidden');
  if (n.orderId) { S.ordFilter = 'all'; showTab('orders'); highlightOrder(n.orderId); }
}
function highlightOrder(oid) {
  setTimeout(() => {
    const card = document.querySelector('.ocard[data-oid="' + oid + '"]');
    if (!card) return toast('ไม่พบออเดอร์นี้ในวันที่เลือก', true);
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
  }, 80);
}
const timeAgo = ts => { const m = Math.floor((Date.now() - ts) / 60000); return m < 1 ? 'เมื่อสักครู่' : m < 60 ? m + ' นาทีที่แล้ว' : Math.floor(m / 60) + ' ชม.ที่แล้ว'; };
function renderBell() {
  const unread = S.notifs.filter(x => !x.read).length;
  const b = $('#notif-count'); b.textContent = unread > 9 ? '9+' : unread; b.classList.toggle('hidden', !unread);
  $('#notif-btn').classList.toggle('ring', unread > 0);
  $('#notif-list').innerHTML = S.notifs.length ? S.notifs.map(n => { const t = NOTIF_TYPE[n.type] || NOTIF_TYPE.info;
    return '<button class="nl-item ' + t.cls + (n.read ? '' : ' unread') + '" data-id="' + n.id + '"><span class="pp-ic">' + ic(t.icon) + '</span><span class="grow"><b>' + esc(n.title) + '</b><span class="small muted">' + esc(n.body || '') + '</span></span><span class="small muted nl-time">' + timeAgo(n.ts) + '</span></button>'; }).join('')
    : '<div class="empty small">' + ic('bell') + '<br>ยังไม่มีการแจ้งเตือนวันนี้</div>';
  $$('#notif-list .nl-item').forEach(b2 => b2.onclick = () => openNotif(b2.dataset.id));
}
function toggleNotifPanel(e) { e && e.stopPropagation(); renderBell(); $('#notif-panel').classList.toggle('hidden'); }
function markAllRead() { S.notifs.forEach(n => n.read = true); saveLocal(NOTIF_KEY(), S.notifs); renderBell(); $$('#popups .popup').forEach(el => el.remove()); }
function clearNotifs() { S.notifs = []; saveLocal(NOTIF_KEY(), S.notifs); renderBell(); $$('#popups .popup').forEach(el => el.remove()); }
document.addEventListener('click', e => { if (!e.target.closest('#notif-panel') && !e.target.closest('#notif-btn')) $('#notif-panel')?.classList.add('hidden'); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { document.title = baseTitle(); } });

/** เตือนออเดอร์ที่ค้างชำระนานเกินกำหนด */
const lateWarned = new Set(loadLocal('lateWarned_' + dayKey(), []));
setInterval(checkLateOrders, 30000);
function checkLateOrders() {
  const min = Number(loadLocal('lateMin', 10));
  if (!min || !S.user || !S.user.isStaff) return;
  S.orders.filter(o => o.status === 'pending' && Date.now() - o.createdAtMs > min * 60000 && !lateWarned.has(o.id)).forEach(o => {
    lateWarned.add(o.id); saveLocal('lateWarned_' + dayKey(), [...lateWarned]);
    notify({ type: 'late', orderId: o.id, title: 'คิว #' + o.queue + ' · ' + orderWho(o) + ' ยังไม่ชำระ', body: 'ค้างมา ' + Math.floor((Date.now() - o.createdAtMs) / 60000) + ' นาที · ฿' + money(o.total) });
  });
}
async function enableSysNotif(on) {
  if (on && 'Notification' in window && Notification.permission !== 'granted') {
    const p = await Notification.requestPermission().catch(() => 'denied');
    if (p !== 'granted') { toast('เบราว์เซอร์ไม่อนุญาตการแจ้งเตือน', true); $('#sys-notif').checked = false; on = false; }
  }
  saveLocal('sysNotif', !!on);
}

/* =========================================================
 *  เต็มจอ / ติดตั้งเป็นแอป / กันหน้าจอดับ
 * ========================================================= */
const docEl = document.documentElement;
const canFS = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
/** เปิดจากไอคอนแอปที่ติดตั้งแล้ว (ไม่นับโหมดเต็มจอชั่วคราวจากปุ่ม) */
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !isFS());
async function toggleFullscreen() {
  try {
    if (isFS()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (docEl.requestFullscreen || docEl.webkitRequestFullscreen).call(docEl, { navigationUI: 'hide' });
  } catch (e) { toast('เบราว์เซอร์นี้ยังไม่รองรับโหมดเต็มจอ ลองใช้ "ติดตั้งแอป" แทน', true); }
}
function updateFsUI() {
  const show = canFS && (isFS() || !isStandalone());
  ['#fs-btn', '#fs-btn2'].forEach(s => { const b = $(s); if (!b) return; b.classList.toggle('hidden', !show); b.innerHTML = ic(isFS() ? 'compress' : 'expand') + (s === '#fs-btn2' ? (isFS() ? 'ออกจากเต็มจอ' : 'เต็มจอตอนนี้') : ''); b.title = isFS() ? 'ออกจากเต็มจอ' : 'เต็มจอ'; });
  fitViewport();
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, updateFsUI));
/* ติดตั้งเป็นแอป (Chrome / Edge / Android) */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; updateInstallUI(); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('ติดตั้งแอปแล้ว เปิดได้จากหน้าจอหลัก'); updateInstallUI(); });
async function installApp() {
  if (!installEvt) return;
  installEvt.prompt();
  try { await installEvt.userChoice; } catch (e) {}
  installEvt = null; updateInstallUI();
}
function updateInstallUI() {
  const hint = $('#install-hint'); if (!hint) return;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('#install-btn').classList.toggle('hidden', !installEvt);
  hint.textContent = isStandalone() ? 'กำลังใช้งานแบบแอปอยู่แล้ว ✓'
    : installEvt ? 'กด "ติดตั้งแอป" แล้วเปิดจากไอคอนบนหน้าจอหลัก จะไม่มีแถบเบราว์เซอร์บังหน้าจอ'
    : ios ? 'Safari: กดปุ่มแชร์ ⬆︎ → "เพิ่มไปยังหน้าจอโฮม" แล้วเปิดจากไอคอน Dee Alert'
    : 'Chrome: กดเมนู ⋮ → "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก" แล้วเปิดจากไอคอน Dee Alert';
}
/* ความสูงหน้าจอจริง (กันปุ่มด้านล่างตกขอบเพราะแถบเบราว์เซอร์) */
function fitViewport() { document.documentElement.style.setProperty('--app-h', (window.visualViewport ? window.visualViewport.height : window.innerHeight) + 'px'); }
fitViewport();
(window.visualViewport || window).addEventListener('resize', fitViewport);
window.addEventListener('orientationchange', () => setTimeout(fitViewport, 300));
/* กันหน้าจอดับ (Screen Wake Lock) */
let wakeLock = null;
async function applyWake() {
  if (!('wakeLock' in navigator)) return;
  const want = loadLocal('wake', false) && S.user && document.visibilityState === 'visible';
  try {
    if (want && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', applyWake);

/* =========================================================
 *  STAFF: MENU ADMIN
 * ========================================================= */
function renderMenuTable() {
  const cats = [...new Set(S.menu.map(m => m.category))];
  $('#menu-table').innerHTML = S.menu.length ? cats.map(c => '<tr class="grp cat-' + catIdx(c) + '"><td colspan="7"><span class="cat-bar"></span>' + esc(c) + ' <span class="muted small">' + S.menu.filter(m => m.category === c).length + ' เมนู</span></td></tr>' +
    S.menu.filter(m => m.category === c).map(m => {
      const ops = optionPrices(m);
      return '<tr data-edit="' + esc(m.id) + '"' + (m.available === false ? ' class="dim"' : '') + '><td>' + thumbHtml(m) + '</td>' +
        '<td><strong>' + esc(m.name) + '</strong></td><td class="small muted">' + esc(m.category) + '</td>' +
        '<td><div class="pills static">' + (ops.length ? ops.map(o => '<span class="' + optClass(o.name) + '"><span>' + esc(o.name) + '</span><b>' + fmtPrice(o.price) + '</b></span>').join('') : '<span class="t-pill other"><b>฿' + fmtPrice(m.price) + '</b></span>') + '</div>' +
          channels().filter(isDelivery).map(c => '<div class="dl-price" style="--ch:' + esc(c.color) + '"><i></i>' + esc(c.name) + ' ' + (ops.length ? ops.map(o => fmtPrice(channelPrice(m, o.name, c))).join(' / ') : fmtPrice(channelPrice(m, '', c))) + (m.channelPrices && m.channelPrices[c.key] && Object.keys(m.channelPrices[c.key]).length ? ' <span class="muted">(กำหนดเอง)</span>' : '') + '</div>').join('') + '</td>' +
        '<td class="small">' + (toppingsOf(m).map(t => esc(t.name)).join(', ') || '<span class="muted">—</span>') + '</td>' +
        '<td><label class="toggle"><input type="checkbox" ' + (m.available !== false ? 'checked' : '') + ' onchange="toggleAvail(\'' + esc(m.id) + '\',this.checked)"><span></span>' + (m.available !== false ? 'ขาย' : 'หมด') + '</label></td>' +
        '<td class="right owner-only" style="white-space:nowrap"><button class="btn-ghost btn-icon" title="แก้ไข" onclick="openMenuForm(\'' + esc(m.id) + '\')">' + ic('edit') + '</button> <button class="btn-ghost btn-icon" title="ลบ" onclick="delMenu(\'' + esc(m.id) + '\')">' + ic('trash') + '</button></td></tr>';
    }).join('')).join('')
    : '<tr><td colspan="7" class="empty">ยังไม่มีเมนู · กด "นำเข้าเมนูจากป้ายร้าน" เพื่อใส่เมนู Dee Alert ทั้งหมด</td></tr>';
  // แตะแถวเพื่อแก้ไข (เจ้าของ) — สะดวกบนมือถือ
  if (isOwner()) $$('#menu-table tr[data-edit]').forEach(tr => tr.onclick = e => { if (!e.target.closest('label, button, input')) openMenuForm(tr.dataset.edit); });
}
const cleanMenu = m => ({ id: m.id, name: m.name, category: m.category, price: Number(m.price) || 0, options: m.options || '', channelPrices: m.channelPrices || {}, askSweet: m.askSweet == null ? null : m.askSweet, loyalty: m.loyalty == null ? null : m.loyalty, groups: m.groups || [], addons: m.addons == null ? null : m.addons, image: m.image || '', available: m.available !== false, sort: Number(m.sort) || 0 });
async function toggleAvail(id, on) { await run(() => store.setMenuAvailable(id, on)); }
async function delMenu(id) {
  const m = S.menu.find(x => x.id === id);
  if (!confirm('ลบเมนู "' + (m ? m.name : '') + '" ?')) return;
  await run(() => store.deleteMenuItem(id));
}
/** นำเข้าเมนูตามป้ายร้าน Dee Alert */
function importShopMenu() {
  const items = sampleMenuItems();
  const exists = new Set(S.menu.map(m => m.name));
  const fresh = items.filter(m => !exists.has(m.name));
  const bg = modal(head('นำเข้าเมนูจากป้ายร้าน', items.length + ' เมนู · กาแฟสด / เมนูนม / โซดา + ท็อปปิ้ง') +
    '<div class="import-prev">' + [...new Set(items.map(m => m.category))].map(c => '<div><b>' + esc(c) + '</b><div class="small muted">' +
      items.filter(m => m.category === c).map(m => esc(m.name) + ' ' + optionPrices(m).map(o => fmtPrice(o.price)).join('/')).join(' · ') + '</div></div>').join('') +
      '<div><b>ท็อปปิ้ง</b><div class="small muted">' + esc(SHOP_TOPPINGS.replace(/:/g, ' +')) + '</div></div></div>' +
    '<div class="row" style="margin-top:16px;flex-wrap:wrap">' +
      '<button class="grow" id="imp-add"' + (fresh.length ? '' : ' disabled') + '>เพิ่มเฉพาะเมนูที่ยังไม่มี (' + fresh.length + ')</button>' +
      '<button class="btn-primary grow" id="imp-replace">แทนที่เมนูทั้งหมด</button></div>', { width: 560 });
  const go = async replace => {
    if (replace && S.menu.length && !confirm('ลบเมนูเดิม ' + S.menu.length + ' รายการ แล้วใส่เมนูจากป้ายร้าน?')) return;
    await run(async () => {
      if (replace) for (const m of S.menu) await store.deleteMenuItem(m.id);
      for (const m of (replace ? items : fresh)) await store.saveMenuItem(m);
      if (!S.settings.toppings || replace) await store.saveSettings({ toppings: SHOP_TOPPINGS });
    });
    closeModal(bg); toast('นำเข้าเมนูเรียบร้อย');
  };
  bg.querySelector('#imp-add').onclick = () => go(false);
  bg.querySelector('#imp-replace').onclick = () => go(true);
}
const TEMPS_FORM = ['ร้อน', 'เย็น', 'ปั่น', LARGE];
/** เพิ่ม/แก้ราคาแก้วใหญ่ทีเดียวทั้งหมวด (ค่าเริ่มต้น: หมวดกาแฟ 55 บาท, อเมริกาโน่ 50 บาท) */
function openLargeCup() {
  const cats = categories().slice(1);
  if (!cats.length) return toast('ยังไม่มีเมนู', true);
  let cat = cats.find(c => /กาแฟ|coffee/i.test(c)) || cats[0];
  const largeOf = m => optionPrices(m).find(o => o.name === LARGE);
  const bg = modal(head('ราคาแก้วใหญ่', 'ติ๊กเมนูที่มีแก้วใหญ่ แล้วใส่ราคาต่อแก้ว ราคาแก้วเดิมไม่เปลี่ยน') +
    '<div class="cat-pick" id="lc-cats">' + cats.map(c => '<span class="chip" data-c="' + esc(c) + '">' + esc(c) + '</span>').join('') + '</div><div id="lc-list"></div>' +
    '<button class="btn-primary btn-lg" style="width:100%;margin-top:14px" id="lc-save">บันทึก</button>', { sticky: true, width: 500 });
  const box = bg.querySelector('#lc-list');
  const draw = () => {
    bg.querySelectorAll('#lc-cats .chip').forEach(c => c.classList.toggle('active', c.dataset.c === cat));
    const list = S.menu.filter(m => m.category === cat), coffee = /กาแฟ|coffee/i.test(cat), has = list.some(largeOf);
    box.innerHTML = '<div class="price-rows lc-rows">' + list.map(m => { const l = largeOf(m), on = l || coffee && !has;
      const now = optionPrices(m).filter(o => o.name !== LARGE).map(o => o.name + ' ' + fmtPrice(o.price)).join(' · ') || fmtPrice(m.price);
      return '<label class="price-row iced' + (on ? ' on' : '') + '" data-id="' + esc(m.id) + '"><input type="checkbox"' + (on ? ' checked' : '') + '><span class="pn">' + esc(m.name) + '<small>' + esc(now) + '</small></span><span class="baht">฿</span><input type="number" min="1" step="1" value="' + (l ? l.price : /^(อเมริกาโน่|americano)$/i.test(m.name.trim()) ? 50 : 55) + '"' + (on ? '' : ' disabled') + '></label>'; }).join('') + '</div>';
    box.querySelectorAll('.price-row').forEach(r => { const [cb, inp] = r.querySelectorAll('input'); cb.onchange = () => { inp.disabled = !cb.checked; r.classList.toggle('on', cb.checked); }; });
  };
  bg.querySelectorAll('#lc-cats .chip').forEach(c => c.onclick = () => { cat = c.dataset.c; draw(); });
  bg.querySelector('#lc-save').onclick = async e => {
    const jobs = [];
    for (const r of box.querySelectorAll('.price-row')) {
      const m = S.menu.find(x => x.id === r.dataset.id), [cb, inp] = r.querySelectorAll('input'), v = r2(Number(inp.value)); if (!m) continue;
      const old = largeOf(m);
      if (cb.checked && !(v > 0)) return toast('ใส่ราคาแก้วใหญ่ของ ' + m.name, true);
      if (cb.checked ? old && old.price === v : !old) continue;
      const item = cleanMenu(m), rows = optionPrices(m).filter(o => o.name !== LARGE).map(o => ({ name: o.name, price: o.price }));
      if (!cb.checked && !rows.length) return toast(m.name + ' มีแต่แก้วใหญ่ ให้แก้ที่ฟอร์มเมนู', true);
      if (!rows.length) {   // เมนูราคาเดียว: ราคาเดิมกลายเป็น "แก้วปกติ"
        rows.push({ name: 'แก้วปกติ', price: Number(m.price) });
        item.channelPrices = Object.fromEntries(Object.entries(m.channelPrices || {}).map(([c, mp]) => [c, mp && mp['-'] != null ? { 'แก้วปกติ': mp['-'] } : mp || {}]));
      }
      if (cb.checked) rows.push({ name: LARGE, price: v });
      item.price = Math.min(...rows.map(x => x.price));
      item.options = rows.map(x => x.name + ':' + r2(x.price - item.price)).join(', ');
      jobs.push(item);
    }
    if (!jobs.length) { closeModal(bg); return toast('ไม่มีอะไรเปลี่ยน'); }
    e.currentTarget.disabled = true; const btn = e.currentTarget;
    try { await run(async () => { for (const j of jobs) await store.saveMenuItem(j); }); closeModal(bg); toast('บันทึกแก้วใหญ่แล้ว ' + jobs.length + ' เมนู'); } catch (err) { btn.disabled = false; }
  };
  draw();
}
function openMenuForm(id) {
  const m = S.menu.find(x => x.id === id) || { name: '', category: S.cat !== 'ทั้งหมด' ? S.cat : '', price: '', options: '', image: '', available: true, sort: S.menu.length + 1, addons: null };
  let image = m.image || '';
  const ops = optionPrices(m);
  const extra = ops.filter(o => !TEMPS_FORM.includes(o.name));
  const allTops = parseOptions(S.settings.toppings);
  const curTops = new Set(id ? toppingsOf(m).map(t => t.name) : []);   // เมนูใหม่: เริ่มจากไม่มีท็อปปิ้ง
  const bg = modal(head(id ? 'แก้ไขเมนู' : 'เพิ่มเมนูใหม่') +
    '<div class="mf-top"><div class="mf-img"><div id="mf-prev" class="mf-prev"></div>' +
      '<label class="upload-btn">' + ic('upload') + ' อัปโหลดรูป<input type="file" accept="image/*" id="mf-file" class="hidden"></label>' +
      '<button class="btn-ghost small" id="mf-rmimg" style="width:100%">ใช้ภาพวาด</button></div>' +
      '<div class="grow"><label>ชื่อเมนู *</label><input id="mf-name" value="' + esc(m.name) + '" placeholder="เช่น ลาเต้">' +
      '<label>หมวดหมู่</label><div class="cat-pick" id="mf-catpick">' + categories().slice(1).map(c => '<span class="chip" data-c="' + esc(c) + '">' + esc(c) + '</span>').join('') + '</div>' +
      '<input id="mf-cat" value="' + esc(m.category) + '" placeholder="หรือพิมพ์หมวดใหม่" style="margin-top:6px"></div></div>' +
    '<div class="mf-switches">' +
      '<label class="toggle big"><input type="checkbox" id="mf-temp-on"' + (ops.length ? ' checked' : '') + '><span></span><b>มีตัวเลือก ร้อน / เย็น / ปั่น / แก้วใหญ่</b><small>ปิด = ขายราคาเดียว เช่น น้ำเปล่า ขนม</small></label>' +
      '<label class="toggle big"><input type="checkbox" id="mf-sweet"' + (asksSweet(m) ? ' checked' : '') + '><span></span><b>ให้เลือกระดับความหวาน</b><small>ปิดสำหรับเมนูที่ไม่ต้องถามความหวาน</small></label>' +
      '<label class="toggle big"><input type="checkbox" id="mf-loy"' + (countsCup(m) ? ' checked' : '') + '><span></span><b>นับแก้วสะสม</b><small>ปิดสำหรับเมนูที่ไม่ร่วมโปรแก้วแถม เช่น น้ำเปล่า ขนม</small></label>' +
    '</div>' +
    '<div class="im-lbl" style="margin-top:14px" id="mf-price-lbl">ราคา</div>' +
    '<div class="price-rows">' + TEMPS_FORM.map(t => { const o = ops.find(x => x.name === t);
      return '<label class="price-row ' + TEMP_CLASS[t] + '"><input type="checkbox" data-t="' + t + '"' + (o ? ' checked' : '') + '><span class="pn">' + t + '</span><span class="baht">฿</span><input type="number" min="0" step="1" data-p="' + t + '" value="' + (o ? o.price : '') + '" placeholder="ราคา"></label>'; }).join('') +
      '<label class="price-row other" id="mf-single-row"><span class="pn">ราคาเดียว</span><span class="baht">฿</span><input type="number" min="0" step="1" id="mf-price" value="' + (ops.length ? '' : esc(m.price)) + '" placeholder="สำหรับเมนูที่ไม่มีร้อน/เย็น"></label>' +
    '</div>' +
    '<details class="adv" id="mf-adv"' + (extra.length ? ' open' : '') + '><summary>ตัวเลือกอื่น (ขั้นสูง)</summary><input id="mf-extra" value="' + esc(extra.map(o => o.name + ':' + o.price).join(', ')) + '" placeholder="เช่น แก้วใหญ่:60, แก้วเล็ก:45 (ราคาต่อแก้ว)"></details>' +
    (channels().some(isDelivery) ? '<div class="im-lbl" style="margin-top:16px">ราคาเดลิเวอรี่ <span class="muted">(เว้นว่าง = คำนวณอัตโนมัติจาก % ในหน้าตั้งค่า)</span></div><div id="mf-dl" class="dl-form"></div>' : '') +
    (allGroups().length ? '<div class="im-lbl" style="margin-top:14px">ตัวเลือกเพิ่มเติมให้ลูกค้าเลือก <span class="muted">(สร้าง/แก้ได้ที่ ตั้งค่า → ตัวเลือกเพิ่มเติม)</span></div><div class="tops compact" id="mf-groups">' +
      allGroups().map(g => '<button type="button" data-v="' + esc(g.id) + '" class="' + ((m.groups || []).includes(g.id) ? 'active' : '') + '"><span class="tick">' + ic('check') + '</span><span class="grow">' + esc(g.name) + '<small class="muted"> · ' + g.choices.map(c => esc(c.name)).slice(0, 3).join(', ') + (g.choices.length > 3 ? '…' : '') + '</small></span>' + (g.required ? '<span class="req">ต้องเลือก</span>' : '') + '</button>').join('') + '</div>' : '') +
    (allTops.length ? '<div class="im-lbl" style="margin-top:14px">ท็อปปิ้งที่เลือกได้</div><div class="tops compact" id="mf-tops">' + allTops.map(t => '<button type="button" data-v="' + esc(t.name) + '" class="' + (curTops.has(t.name) ? 'active' : '') + '"><span class="tick">' + ic('check') + '</span><span class="grow">' + esc(t.name) + '</span><b>+฿' + fmtPrice(t.add) + '</b></button>').join('') + '</div>' : '') +
    '<div class="row" style="margin-top:14px"><label class="toggle"><input type="checkbox" id="mf-av"' + (m.available !== false ? ' checked' : '') + '><span></span>เปิดขาย</label><span class="grow"></span>' +
      '<span class="small muted">ลำดับ</span><input id="mf-sort" type="number" value="' + esc(m.sort) + '" style="width:80px"></div>' +
    '<div class="row" style="margin-top:16px">' + (id ? '<button class="btn-bad" id="mf-del">' + ic('trash') + 'ลบเมนู</button>' : '') + '<button class="btn-primary btn-lg grow" id="mf-save">บันทึก</button></div>', { sticky: true, width: 560 });
  const $m = s => bg.querySelector(s);
  const dlDraft = JSON.parse(JSON.stringify(m.channelPrices || {}));
  /** แถวราคาหน้าร้านปัจจุบันในฟอร์ม → [{name, price}] ('-' = ราคาเดียว) */
  const tempOn = () => $m('#mf-temp-on').checked;
  const formRows = () => {
    if (!tempOn()) return [{ name: '', price: Number($m('#mf-price').value) || 0 }];
    const rows = TEMPS_FORM.filter(t => $m('[data-t="' + t + '"]').checked).map(t => ({ name: t, price: Number($m('[data-p="' + t + '"]').value) || 0 }));
    parseOptions($m('#mf-extra').value).forEach(o => rows.push({ name: o.name, price: o.add }));
    return rows.length ? rows : [{ name: '', price: Number($m('#mf-price').value) || 0 }];
  };
  const renderDl = () => {
    const box = $m('#mf-dl'); if (!box) return;
    const rows = formRows();
    box.innerHTML = channels().filter(isDelivery).map(c => '<div class="dl-row" style="--ch:' + esc(c.color) + '"><span class="dl-name">' + ic('bike') + esc(c.name) + '<small>+' + (Number(c.markup) || 0) + '%</small></span>' +
      rows.map(r => { const k = optKey(r.name), auto = roundUp(r.price * (1 + (Number(c.markup) || 0) / 100), Number(c.round) || 1), v = (dlDraft[c.key] || {})[k];
        return '<label class="dl-cell ' + (TEMP_CLASS[r.name] || 'other') + '"><span>' + esc(r.name || 'ราคา') + '</span><input type="number" min="0" step="1" data-ch="' + esc(c.key) + '" data-k="' + esc(k) + '" value="' + (v != null && v !== '' ? v : '') + '" placeholder="' + (r.price ? auto : '') + '"></label>'; }).join('') + '</div>').join('');
    box.querySelectorAll('input').forEach(inp => inp.oninput = () => { const c = inp.dataset.ch, k = inp.dataset.k; dlDraft[c] = dlDraft[c] || {}; if (inp.value === '') delete dlDraft[c][k]; else dlDraft[c][k] = Number(inp.value); });
  };
  const draft = () => ({ name: $m('#mf-name').value || 'เมนู', category: $m('#mf-cat').value, options: TEMPS_FORM.filter(t => $m('[data-t="' + t + '"]').checked).join(',') });
  const prev = () => { $m('#mf-prev').innerHTML = image ? '<img src="' + esc(image) + '" referrerpolicy="no-referrer">' : drinkArt(draft()); $m('#mf-prev').style.background = image ? 'var(--cream)' : artBg(draft()); };
  const sync = () => {
    const on = tempOn();
    const any = on && (TEMPS_FORM.some(t => $m('[data-t="' + t + '"]').checked) || $m('#mf-extra').value.trim());
    $m('#mf-single-row').classList.toggle('hidden', !!any);
    TEMPS_FORM.forEach(t => $m('[data-t="' + t + '"]').closest('.price-row').classList.toggle('hidden', !on));
    $m('#mf-adv').classList.toggle('hidden', !on);
    $m('#mf-price-lbl').innerHTML = on ? 'ราคา <span class="muted">(ติ๊กแบบที่ขาย แล้วใส่ราคาต่อแก้ว)</span>' : 'ราคา';
    TEMPS_FORM.forEach(t => { const on = $m('[data-t="' + t + '"]').checked; $m('[data-p="' + t + '"]').disabled = !on; $m('[data-t="' + t + '"]').closest('.price-row').classList.toggle('on', on); });
    $$('#mf-catpick .chip').forEach(c => c.classList.toggle('active', c.dataset.c === $m('#mf-cat').value.trim()));
    prev(); renderDl();
  };
  bg.querySelectorAll('[data-p], #mf-price').forEach(i => i.addEventListener('input', renderDl));
  bg.querySelectorAll('[data-t]').forEach(cb => cb.onchange = () => { if (cb.checked && !$m('[data-p="' + cb.dataset.t + '"]').value) { const first = TEMPS_FORM.map(t => $m('[data-p="' + t + '"]').value).find(Boolean); $m('[data-p="' + cb.dataset.t + '"]').value = first || ''; } sync(); });
  $$('#mf-catpick .chip').forEach(c => c.onclick = () => { $m('#mf-cat').value = c.dataset.c; sync(); });
  bg.querySelectorAll('#mf-tops button, #mf-groups button').forEach(b => b.onclick = () => b.classList.toggle('active'));
  $m('#mf-temp-on').onchange = () => {
    // ปิดร้อน/เย็น → ย้ายราคาแรกที่มีไปเป็นราคาเดียว
    if (!tempOn() && !$m('#mf-price').value) { const first = TEMPS_FORM.filter(t => $m('[data-t="' + t + '"]').checked).map(t => $m('[data-p="' + t + '"]').value).find(Boolean); if (first) $m('#mf-price').value = first; }
    if (tempOn() && !TEMPS_FORM.some(t => $m('[data-t="' + t + '"]').checked)) { $m('[data-t="เย็น"]').checked = true; if (!$m('[data-p="เย็น"]').value) $m('[data-p="เย็น"]').value = $m('#mf-price').value; }
    sync();
  };
  ['#mf-name', '#mf-cat', '#mf-extra'].forEach(s => $m(s).addEventListener('input', sync));
  $m('#mf-rmimg').onclick = () => { image = ''; prev(); };
  if ($m('#mf-del')) $m('#mf-del').onclick = async () => { if (!confirm('ลบเมนู "' + m.name + '" ?')) return; await run(() => store.deleteMenuItem(id)); closeModal(bg); toast('ลบเมนูแล้ว'); };
  $m('#mf-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { image = await run(() => resizeImage(f, 480, 'image/webp', 0.8)); prev(); } catch (err) {} };
  $m('#mf-save').onclick = async () => {
    const name = $m('#mf-name').value.trim();
    if (!name) return toast('กรุณาใส่ชื่อเมนู', true);
    // แปลงราคาต่อแก้ว → ราคาฐาน + ส่วนเพิ่ม
    const rows = tempOn() ? TEMPS_FORM.filter(t => $m('[data-t="' + t + '"]').checked).map(t => ({ name: t, price: Number($m('[data-p="' + t + '"]').value) })) : [];
    if (tempOn()) parseOptions($m('#mf-extra').value).forEach(o => rows.push({ name: o.name, price: o.add }));
    let price, options = '';
    if (rows.length) {
      if (rows.some(r => !(r.price > 0))) return toast('ใส่ราคาให้ครบทุกแบบที่ติ๊ก', true);
      price = Math.min(...rows.map(r => r.price));
      options = rows.map(r => r.name + ':' + r2(r.price - price)).join(', ');
    } else {
      price = Number($m('#mf-price').value);
      if ($m('#mf-price').value === '' || !(price >= 0)) return toast('กรุณาใส่ราคา', true);
    }
    const keys = formRows().map(r => optKey(r.name));
    const channelPrices = {};
    Object.entries(dlDraft).forEach(([c, mp]) => { const keep = Object.fromEntries(Object.entries(mp || {}).filter(([k, v]) => keys.includes(k) && v !== '' && Number(v) >= 0)); if (Object.keys(keep).length) channelPrices[c] = keep; });
    const item = { name, category: $m('#mf-cat').value.trim() || 'อื่นๆ', price, options, image, channelPrices,
      askSweet: $m('#mf-sweet').checked, loyalty: $m('#mf-loy').checked, groups: [...bg.querySelectorAll('#mf-groups button.active')].map(b => b.dataset.v),
      addons: allTops.length ? [...bg.querySelectorAll('#mf-tops button.active')].map(b => b.dataset.v).join(', ') : (m.addons == null ? null : m.addons),
      available: $m('#mf-av').checked, sort: Number($m('#mf-sort').value) || 0 };
    if (id) item.id = id;
    await run(() => store.saveMenuItem(item));
    closeModal(bg); toast('บันทึกเมนูแล้ว');
  };
  sync();
}
/** ย่อรูปเป็น data URL (เก็บใน Firestore ได้โดยไม่ต้องใช้ Firebase Storage) */
function resizeImage(file, max, type = 'image/webp', q = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let out = c.toDataURL(type, q);
      if (!out.startsWith('data:' + type)) out = c.toDataURL('image/jpeg', q);
      if (out.length > 700000) return reject(new Error('รูปใหญ่เกินไป'));
      resolve(out);
    };
    img.onerror = () => reject(new Error('อ่านไฟล์รูปไม่ได้'));
    img.src = url;
  });
}

/* =========================================================
 *  STAFF: SETTINGS + QR รับเงิน
 * ========================================================= */
const SETTING_FIELDS = [
  ['shopName', 'ชื่อร้าน'], ['phone', 'เบอร์โทรร้าน'], ['address', 'ที่อยู่'], ['taxId', 'เลขผู้เสียภาษี'],
  ['promptpayId', 'PromptPay (เบอร์มือถือ / เลขบัตร ปชช.)'], ['promptpayName', 'ชื่อบัญชี PromptPay'],
  ['vatPercent', 'VAT % (ราคารวม VAT แล้ว, 0 = ไม่แสดง)', 'number'], ['servicePercent', 'Service charge %', 'number'], ['staffDiscount', 'ส่วนลดพนักงาน (บาท/บิล · 0 = ปิดปุ่ม)', 'number'],
  ['paperWidth', 'ขนาดกระดาษใบเสร็จ', 'select', { 58: '58 มม.', 80: '80 มม.' }], ['receiptFooter', 'ข้อความท้ายใบเสร็จ'],
  ['sweetLevels', 'ระดับความหวาน (คั่นด้วย ,)'], ['toppings', 'ท็อปปิ้ง (ชื่อ:ราคา คั่นด้วย ,)'], ['logoUrl', 'ลิงก์โลโก้ (เว้นว่าง = โลโก้ Dee Alert)'],
  ['receiptLogo', 'โลโก้บนใบเสร็จ', 'select', { on: 'แสดง', off: 'ไม่แสดง' }],
  ['pickupOn', 'รับออเดอร์ "มารับเอง" ผ่าน QR', 'select', { on: 'เปิดรับ', off: 'ปิดชั่วคราว' }], ['pickupPrep', 'เวลาเตรียมโดยประมาณ (นาที)', 'number'],
  ['loyaltyOn', 'สะสมแก้วด้วยเบอร์โทร', 'select', { on: 'เปิด', off: 'ปิด' }], ['loyaltyGoal', 'ซื้อครบกี่แก้ว แถม 1 แก้ว', 'number'], ['cardFreeOn', 'ปุ่มแก้วแถม (บัตรสะสมกระดาษ)', 'select', { on: 'แสดง', off: 'ซ่อน' }]
];
function renderSettings() {
  $('#set-form').innerHTML = SETTING_FIELDS.map(([k, t, type, opts]) => {
    const v = S.settings[k] == null ? '' : String(S.settings[k]);
    if (type === 'select') return '<div><label>' + t + '</label><select id="st-' + k + '">' + Object.entries(opts).map(([o, l]) => '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>';
    return '<div><label>' + t + '</label><input id="st-' + k + '" type="' + (type || 'text') + '" value="' + esc(v) + '"></div>';
  }).join('');
  $('#cust-url').value = APP_URL + '?mode=customer&table=1';
  if ($('#pickup-url')) $('#pickup-url').value = PICKUP_URL();
  $('#auto-print').checked = loadLocal('autoPrint', false); $('#auto-print').onchange = e => saveLocal('autoPrint', e.target.checked);
  $('#sound-on').checked = loadLocal('sound', true); $('#sound-on').onchange = e => saveLocal('sound', e.target.checked);
  $('#wake-row').classList.toggle('hidden', !('wakeLock' in navigator));
  $('#wake-on').checked = loadLocal('wake', false); $('#wake-on').onchange = e => { saveLocal('wake', e.target.checked); applyWake(); toast(e.target.checked ? 'หน้าจอจะไม่ดับระหว่างเปิดระบบ' : 'ปิดการกันหน้าจอดับแล้ว'); };
  updateInstallUI(); updateFsUI();
  $('#popup-on').checked = loadLocal('popupOn', true); $('#popup-on').onchange = e => saveLocal('popupOn', e.target.checked);
  $('#sys-notif').checked = loadLocal('sysNotif', false) && 'Notification' in window && Notification.permission === 'granted'; $('#sys-notif').onchange = e => enableSysNotif(e.target.checked);
  $('#late-min').value = String(loadLocal('lateMin', 10)); $('#late-min').onchange = e => saveLocal('lateMin', Number(e.target.value));
  $('#auto-lock').value = String(loadLocal('autoLock', 15)); $('#auto-lock').onchange = e => { saveLocal('autoLock', Number(e.target.value)); armAutoLock(); };
  $('#demo-panel').classList.toggle('hidden', store.mode !== 'demo');
  renderPayQrPanel();
  renderChannelsPanel();
  renderGroupsPanel();
}
/* ---- ตัวเลือกเพิ่มเติม (กลุ่มตัวเลือกที่ร้านสร้างเอง) ---- */
let grpDraft = null;
const GROUP_TEMPLATES = [
  { name: 'ขนาดแก้ว', multi: false, required: true, choices: [{ name: 'แก้วปกติ', add: 0 }, { name: 'แก้วใหญ่', add: 10 }] },
  { name: 'เปลี่ยนนม', multi: false, required: false, choices: [{ name: 'นมโอ๊ต', add: 15 }, { name: 'นมอัลมอนด์', add: 15 }] },
  { name: 'ระดับน้ำแข็ง', multi: false, required: false, choices: [{ name: 'น้ำแข็งน้อย', add: 0 }, { name: 'แยกน้ำแข็ง', add: 0 }, { name: 'ไม่ใส่น้ำแข็ง', add: 0 }] },
  { name: 'ตัวเลือกใหม่', multi: false, required: false, choices: [{ name: '', add: 0 }] }
];
function renderGroupsPanel() {
  grpDraft = grpDraft || JSON.parse(JSON.stringify(allGroups()));
  const saved = new Set(allGroups().map(g => g.id));
  const cats = categories().slice(1);
  const usage = g => S.menu.filter(m => (m.groups || []).includes(g.id));
  $('#groups-panel').innerHTML = (grpDraft.length ? '<div class="grp-edit">' + grpDraft.map((g, i) => {
    const used = usage(g);
    return '<div class="grp-card">' +
      '<div class="grp-h"><input class="grp-nm" data-gi="' + i + '" data-f="name" value="' + esc(g.name) + '" placeholder="ชื่อกลุ่ม เช่น ขนาดแก้ว"><button class="btn-ghost btn-icon" data-gdel="' + i + '" title="ลบกลุ่ม">' + ic('trash') + '</button></div>' +
      '<div class="grp-flags"><label class="toggle"><input type="checkbox" data-gi="' + i + '" data-f="multi"' + (g.multi ? ' checked' : '') + '><span></span>เลือกได้หลายอย่าง</label>' +
        '<label class="toggle"><input type="checkbox" data-gi="' + i + '" data-f="required"' + (g.required ? ' checked' : '') + '><span></span>ลูกค้าต้องเลือก</label></div>' +
      '<div class="grp-choices">' + g.choices.map((c, j) => '<div class="grp-choice"><input data-gi="' + i + '" data-ci="' + j + '" data-cf="name" value="' + esc(c.name) + '" placeholder="ชื่อตัวเลือก"><span class="inp-suf"><i class="pre">+฿</i><input type="number" min="0" step="1" data-gi="' + i + '" data-ci="' + j + '" data-cf="add" value="' + (Number(c.add) || 0) + '"></span><button class="btn-ghost btn-icon" data-cdel="' + i + ':' + j + '" title="ลบตัวเลือก">' + ic('x') + '</button></div>').join('') +
        '<button class="btn-ghost small" data-cadd="' + i + '">' + ic('plus') + 'เพิ่มตัวเลือก</button></div>' +
      '<div class="grp-use"><span class="small muted">ใช้กับเมนู ' + used.length + ' รายการ · แตะหมวดเพื่อเปิด/ปิดทั้งหมวด</span><div class="grp-cats">' +
        (saved.has(g.id) ? cats.map(c => { const inCat = S.menu.filter(m => m.category === c), n = inCat.filter(m => (m.groups || []).includes(g.id)).length;
          return '<button class="chip cat-chip cat-' + catIdx(c) + (n === inCat.length && n ? ' active' : '') + (n && n < inCat.length ? ' partial' : '') + '" data-gapply="' + i + '" data-cat="' + esc(c) + '"><i class="dot"></i>' + esc(c) + ' <span class="cnt">' + n + '/' + inCat.length + '</span></button>'; }).join('')
          : '<span class="small" style="color:var(--warn)">กด "บันทึกตัวเลือก" ก่อน แล้วจึงเลือกหมวดเมนูได้</span>') + '</div></div>' +
    '</div>'; }).join('') + '</div>' : '<div class="empty small">ยังไม่มีตัวเลือกเพิ่มเติม</div>') +
    '<div class="row" style="margin-top:12px;flex-wrap:wrap;gap:6px"><span class="small muted">เพิ่มกลุ่ม:</span>' + GROUP_TEMPLATES.map((t, k) => '<button class="small" data-gadd="' + k + '">' + ic('plus') + esc(t.name === 'ตัวเลือกใหม่' ? 'สร้างเอง' : t.name) + '</button>').join('') +
    '<span class="grow"></span><button class="btn-primary" id="grp-save">บันทึกตัวเลือก</button></div>';
  const P = $('#groups-panel');
  P.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', () => { const g = grpDraft[Number(inp.dataset.gi)]; g[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value; }));
  P.querySelectorAll('[data-cf]').forEach(inp => inp.addEventListener('input', () => { const c = grpDraft[Number(inp.dataset.gi)].choices[Number(inp.dataset.ci)]; c[inp.dataset.cf] = inp.dataset.cf === 'add' ? (Number(inp.value) || 0) : inp.value; }));
  P.querySelectorAll('[data-gdel]').forEach(b => b.onclick = () => { const g = grpDraft[Number(b.dataset.gdel)]; if (usage(g).length && !confirm('กลุ่ม "' + g.name + '" ใช้อยู่กับ ' + usage(g).length + ' เมนู ลบเลยไหม?')) return; grpDraft.splice(Number(b.dataset.gdel), 1); renderGroupsPanel(); });
  P.querySelectorAll('[data-cadd]').forEach(b => b.onclick = () => { grpDraft[Number(b.dataset.cadd)].choices.push({ name: '', add: 0 }); renderGroupsPanel(); P.querySelectorAll('[data-gi="' + b.dataset.cadd + '"][data-cf="name"]').forEach((x, k, a) => k === a.length - 1 && x.focus()); });
  P.querySelectorAll('[data-cdel]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.cdel.split(':').map(Number); grpDraft[i].choices.splice(j, 1); renderGroupsPanel(); });
  P.querySelectorAll('[data-gadd]').forEach(b => b.onclick = () => { const t = JSON.parse(JSON.stringify(GROUP_TEMPLATES[Number(b.dataset.gadd)])); grpDraft.push({ id: 'g' + Date.now().toString(36), ...t }); renderGroupsPanel(); });
  P.querySelectorAll('[data-gapply]').forEach(b => b.onclick = async () => {
    const g = grpDraft[Number(b.dataset.gapply)], cat = b.dataset.cat;
    const inCat = S.menu.filter(m => m.category === cat), allOn = inCat.every(m => (m.groups || []).includes(g.id));
    await run(async () => { for (const m of inCat) { const gs = new Set(m.groups || []); allOn ? gs.delete(g.id) : gs.add(g.id); await store.saveMenuItem({ ...cleanMenu(m), groups: [...gs] }); } });
    toast((allOn ? 'นำ "' : 'ใช้ "') + g.name + (allOn ? '" ออกจาก' : '" กับ') + 'หมวด ' + cat + ' แล้ว');
    setTimeout(renderGroupsPanel, 150);
  });
  $('#grp-save').onclick = async () => {
    const clean = grpDraft.map(g => ({ id: g.id, name: String(g.name || '').trim(), multi: !!g.multi, required: !!g.required, choices: g.choices.map(c => ({ name: String(c.name || '').trim(), add: Number(c.add) || 0 })).filter(c => c.name) }));
    const bad = clean.find(g => !g.name || !g.choices.length);
    if (bad) return toast(!bad.name ? 'ใส่ชื่อกลุ่มตัวเลือกให้ครบ' : 'กลุ่ม "' + bad.name + '" ยังไม่มีตัวเลือก', true);
    const dup = clean.find(g => new Set(g.choices.map(c => c.name)).size !== g.choices.length);
    if (dup) return toast('กลุ่ม "' + dup.name + '" มีชื่อตัวเลือกซ้ำกัน', true);
    await run(() => store.saveSettings({ optionGroups: clean }));
    grpDraft = null; toast('บันทึกตัวเลือกแล้ว'); setTimeout(renderGroupsPanel, 100);
  };
}
/* ---- ตั้งค่าช่องทางเดลิเวอรี่ ---- */
let chDraft = null;
function renderChannelsPanel() {
  chDraft = chDraft || JSON.parse(JSON.stringify(allChannels()));
  const sample = S.menu.filter(m => m.available !== false).slice(0, 4);
  $('#channels-panel').innerHTML = '<div class="ch-edit">' + chDraft.map((c, i) =>
    '<div class="ch-card' + (c.enabled === false ? ' off' : '') + '" style="--ch:' + esc(c.color || '#666') + '">' +
      '<div class="ch-card-h"><label class="toggle"><input type="checkbox" data-i="' + i + '" data-f="enabled"' + (c.enabled !== false ? ' checked' : '') + '><span></span></label>' +
        '<input class="ch-nm" data-i="' + i + '" data-f="name" value="' + esc(c.name) + '"><input type="color" data-i="' + i + '" data-f="color" value="' + esc(c.color || '#666666') + '" title="สีป้าย">' +
        (['grab', 'lineman'].includes(c.key) ? '' : '<button class="btn-ghost btn-icon" data-del="' + i + '" title="ลบช่องทาง">' + ic('trash') + '</button>') + '</div>' +
      '<div class="ch-fields">' +
        '<label>บวกราคา<span class="inp-suf"><input type="number" min="0" max="200" step="1" data-i="' + i + '" data-f="markup" value="' + (Number(c.markup) || 0) + '"><i>%</i></span></label>' +
        '<label>ปัดขึ้นทีละ<select data-i="' + i + '" data-f="round">' + [1, 5, 10].map(r => '<option value="' + r + '"' + (Number(c.round) === r ? ' selected' : '') + '>' + r + ' บาท</option>').join('') + '</select></label>' +
        '<label>GP ที่แอปหัก<span class="inp-suf"><input type="number" min="0" max="100" step="0.5" data-i="' + i + '" data-f="gp" value="' + (Number(c.gp) || 0) + '"><i>%</i></span></label>' +
      '</div>' +
      (parseOptions(S.settings.toppings).length ? '<div class="ch-tops"><div class="ch-tops-h">ราคาท็อปปิ้งใน ' + esc(c.name) + ' <span class="muted">(เว้นว่าง = อัตโนมัติ)</span></div>' +
        parseOptions(S.settings.toppings).map(t => { const v = (c.toppingPrices || {})[t.name];
          return '<label class="ch-top"><span>' + esc(t.name) + '<small>หน้าร้าน +' + fmtPrice(t.add) + '</small></span><span class="inp-suf"><i class="pre">+฿</i><input type="number" min="0" step="1" data-i="' + i + '" data-top="' + esc(t.name) + '" value="' + (v != null && v !== '' ? v : '') + '" placeholder="' + autoAddonPrice(t.add, c) + '"></span></label>'; }).join('') + '</div>' : '') +
      (sample.length ? '<div class="ch-prev">' + sample.map(m => '<span>' + esc(m.name) + ' <b>' + (optionPrices(m).length ? optionPrices(m).map(o => fmtPrice(o.price) + '→' + fmtPrice(channelPrice(m, o.name, c))).join(' / ') : fmtPrice(m.price) + '→' + fmtPrice(channelPrice(m, '', c))) + '</b></span>').join('') + '</div>' : '') +
    '</div>').join('') + '</div>' +
    '<div class="row" style="margin-top:12px;flex-wrap:wrap"><button id="ch-add">' + ic('plus') + 'เพิ่มช่องทาง (เช่น ShopeeFood, Robinhood)</button><span class="grow"></span><button class="btn-primary" id="ch-save">บันทึกราคาเดลิเวอรี่</button></div>';
  $$('#channels-panel [data-f]').forEach(inp => inp.addEventListener(inp.type === 'checkbox' || inp.tagName === 'SELECT' || inp.type === 'color' ? 'change' : 'input', () => {
    const c = chDraft[Number(inp.dataset.i)], f = inp.dataset.f;
    c[f] = inp.type === 'checkbox' ? inp.checked : ['markup', 'round', 'gp'].includes(f) ? Number(inp.value) || 0 : inp.value;
    if (f !== 'name') renderChannelsPanel();
  }));
  $$('#channels-panel [data-top]').forEach(inp => inp.addEventListener('input', () => {
    const c = chDraft[Number(inp.dataset.i)];
    c.toppingPrices = { ...(c.toppingPrices || {}) };
    if (inp.value === '') delete c.toppingPrices[inp.dataset.top]; else c.toppingPrices[inp.dataset.top] = Number(inp.value);
  }));
  $$('#channels-panel [data-del]').forEach(b => b.onclick = () => { chDraft.splice(Number(b.dataset.del), 1); renderChannelsPanel(); });
  $('#ch-add').onclick = () => { chDraft.push({ key: 'ch' + Date.now().toString(36), name: 'ช่องทางใหม่', enabled: true, markup: 25, round: 5, gp: 25, color: '#ee4d2d' }); renderChannelsPanel(); };
  $('#ch-save').onclick = async () => {
    if (chDraft.some(c => !String(c.name).trim())) return toast('ใส่ชื่อช่องทางให้ครบ', true);
    await run(() => store.saveSettings({ channels: chDraft.map(c => ({ ...c, name: String(c.name).trim() })) }));
    chDraft = null; toast('บันทึกราคาเดลิเวอรี่แล้ว'); renderChannelsPanel();
  };
}
async function saveSettingsForm() {
  const obj = {}; SETTING_FIELDS.forEach(([k]) => obj[k] = $('#st-' + k).value.trim());
  await run(() => store.saveSettings(obj)); toast('บันทึกการตั้งค่าแล้ว');
}

/* ---- QR รับเงิน: อัปโหลดรูป → อ่าน QR (jsQR) → ใส่ยอดเงินอัตโนมัติ ---- */
let qrDraft = null;
function renderPayQrPanel() {
  const s = S.settings;
  const d = qrDraft || { image: s.payQrImage, payload: s.payQrPayload, label: s.payQrLabel, mode: s.payQrMode || 'promptpay' };
  const info = d.payload ? emvInfo(d.payload) : null;
  const can = { 'promptpay': !!s.promptpayId, 'image-amount': !!(info && info.valid), 'image': !!d.image };
  const opt = (v, t, sub) => '<label class="radio' + (can[v] ? '' : ' disabled') + '"><input type="radio" name="pqm" value="' + v + '"' + (d.mode === v ? ' checked' : '') + (can[v] ? '' : ' disabled') + '><span><b>' + t + '</b><br><span class="muted small">' + sub + '</span></span></label>';
  const testQr = (() => { const keep = S.settings; S.settings = { ...s, payQrMode: d.mode, payQrImage: d.image, payQrPayload: d.payload, payQrLabel: d.label }; const h = payQrBox(1); S.settings = keep; return h; })();
  $('#payqr-panel').innerHTML =
    '<div class="payqr">' +
      '<div class="grow">' +
        opt('promptpay', 'สร้างจากเบอร์ PromptPay', s.promptpayId ? 'ใส่ยอดเงินให้อัตโนมัติ · ' + esc(maskId(s.promptpayId)) : 'ยังไม่ได้ใส่เบอร์ PromptPay ด้านบน') +
        opt('image-amount', 'ใช้ QR ของร้าน + ใส่ยอดเงินอัตโนมัติ', info && info.valid ? 'อ่าน QR ได้: ' + esc(info.kind) + (info.name ? ' · ' + esc(info.name) : '') : 'อัปโหลดรูป QR ที่อ่านได้ก่อน') +
        opt('image', 'แสดงรูป QR ตามต้นฉบับ', d.image ? 'ลูกค้าต้องกรอกยอดเงินเอง' : 'อัปโหลดรูป QR ก่อน') +
        '<div class="row" style="margin-top:12px;flex-wrap:wrap">' +
          '<label class="upload-btn" style="width:auto;margin:0;padding:9px 14px">' + ic('upload') + ' อัปโหลดรูป QR รับเงิน<input type="file" accept="image/*" id="pq-file" class="hidden"></label>' +
          (d.image ? '<button class="btn-ghost" id="pq-clear">ลบรูป</button>' : '') +
          '<input id="pq-label" placeholder="ชื่อที่แสดง เช่น K SHOP / แม่มณี" value="' + esc(d.label || '') + '" style="max-width:240px">' +
        '</div>' +
        '<div id="pq-status" class="small" style="margin-top:8px">' + (d.image && !(info && info.valid) ? '<span style="color:var(--warn)">อ่าน QR จากรูปนี้ไม่ได้ จะแสดงรูปตามต้นฉบับแทน</span>' : '') + '</div>' +
        '<div class="row" style="margin-top:14px"><button class="btn-primary" id="pq-save">บันทึก QR รับเงิน</button>' + (qrDraft ? '<span class="small muted">ยังไม่ได้บันทึก</span>' : '') + '</div>' +
      '</div>' +
      '<div class="payqr-prev"><div class="small muted" style="text-align:center;margin-bottom:6px">ตัวอย่าง (ยอด ฿1.00)</div>' + testQr + '</div>' +
    '</div>';
  $$('#payqr-panel input[name=pqm]').forEach(r => r.onchange = () => { qrDraft = { ...d, mode: r.value }; renderPayQrPanel(); });
  $('#pq-label').oninput = e => { d.label = e.target.value; qrDraft = { ...d }; };
  $('#pq-clear') && ($('#pq-clear').onclick = () => { qrDraft = { ...d, image: '', payload: '', mode: s.promptpayId ? 'promptpay' : 'image' }; renderPayQrPanel(); });
  $('#pq-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const [payload, image] = await run(async () => [await decodeQrFile(f), await resizeImage(f, 640, 'image/webp', 0.92)]);
      const inf = payload ? emvInfo(payload) : null;
      qrDraft = { ...d, image, payload: inf && inf.valid ? payload : '', mode: inf && inf.valid ? 'image-amount' : 'image', label: d.label || (inf && inf.valid ? (inf.name || inf.kind) : '') };
      renderPayQrPanel();
      toast(inf && inf.valid ? 'อ่าน QR สำเร็จ: ' + inf.kind : payload ? 'QR นี้ไม่ใช่ QR ชำระเงินมาตรฐาน' : 'อ่าน QR จากรูปไม่ได้', !(inf && inf.valid));
    } catch (err) {}
  };
  $('#pq-save').onclick = async () => {
    const mode = (document.querySelector('#payqr-panel input[name=pqm]:checked') || {}).value || d.mode;
    await run(() => store.saveSettings({ payQrMode: mode, payQrImage: d.image || '', payQrPayload: d.payload || '', payQrLabel: (d.label || '').trim() }));
    qrDraft = null; toast('บันทึก QR รับเงินแล้ว'); renderPayQrPanel();
  };
}
/** อ่านข้อความจาก QR ในรูป (ลองหลายขนาด เพื่อให้อ่านรูปถ่าย/สกรีนช็อตได้) */
function decodeQrFile(file) {
  return new Promise((resolve, reject) => {
    if (!window.jsQR) return reject(new Error('โหลดตัวอ่าน QR ไม่สำเร็จ ลองรีเฟรชหน้า'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      for (const size of [1200, 800, 500, 1800]) {
        const k = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        const r = window.jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
        if (r && r.data) return resolve(r.data.trim());
      }
      resolve('');
    };
    img.onerror = () => reject(new Error('อ่านไฟล์รูปไม่ได้'));
    img.src = url;
  });
}
function printTableQrs() {
  const n = Math.max(1, Math.min(60, parseInt($('#tbl-count').value) || 1));
  let html = '<div class="table-qrs">';
  for (let i = 1; i <= n; i++) html += '<div class="tq"><img class="tl" src="' + logoSrc() + '"><img class="q" src="' + qrDataUrl(APP_URL + '?mode=customer&table=' + i, 400) + '"><div class="t">โต๊ะ ' + i + '</div><div class="s">Scan to order · สแกนเพื่อสั่ง</div></div>';
  html += '</div>';
  const bg = modal(head('QR โต๊ะ 1–' + n) + '<div class="preview" style="max-height:60vh">' + html + '</div><button class="btn-primary btn-lg" style="width:100%" id="tq-print">' + ic('print') + 'พิมพ์ (A4)</button>', { width: 760 });
  bg.querySelector('#tq-print').onclick = () => doPrint(html, 'A4');
}
const PICKUP_URL = () => APP_URL + '?mode=customer&pickup=1';
function printPickupQr() {
  const html = '<div class="pickup-poster"><img class="pl" src="' + logoSrc() + '"><div class="ps">' + esc(S.settings.shopName || 'Dee Alert') + '</div>' +
    '<h1>สั่งล่วงหน้า<br>มารับเองที่ร้าน</h1><div class="pe">ORDER AHEAD · PICK UP</div>' +
    '<img class="q" src="' + qrDataUrl(PICKUP_URL(), 600) + '">' +
    '<ol><li><b>1</b>สแกน QR เลือกเมนู</li><li><b>2</b>ใส่ชื่อ + เบอร์โทร</li><li><b>3</b>รอแจ้งเตือน แล้วมารับที่เคาน์เตอร์</li></ol></div>';
  const bg = modal(head('QR สั่งล่วงหน้า · มารับเอง') + '<div class="preview" style="max-height:60vh">' + html + '</div><button class="btn-primary btn-lg" style="width:100%" id="pp-print">' + ic('print') + 'พิมพ์โปสเตอร์ (A4)</button>', { width: 560 });
  bg.querySelector('#pp-print').onclick = () => doPrint(html, 'A4');
}
function seedDemo() { if (store.seedDemo) { store.seedDemo(30); S.report = null; toast('สร้างยอดขายตัวอย่างแล้ว ดูได้ที่แท็บ วิเคราะห์'); } }
function resetDemo() { if (store.resetDemo && confirm('ล้างข้อมูลทดลองทั้งหมด?')) { store.resetDemo(); S.report = null; toast('ล้างข้อมูลแล้ว'); } }

/* =========================================================
 *  STAFF: ANALYTICS
 * ========================================================= */
let range = 6;
$$('#page-report [data-range]').forEach(c => c.onclick = () => { range = Number(c.dataset.range); setRangeInputs(); loadReport(); });
function setRangeInputs() {
  $$('#page-report [data-range]').forEach(c => c.classList.toggle('active', Number(c.dataset.range) === range));
  $('#rep-to').value = dayKey(); $('#rep-from').value = addDays(dayKey(), -range);
}
setRangeInputs();
['#rep-from', '#rep-to'].forEach(s => $(s).addEventListener('change', () => { range = -1; $$('#page-report [data-range]').forEach(c => c.classList.remove('active')); }));
async function loadReport() {
  const from = $('#rep-from').value, to = $('#rep-to').value;
  if (!from || !to || from > to) return toast('ช่วงวันที่ไม่ถูกต้อง', true);
  const orders = await run(() => store.getOrdersRange(from, to));
  S.reportOrders = orders; S.report = analyze(orders, { regularMin: Number(loadLocal('regularMin', 3)), bigOrderMin: 3 });
  renderReport();
}
function toggleExport(e) { e.stopPropagation(); $('#export-menu').classList.toggle('hidden'); }
document.addEventListener('click', () => $('#export-menu')?.classList.add('hidden'));
function exportCSV(kind) {
  if (!S.reportOrders.length) return toast('ไม่มีข้อมูลในช่วงนี้', true);
  const blob = new Blob([toCSV(S.reportOrders.filter(o => o.status !== 'cancelled'), kind)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'deealert-' + kind + '-' + $('#rep-from').value + '_' + $('#rep-to').value + '.csv';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

const TEMP_KEYS = ['iced', 'hot', 'blended'];
const hrLabel = h => String(h).padStart(2, '0') + ':00';
function tempBar(t, opts = {}) {
  if (!t.drinks) return '<div class="tbar empty-bar"><span class="muted small">ไม่มีข้อมูลเครื่องดื่ม</span></div>';
  return '<div class="tbar' + (opts.thin ? ' thin' : '') + '">' + TEMP_KEYS.filter(k => t[k]).map(k =>
    '<span class="seg t-' + k + '" style="flex:' + t[k] + '" data-tip="' + TEMP_LABEL[k] + ' · ' + t.pct[k] + '% (' + t[k] + ' แก้ว)">' +
    (!opts.thin && t.pct[k] >= 12 ? '<b>' + t.pct[k] + '%</b>' : '') + '</span>').join('') + '</div>';
}
const tempLegend = () => '<div class="legend">' + TEMP_KEYS.map(k => '<span><i class="sw t-' + k + '"></i>' + TEMP_LABEL[k] + '</span>').join('') + '</div>';
function renderReport() {
  const a = S.report; if (!a) return;
  const el = $('#rep-body');
  if (!a.kpi.count) { el.innerHTML = '<div class="panel empty">ไม่มียอดขายในช่วงนี้' + (store.mode === 'demo' ? '<br><button style="margin-top:12px" onclick="seedDemo();loadReport()">สร้างยอดขายตัวอย่าง 30 วัน</button>' : '') + '</div>'; return; }
  const [h0, h1] = a.hourRange;
  const hours = a.hourly.slice(h0, h1 + 1);
  const maxH = Math.max(1, ...hours.map(x => x.orders));
  const maxHeat = Math.max(0.1, ...a.heatAvg.flat());
  const heatColor = v => { if (!v) return 'var(--heat-0)'; const t = Math.min(1, v / maxHeat); return 'color-mix(in oklab, var(--brand) ' + Math.round(12 + t * 88) + '%, #eef2f8)'; };
  const ins = insights(a);
  const days = Object.keys(a.byDay).sort(), maxDay = Math.max(1, ...Object.values(a.byDay));
  const methods = Object.entries(a.byMethod).filter(([, v]) => v);

  el.innerHTML =
    '<div class="stats">' +
      stat('ยอดขายรวม', '฿' + money(a.kpi.total), a.kpi.days + ' วันที่มียอดขาย', 'navy', 'cash') +
      stat('จำนวนบิล', a.kpi.count.toLocaleString(), 'เฉลี่ย ' + money(a.kpi.avg) + ' บาท/บิล', 'amber', 'receipt') +
      stat('เฉลี่ยต่อวัน', '฿' + money(a.kpi.perDay), Math.round(a.kpi.count / Math.max(1, a.kpi.days)) + ' บิล/วัน', 'green', 'chart') +
      stat('เครื่องดื่มที่ขาย', a.kpi.cups.toLocaleString() + ' แก้ว', 'สินค้าทั้งหมด ' + a.kpi.items.toLocaleString() + ' ชิ้น', 'coffee', 'cup') +
      (a.kpi.free ? stat('แก้วแถม', a.kpi.free.toLocaleString() + ' แก้ว', 'เบอร์โทร ' + (a.kpi.free - a.kpi.freeCard) + ' · บัตร ' + a.kpi.freeCard + ' · มูลค่า ฿' + money(a.kpi.freeValue), 'green', 'gift') : '') +
      (a.voids.count ? stat('บิลที่ยกเลิก', a.voids.count + ' บิล', 'มูลค่า ฿' + money(a.voids.total) + ' (ไม่นับในยอดขาย)', 'rose', 'x') : '') +
      (a.kpi.gp ? stat('ยอดสุทธิหลังหัก GP', '฿' + money(a.kpi.net), 'GP เดลิเวอรี่ -฿' + money(a.kpi.gp), 'teal', 'bike') : '') +
    '</div>' +
    (a.channels.some(c => c.key !== 'store') ? (() => { const mx = Math.max(1, ...a.channels.map(c => c.gross));
      return '<div class="panel acc-teal" style="overflow-x:auto"><h3>' + ic('bike') + 'ยอดขายตามช่องทาง</h3><table class="list ch-table"><thead><tr><th>ช่องทาง</th><th class="right">บิล</th><th style="width:28%">สัดส่วน</th><th class="right">ยอดขาย</th><th class="right">GP</th><th class="right">ร้านได้สุทธิ</th></tr></thead><tbody>' +
        a.channels.map(c => { const ch = chOf(c.key); return '<tr><td>' + chBadge({ ...ch, name: c.name }) + '</td><td class="right num">' + c.orders + '</td><td><span class="mini"><i style="width:' + (c.gross / mx * 100) + '%;background:' + esc(ch.color || '#0b2c5f') + '"></i></span><span class="small muted">' + c.share + '%</span></td><td class="right num">฿' + money(c.gross) + '</td><td class="right num" style="color:var(--bad)">' + (c.gp ? '-฿' + money(c.gp) : '—') + '</td><td class="right num"><b>฿' + money(c.net) + '</b></td></tr>'; }).join('') +
        '</tbody></table></div>'; })() : '') +
    (ins.length ? '<div class="panel insights acc-amber"><h3>' + ic('bulb') + 'สรุปสำหรับร้าน</h3><ul>' + ins.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +

    '<div class="grid2">' +
      '<div class="panel acc-navy"><h3>' + ic('clock') + 'ช่วงเวลาที่ลูกค้ามา</h3><div class="muted small">จำนวนบิลรวมแยกตามชั่วโมง</div>' +
        '<div class="hbars">' + hours.map(x => '<div class="hcol" data-tip="' + hrLabel(x.h) + '–' + hrLabel(x.h + 1) + ' · ' + x.orders + ' บิล · ฿' + money(x.revenue) + '">' +
          '<div class="hval">' + (x.h === a.peakHour.h ? x.orders : '') + '</div><div class="hbar' + (x.h === a.peakHour.h ? ' peak' : '') + '" style="height:' + (x.orders / maxH * 100) + '%"></div><div class="hlab">' + x.h + '</div></div>').join('') + '</div>' +
      '</div>' +
      '<div class="panel acc-violet"><h3>' + ic('chart') + 'วัน × เวลา ที่คึกคัก</h3><div class="muted small">เฉลี่ยบิลต่อชั่วโมง (เข้ม = ลูกค้าเยอะ)</div>' +
        '<div class="heat" style="grid-template-columns:28px repeat(' + hours.length + ',1fr)">' +
          '<span></span>' + hours.map(x => '<span class="hh">' + (x.h % 2 === 0 ? x.h : '') + '</span>').join('') +
          a.heatAvg.map((row, w) => '<span class="hd">' + DOW[w] + '</span>' + hours.map(x => '<span class="cell" style="background:' + heatColor(row[x.h]) + '" data-tip="' + DOW[w] + ' ' + hrLabel(x.h) + ' · เฉลี่ย ' + row[x.h] + ' บิล"></span>').join('')).join('') +
        '</div><div class="heat-legend"><span>น้อย</span><i style="background:linear-gradient(90deg,var(--heat-0),var(--brand))"></i><span>มาก</span></div>' +
      '</div>' +
    '</div>' +

    '<div class="panel acc-blue"><div class="row" style="flex-wrap:wrap"><div class="grow"><h3>' + ic('cup') + 'ร้อน · เย็น · ปั่น</h3><div class="muted small">นับเป็นจำนวนแก้ว (เฉพาะเมนูที่มีตัวเลือกร้อน/เย็น/ปั่น)</div></div>' + tempLegend() + '</div>' +
      '<div class="trows">' +
        trow('ลูกค้าทั้งหมด', a.temp, a.temp.drinks + ' แก้ว', true) +
        trow('ลูกค้าประจำ', a.regulars.temp, a.regulars.count ? a.regulars.count + ' คน (มา ≥ ' + a.regulars.min + ' ครั้ง)' : 'ยังไม่มีข้อมูลลูกค้า', true) +
        trow('บิลใหญ่', a.big.temp, a.big.count + ' บิล (≥ ' + a.big.min + ' ชิ้น)', true) +
        '<div class="trow-sep">แยกตามช่วงเวลา</div>' +
        a.slots.map(s => trow(s.label + ' <span class="muted">' + s.range + '</span>', s.temp, s.temp.drinks + ' แก้ว')).join('') +
      '</div>' +
    '</div>' +

    '<div class="panel acc-amber"><h3>' + ic('clock') + 'เมนูขายดีตามช่วงเวลา</h3><div class="slots">' + a.slots.map(s => {
      const mx = Math.max(1, ...s.top.map(x => x.qty));
      return '<div class="slot"><div class="slot-h"><b>' + s.label + '</b><span class="muted small">' + s.range + ' น. · ' + s.share + '% ของบิล</span></div>' +
        s.top.map((x, i) => '<div class="srow"><span class="rk">' + (i + 1) + '</span><span class="nm">' + esc(x.name) + '</span><span class="mini"><i style="width:' + (x.qty / mx * 100) + '%"></i></span><span class="num">' + x.qty + '</span></div>').join('') + '</div>';
    }).join('') + '</div></div>' +

    '<div class="panel acc-coffee" style="overflow-x:auto"><div class="row"><h3 class="grow">' + ic('list') + 'เมนูขายดี</h3>' + tempLegend() + '</div><table class="list"><thead><tr><th>#</th><th>เมนู</th><th class="right">จำนวน</th><th class="right">ยอดเงิน</th><th style="width:30%">ร้อน / เย็น / ปั่น</th><th>ขายดีช่วง</th></tr></thead><tbody>' +
      a.topItems.slice(0, 15).map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(x.name) + '</td><td class="right num">' + x.qty + '</td><td class="right num">฿' + money(x.amount) + '</td><td>' + (x.temp.drinks ? tempBar(x.temp, { thin: true }) + '<div class="small muted">' + TEMP_KEYS.filter(k => x.temp[k]).map(k => TEMP_LABEL[k] + ' ' + x.temp.pct[k] + '%').join(' · ') + '</div>' : '<span class="muted small">—</span>') + '</td><td class="small">' + hrLabel(x.peakHour) + '</td></tr>').join('') +
    '</tbody></table></div>' +

    '<div class="panel acc-rose" style="overflow-x:auto"><div class="row" style="flex-wrap:wrap"><div class="grow"><h3>' + ic('user') + 'ลูกค้าที่สั่งบ่อย</h3><div class="muted small">จากบิลที่ใส่เบอร์/ชื่อลูกค้า · ' + a.identified + ' จาก ' + a.kpi.count + ' บิล</div></div>' +
      '<label class="small muted row" style="gap:6px;margin:0">ลูกค้าประจำ = มาอย่างน้อย <select id="reg-min" style="width:auto;padding:6px 8px">' + [2, 3, 5, 10].map(n => '<option' + (n === a.regulars.min ? ' selected' : '') + '>' + n + '</option>').join('') + '</select> ครั้ง</label></div>' +
      (a.customers.length ? '<table class="list"><thead><tr><th>ลูกค้า</th><th class="right">ครั้ง</th><th class="right">ยอดรวม</th><th>เมนูโปรด</th><th style="width:24%">ชอบดื่ม</th><th>มาช่วง</th></tr></thead><tbody>' +
        a.customers.slice(0, 20).map(c => '<tr><td>' + ic('user') + ' ' + esc(maskPhone(c.label)) + (c.visits >= a.regulars.min ? ' <span class="tag served">ประจำ</span>' : '') + '</td><td class="right num">' + c.visits + '</td><td class="right num">฿' + money(c.spend) + '</td><td>' + esc(c.fav) + ' <span class="muted small">×' + c.favQty + '</span></td><td>' + (c.temp.drinks ? tempBar(c.temp, { thin: true }) + '<div class="small muted">' + TEMP_LABEL[c.temp.top] + ' ' + c.temp.pct[c.temp.top] + '%</div>' : '—') + '</td><td class="small">' + hrLabel(c.usualHour) + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty small">ยังไม่มีข้อมูลลูกค้า ใส่เบอร์ลูกค้าในช่อง "เบอร์ลูกค้า" หน้าขาย หรือให้ลูกค้ากรอกตอนสั่งผ่าน QR</div>') +
    '</div>' +

    '<div class="grid2">' +
      '<div class="panel acc-green"><h3>' + ic('chart') + 'ยอดขายรายวัน</h3><div class="dbars">' + days.map(d => '<div class="dcol" data-tip="' + d + ' · ฿' + money(a.byDay[d]) + '"><div class="dbar" style="height:' + (a.byDay[d] / maxDay * 100) + '%"></div></div>').join('') + '</div>' +
        '<div class="row small muted" style="justify-content:space-between"><span>' + (days[0] || '') + '</span><span>' + (days[days.length - 1] || '') + '</span></div></div>' +
      '<div class="panel acc-teal"><h3>' + ic('card') + 'ช่องทางชำระ</h3>' + methods.map(([k, v]) => '<div class="mrow"><span>' + METHOD_TH[k] + '</span><span class="mini"><i style="width:' + (v / a.kpi.total * 100) + '%"></i></span><b class="num">฿' + money(v) + '</b><span class="muted small">' + Math.round(v / a.kpi.total * 100) + '%</span></div>').join('') + '</div>' +
    '</div>';
  $('#reg-min').onchange = e => { saveLocal('regularMin', Number(e.target.value)); S.report = analyze(S.reportOrders, { regularMin: Number(e.target.value), bigOrderMin: 3 }); renderReport(); };
}
const stat = (l, v, sub, acc = 'navy', icon = 'chart') => '<div class="stat acc-' + acc + '"><div class="stat-h"><span class="ic-badge">' + ic(icon) + '</span><span class="muted small">' + l + '</span></div><div class="v">' + v + '</div><div class="muted small">' + sub + '</div></div>';
function trow(label, t, sub, strong) {
  return '<div class="trow' + (strong ? ' strong' : '') + '"><div class="tl"><div>' + label + '</div><div class="muted small">' + sub + '</div></div>' + tempBar(t) + '</div>';
}

/* ---------------- tooltip (hover / tap) ---------------- */
const tip = $('#tip');
function showTip(e, el) {
  tip.textContent = el.dataset.tip; tip.classList.remove('hidden');
  const x = Math.min(window.innerWidth - tip.offsetWidth - 8, e.clientX + 12), y = Math.max(8, e.clientY - tip.offsetHeight - 10);
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
document.addEventListener('mousemove', e => { const el = e.target.closest && e.target.closest('[data-tip]'); el ? showTip(e, el) : tip.classList.add('hidden'); });
document.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { const t = e.touches[0]; showTip({ clientX: t.clientX, clientY: t.clientY }, el); } else tip.classList.add('hidden'); }, { passive: true });

/* =========================================================
 *  CUSTOMER MODE
 * ========================================================= */
let custCartBg = null, unsubTrack = null;
function startCustomer() {
  document.body.classList.add('customer');
  $('#cust').classList.remove('hidden');
  $('#c-table').innerHTML = TABLE ? 'โต๊ะ ' + esc(TABLE) : ic('bag') + 'มารับเองที่ร้าน';
  document.body.classList.toggle('cust-pickup', PICKUP);
  S.cart = loadLocal('cart_' + TABLE, []);
  renderCust();
  const last = loadLocal('lastOrder_' + TABLE, null);
  if (last) trackOrder(last, true);
}
function renderCust() {
  const closed = PICKUP && !pickupOpen();
  $('#c-closed').classList.toggle('hidden', !closed);
  $('#c-pickup-info').classList.toggle('hidden', !PICKUP || closed);
  if (PICKUP) $('#c-prep').textContent = prepMin();
  renderCats($('#c-cats'), renderCust, true);
  const list = filteredMenu('', true);
  $('#c-grid').innerHTML = list.length ? menuGridHtml(list, false) : '<div class="empty">ยังไม่มีเมนู</div>';
  bindCards($('#c-grid'), renderCust, false);
  renderCustBar();
}
function renderCustBar() {
  S.cart = S.cart.filter(c => S.menu.some(m => m.id === c.itemId && m.available !== false));
  saveLocal('cart_' + TABLE, S.cart);
  const n = S.cart.reduce((a, c) => a + c.qty, 0);
  $('#c-bar').classList.toggle('hidden', !n || (PICKUP && !pickupOpen()));
  $('#c-count').textContent = n;
  $('#c-total').textContent = '฿' + money(calcTotals(cartSubtotal(), 0, S.settings).total);
}
function openCustCart() { custCartBg = modal('<div id="cc-body"></div>'); renderCustCartModal(); }
function renderCustCartModal() {
  renderCustBar();
  if (!custCartBg || !custCartBg.isConnected) return;
  if (!S.cart.length) return closeModal(custCartBg);
  const t = calcTotals(cartSubtotal(), 0, S.settings);
  const saved = loadLocal('me', {});
  custCartBg.querySelector('#cc-body').innerHTML = head('ตะกร้าของคุณ' + (TABLE ? ' · โต๊ะ ' + esc(TABLE) : '')) + cartItemsHtml() +
    (t.service ? '<div class="sumrow small" style="margin-top:8px"><span>Service ' + esc(S.settings.servicePercent) + '%</span><span>' + money(t.service) + '</span></div>' : '') +
    '<div class="sumrow total"><span>รวม</span><span>฿' + money(t.total) + '</span></div>' +
    (PICKUP ? '<div class="pk-form"><div class="pk-form-h">' + ic('bag') + 'ข้อมูลผู้มารับ</div>' +
      '<label>ชื่อผู้รับ *</label><input id="cc-name" maxlength="20" autocomplete="name" placeholder="ชื่อเล่น สำหรับเรียกรับ" value="' + esc(saved.name || '') + '">' +
      '<label>เบอร์โทร *</label><input id="cc-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="12" placeholder="08x-xxx-xxxx" value="' + esc(saved.phone || '') + '">' +
      (loy().on ? '<div class="small" style="color:#1f7a4d;margin-top:4px">สะสมแก้วด้วยเบอร์นี้ · ' + esc(loyText(loy())) + '</div>' : '') +
      '<label>เวลามารับ</label><select id="cc-time">' + pickupSlots().map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join('') + '</select></div>'
    : '<label>เบอร์โทร <span class="muted">' + (loy().on ? '(ไม่บังคับ · ใส่เพื่อสะสมแก้ว ' + esc(loyText(loy())) + ')' : '(ไม่บังคับ · ให้ร้านจำเมนูโปรดของคุณ)') + '</span></label><input id="cc-phone" inputmode="tel" maxlength="15" value="' + esc(saved.phone || '') + '">') +
    '<label>หมายเหตุถึงร้าน</label><input id="cc-note" maxlength="200">' +
    '<button class="btn-primary btn-lg" style="width:100%;margin-top:14px" id="cc-send">' + (PICKUP ? 'ยืนยันสั่ง · มารับเอง' : 'ยืนยันสั่ง') + '</button>';
  custCartBg.querySelector('#cc-send').onclick = sendCustOrder;
}
/** ตัวเลือกเวลามารับ: เร็วที่สุด + ทุก 15 นาที ไม่เกิน 2 ชม. */
function pickupSlots() {
  const out = [['', 'เร็วที่สุด (ประมาณ ' + prepMin() + ' นาที)']];
  const d = new Date(Date.now() + (prepMin() + 10) * 60000);
  d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
  const end = Date.now() + 120 * 60000, today = new Date().getDate();
  for (; d.getTime() <= end && d.getDate() === today; d.setMinutes(d.getMinutes() + 15)) { const t = d.toTimeString().slice(0, 5); out.push([t, t + ' น.']); }
  return out;
}
const fmtPhone = p => { const d = String(p).replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d; };
async function sendCustOrder() {
  const name = $('#cc-name') ? $('#cc-name').value.trim() : '';
  const phone = $('#cc-phone').value.trim(), digits = phone.replace(/\D/g, '');
  if (!TABLE && !name) return toast('กรุณาใส่ชื่อ', true);
  if (PICKUP && !digits) return toast('กรุณาใส่เบอร์โทร เพื่อให้ร้านติดต่อได้', true);
  if (phone && (digits.length < 9 || digits.length > 10)) return toast('เบอร์โทรไม่ถูกต้อง', true);
  if (PICKUP && !pickupOpen()) return toast('ร้านปิดรับออเดอร์ชั่วคราว', true);
  saveLocal('me', { name, phone });
  const btn = $('#cc-send'); btn.disabled = true;
  try {
    const o = await run(() => store.createOrder(PICKUP
      ? buildOrder({ source: 'customer', table: name, customer: fmtPhone(phone), note: $('#cc-note').value, extra: { orderType: 'pickup', pickupTime: $('#cc-time').value || '' } })
      : buildOrder({ source: 'customer', table: TABLE || name, customer: phone ? (name ? name + ' ' : '') + phone : '', note: $('#cc-note').value })));
    S.cart = []; renderCustBar(); closeAllModals();
    saveLocal('lastOrder_' + TABLE, o.id);
    trackOrder(o.id, false);
  } catch (e) { btn.disabled = false; }
}
function showCustDone(o) {
  closeAllModals();
  if (isPickupO(o)) return showPickupStatus(o);
  const paid = o.status === 'paid' || o.status === 'served', cancelled = o.status === 'cancelled';
  modal('<div class="done-box"><img class="logo-img" src="' + logoSrc() + '" style="width:64px;height:64px;margin:0 auto 10px">' +
    '<div class="state' + (cancelled ? ' bad' : paid ? ' ok' : '') + '">' + ic(cancelled ? 'x' : paid ? 'check' : 'clock') + '</div>' +
    '<h3>' + (cancelled ? 'ออเดอร์ถูกยกเลิก' : o.status === 'served' ? 'เสิร์ฟแล้ว ขอบคุณค่ะ' : paid ? 'ชำระเงินแล้ว กำลังเตรียม' : 'ส่งออเดอร์แล้ว') + '</h3>' +
    '<div class="muted">หมายเลขคิว</div><div class="big">' + esc(o.queue) + '</div>' +
    '<div style="margin:8px 0 12px;font-size:18px">ยอดชำระ <strong>฿' + money(o.total) + '</strong></div>' +
    custLoyalty(o) +
    (o.status === 'pending' ? '<p class="muted small">ชำระที่เคาน์เตอร์ หรือสแกนจ่ายด้านล่าง แล้วแสดงสลิปกับพนักงาน</p>' + payQrBox(o.total) : '') +
    '<button class="btn-ghost" style="width:100%;margin-top:14px" onclick="closeModal()">สั่งเพิ่ม</button></div>', { sticky: true });
}
/** หน้าติดตามออเดอร์ มารับเอง */
function showPickupStatus(o) {
  const paid = o.status === 'paid' || o.status === 'served', done = o.status === 'served', cancelled = o.status === 'cancelled', ready = !!o.readyAt && !done && !cancelled;
  const step = cancelled ? -1 : done ? 3 : ready ? 2 : 1;
  const steps = ['ส่งออเดอร์', 'กำลังเตรียม', 'พร้อมรับ', 'รับแล้ว'];
  modal('<div class="done-box pk-done' + (ready ? ' is-ready' : '') + '"><img class="logo-img" src="' + logoSrc() + '" style="width:56px;height:56px;margin:0 auto 8px">' +
    '<div class="state' + (cancelled ? ' bad' : ready || done ? ' ok' : '') + '">' + ic(cancelled ? 'x' : done ? 'check' : ready ? 'bell' : 'clock') + '</div>' +
    '<h3>' + (cancelled ? 'ออเดอร์ถูกยกเลิก' : done ? 'รับเครื่องดื่มแล้ว ขอบคุณค่ะ' : ready ? 'เครื่องดื่มพร้อมแล้ว!' : 'ร้านได้รับออเดอร์แล้ว') + '</h3>' +
    (ready ? '<p class="pk-ready-msg">มารับที่เคาน์เตอร์ได้เลย แจ้งคิว <b>#' + esc(o.queue) + '</b></p>' : !cancelled && !done ? '<p class="muted small">เปิดหน้านี้ไว้ เมื่อเครื่องดื่มพร้อม หน้าจอจะแจ้งเตือนทันที</p>' : '') +
    (step >= 0 ? '<div class="pk-steps">' + steps.map((s, i) => '<div class="' + (i < step ? 'done' : i === step ? 'cur' : '') + '"><i></i><span>' + s + '</span></div>').join('') + '</div>' : '') +
    '<div class="pk-card"><div><span class="muted small">คิว</span><div class="big">' + esc(o.queue) + '</div></div><div class="grow"><b>' + esc(o.table) + '</b><div class="small muted">' + esc(o.customer) + '</div><div class="small">' + esc(pickupTimeTh(o)) + '</div></div></div>' +
    '<div style="margin:10px 0;font-size:17px">ยอดชำระ <strong>฿' + money(o.total) + '</strong> ' + (paid ? '<span class="pk-paid">ชำระแล้ว</span>' : '') + '</div>' +
    custLoyalty(o) +
    (!paid && !cancelled ? '<p class="muted small">ชำระตอนมารับ หรือสแกนจ่ายล่วงหน้าแล้วแสดงสลิปกับพนักงาน</p>' + payQrBox(o.total) : '') +
    '<button class="btn-ghost" style="width:100%;margin-top:14px" onclick="closeModal()">' + (done || cancelled ? 'สั่งใหม่' : 'ดูเมนู / สั่งเพิ่ม') + '</button></div>', { sticky: true });
  if (ready) { try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) {} try { beep(3); } catch (e) {} }
}
function trackOrder(id, first) {
  if (unsubTrack) unsubTrack();
  let lastSt = null;
  unsubTrack = store.onOrder(id, o => {
    if (!o) { saveLocal('lastOrder_' + TABLE, null); return; }
    const key = o.status + (o.readyAt ? ':ready' : '');
    if (key !== lastSt) {
      const skip = first && lastSt === null && (o.status === 'served' || o.status === 'cancelled');
      lastSt = key;
      if (!skip) showCustDone(o);
    }
    if (o.status === 'served' || o.status === 'cancelled') { saveLocal('lastOrder_' + TABLE, null); setTimeout(() => unsubTrack && unsubTrack(), 0); }
  });
}

/* =========================================================
 *  BOOT
 * ========================================================= */
Object.assign(window, { openLargeCup, requestFree, unfreeCart, removeCart, cardFreeFromMembers, openMembers, onPosPhone, setReady, printPickupQr, toggleStaffDisc, renderPosGrid, clearCart, holdOrder, openPayNew, openPayExisting, printById, setStatus, openMenuForm, toggleAvail, delMenu,
  loadReport, toggleExport, exportCSV, saveSettingsForm, printTableQrs, seedDemo, resetDemo, logout, closeModal, changeQty, openCustCart, placeholderHtml, editCartItem, importShopMenu, showEmailLogin, changePasscode, toggleNotifPanel, markAllRead, clearNotifs, notify, setChannel, toggleCartSheet, toggleFullscreen, installApp, voidOrder, restoreOrder });
hydrateIcons();

(async function init() {
  try { store = await createStore(CONFIG); }
  catch (e) { console.error(e); $('#boot').innerHTML = '<div class="panel" style="max-width:420px;text-align:center">เชื่อมต่อ Firebase ไม่สำเร็จ<br><span class="muted small">' + esc(e.message) + '</span></div>'; return; }
  if (store.mode === 'demo') { const b = document.createElement('div'); b.className = 'demo-flag'; b.textContent = 'โหมดทดลอง · ยังไม่ได้ตั้งค่า Firebase ใน config.js'; document.body.appendChild(b); }
  $('#live-dot').classList.toggle('demo', store.mode === 'demo');

  let gotS = false, gotM = false, ready;
  const first = new Promise(r => ready = r);
  store.onSettings(s => {
    S.settings = s; applyLogo();
    $('#shop-name').textContent = s.shopName; $('#login-shop').textContent = s.shopName; $('#c-shop').textContent = s.shopName; document.title = s.shopName;
    gotS = true; if (gotM) ready();
    if (MODE === 'customer') renderCustBar(); else if (S.tab === 'pos') renderCart();
  });
  store.onMenu(list => {
    S.menu = list.map(m => ({ ...m, optionList: parseOptions(m.options) }));
    gotM = true; if (gotS) ready();
    if (MODE === 'customer') { if (!$('#cust').classList.contains('hidden')) renderCust(); }
    else if (S.tab === 'pos' && !$('#app').classList.contains('hidden')) renderPosGrid();
    else if (S.tab === 'menu') renderMenuTable();
  });
  await Promise.race([first, new Promise(r => setTimeout(r, 6000))]);
  $('#boot').remove();
  if (MODE === 'customer') startCustomer();
  else store.onAuth(onAuthChange);
})();
