/* =========================================================
 *  CONFIG + API
 *  - ตั้งค่า URL ของ Apps Script ในไฟล์ config.js
 *  - ถ้ายังไม่ตั้ง จะเข้า Demo mode (ข้อมูลจำลองในเบราว์เซอร์)
 * ========================================================= */
const CONFIG = window.CAFE_CONFIG || {};
const API_URL = String(CONFIG.apiUrl || '').trim();
const IS_LIVE = /^https?:\/\//.test(API_URL);
const QS = new URLSearchParams(location.search);
const BOOT = {
  mode: QS.get('mode') === 'customer' ? 'customer' : 'staff',
  table: (QS.get('table') || '').slice(0, 20),
  appUrl: String(CONFIG.publicUrl || (location.origin + location.pathname)).replace(/\/index\.html$/, '/').replace(/\/?$/, '/')
};
async function api(fn, ...args) {
  if (!IS_LIVE) {
    await new Promise(r => setTimeout(r, 120));
    Demo.__reload();
    return JSON.parse(JSON.stringify(Demo[fn](...args)));
  }
  let res;
  try {
    // ใช้ text/plain เพื่อไม่ให้เกิด CORS preflight (Apps Script ไม่รองรับ OPTIONS)
    res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: fn, args }), redirect: 'follow' });
  } catch (e) { throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'); }
  let j;
  try { j = await res.json(); } catch (e) { throw new Error('เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ (ตรวจสอบ URL ใน config.js และการ Deploy)'); }
  if (!j.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด');
  return j.data;
}

/* ---------------- Utilities ---------------- */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round(Number(n) * 100) / 100;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* ---------- Logo (ฝังในไฟล์) — เปลี่ยนได้ที่ ตั้งค่า > ลิงก์โลโก้ ---------- */
const DEFAULT_LOGO = 'assets/logo.webp';
const logoSrc = () => (S && S.settings && S.settings.logoUrl) || DEFAULT_LOGO;
function applyLogo() { document.querySelectorAll('img[data-logo]').forEach(i => { i.src = logoSrc(); }); }

/* ---------- Line icons (minimal) ---------- */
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
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  cup: '<path d="M4 9h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
  back: '<path d="M14 18l-6-6 6-6"/>', del: '<path d="M20 6H9l-6 6 6 6h11z"/><path d="M12 10l4 4M16 10l-4 4"/>',
  note: '<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h4"/>', monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const ic = (n, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24">' + (ICONS[n] || '') + '</svg>';
function hydrateIcons(root) { (root || document).querySelectorAll('i[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); }); }
hydrateIcons();
const placeholderHtml = () => ic('cup');
const STATUS_TH = { pending: 'ค้างชำระ', paid: 'ชำระแล้ว', served: 'เสิร์ฟแล้ว', cancelled: 'ยกเลิก' };
const METHOD_TH = { cash: 'เงินสด', promptpay: 'พร้อมเพย์', card: 'บัตร' };
function loadLocal(k, d) { try { const v = localStorage.getItem('cafepos_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function saveLocal(k, v) { try { localStorage.setItem('cafepos_' + k, JSON.stringify(v)); } catch (e) {} }

function toast(msg, isErr) {
  const t = document.createElement('div');
  t.className = 'toast' + (isErr ? ' err' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), isErr ? 4000 : 2200);
}
let loadingCount = 0;
function busy(on) {
  loadingCount += on ? 1 : -1;
  let el = $('#loading');
  if (loadingCount > 0 && !el) { el = document.createElement('div'); el.id = 'loading'; el.className = 'loading'; el.innerHTML = '<div class="spinner"></div>'; document.body.appendChild(el); }
  if (loadingCount <= 0 && el) { el.remove(); loadingCount = 0; }
}
async function call(fn, ...args) {
  busy(true);
  try { return await api(fn, ...args); }
  catch (e) { toast(e.message || String(e), true); throw e; }
  finally { busy(false); }
}
function modal(html, opts = {}) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal" style="' + (opts.width ? 'max-width:' + opts.width + 'px' : '') + '">' + html + '</div>';
  bg.addEventListener('click', e => { if (e.target === bg && !opts.sticky) closeModal(bg); });
  $('#modal-root').appendChild(bg);
  return bg;
}
function closeModal(el) { (el || $('#modal-root').lastElementChild)?.remove(); }
function closeAllModals() { $('#modal-root').innerHTML = ''; }

/* ---------------- Pricing (เหมือนฝั่งเซิร์ฟเวอร์) ---------------- */
function parseOptions(str) {
  return String(str || '').split(/[,|\n]/).map(x => x.trim()).filter(Boolean).map(x => {
    const [n, a] = x.split(':');
    return { name: n.trim(), add: Number(String(a || '0').replace('+', '').trim()) || 0 };
  });
}
function calcTotals(subtotal, discount) {
  const d = Math.max(0, Math.min(subtotal, Number(discount) || 0));
  const service = r2((subtotal - d) * (Number(S.settings.servicePercent) || 0) / 100);
  return { subtotal: r2(subtotal), discount: r2(d), service, total: r2(subtotal - d + service) };
}

/* ---------------- PromptPay (EMVCo QR) ---------------- */
function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function tlv(id, val) { return id + String(val.length).padStart(2, '0') + val; }
function promptPayPayload(target, amount) {
  let id = String(target || '').replace(/[^0-9]/g, '');
  if (!id) return '';
  let tag;
  if (id.length >= 15) { tag = '03'; }                                  // e-Wallet
  else if (id.length >= 13) { tag = '02'; }                             // เลขบัตรประชาชน / เลขผู้เสียภาษี
  else { tag = '01'; id = ('0000000000000' + id.replace(/^0/, '66')).slice(-13); } // เบอร์มือถือ
  const merchant = tlv('00', 'A000000677010111') + tlv(tag, id);
  let p = tlv('00', '01') + tlv('01', amount > 0 ? '12' : '11') + tlv('29', merchant) + tlv('58', 'TH') + tlv('53', '764');
  if (amount > 0) p += tlv('54', Number(amount).toFixed(2));
  p += '6304';
  return p + crc16(p);
}
function qrDataUrl(text, size = 300) {
  if (!window.QRCode) return '';
  const div = document.createElement('div');
  new QRCode(div, { text, width: size, height: size, correctLevel: QRCode.CorrectLevel.M });
  const c = div.querySelector('canvas');
  return c ? c.toDataURL('image/png') : (div.querySelector('img')?.src || '');
}
function promptPayBox(amount) {
  const pp = S.settings.promptpayId;
  if (!pp) return '<div class="qrbox"><div class="muted small">ยังไม่ได้ตั้งค่าเบอร์ PromptPay<br>ไปที่ ตั้งค่า</div></div>';
  const url = qrDataUrl(promptPayPayload(pp, amount));
  return '<div class="qrbox"><div class="pp-head">PromptPay</div>' +
    (url ? '<img src="' + url + '" alt="PromptPay QR">' : '<div class="muted">โหลดตัวสร้าง QR ไม่สำเร็จ</div>') +
    '<div style="font-size:22px;font-weight:700">฿' + money(amount) + '</div>' +
    '<div class="small muted">' + esc(S.settings.promptpayName || '') + ' ' + esc(maskId(pp)) + '</div></div>';
}
function maskId(id) { const s = String(id).replace(/\D/g, ''); return s.length > 4 ? s.slice(0, 3) + 'x'.repeat(Math.max(0, s.length - 7)) + s.slice(-4) : s; }

/* =========================================================
 *  STATE
 * ========================================================= */
const S = {
  mode: BOOT.mode, table: BOOT.table, pin: '', settings: {}, menu: [],
  cart: [], cat: 'ทั้งหมด', orders: [], ordFilter: 'pending', lastPending: -1, pollTimer: null
};

/* =========================================================
 *  MENU GRID + ITEM MODAL (ใช้ร่วมกันทั้ง POS และลูกค้า)
 * ========================================================= */
function categories() {
  const cats = [];
  S.menu.forEach(m => { if (!cats.includes(m.category)) cats.push(m.category); });
  return ['ทั้งหมด', ...cats];
}
function renderCats(el, onPick) {
  el.innerHTML = categories().map(c => '<span class="chip' + (c === S.cat ? ' active' : '') + '" data-c="' + esc(c) + '">' + esc(c) + '</span>').join('');
  el.querySelectorAll('.chip').forEach(ch => ch.onclick = () => { S.cat = ch.dataset.c; onPick(); });
}
function itemCard(m, showOff) {
  const img = m.image ? '<img src="' + esc(m.image) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=placeholderHtml()">' : placeholderHtml();
  const from = m.optionList && m.optionList.some(o => o.add > 0) ? '<span class="from">เริ่ม </span>' : '';
  return '<div class="card' + (!m.available && showOff ? ' off' : '') + '" data-id="' + esc(m.id) + '">' +
    '<div class="img">' + img + '</div><div class="info"><div class="name">' + esc(m.name) + '</div>' +
    '<div class="price">' + from + '฿' + money(m.price) + '</div></div></div>';
}
function filteredMenu(q) {
  q = (q || '').trim().toLowerCase();
  return S.menu.filter(m => (S.cat === 'ทั้งหมด' || m.category === S.cat) && (!q || m.name.toLowerCase().includes(q)));
}
function openItemModal(id, onAdd) {
  const m = S.menu.find(x => x.id === id);
  if (!m || !m.available) return;
  const opts = m.optionList || [];
  const sweets = String(S.settings.sweetLevels || '').split(',').map(s => s.trim()).filter(Boolean);
  const isDrink = !/เบเกอรี่|ขนม|อาหาร|bakery|food/i.test(m.category);
  let sel = { option: opts[0]?.name || '', sweet: isDrink ? (sweets[0] || '') : '', qty: 1 };
  const bg = modal(
    '<div class="row" style="align-items:flex-start"><div class="grow"><h3>' + esc(m.name) + '</h3><div class="muted">' + esc(m.category) + '</div></div>' +
    '<button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
    (m.image ? '<img src="' + esc(m.image) + '" referrerpolicy="no-referrer" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin:10px 0" onerror="this.remove()">' : '') +
    (opts.length ? '<label>ประเภท</label><div class="opts" id="im-opt">' + opts.map(o => '<span class="chip" data-v="' + esc(o.name) + '">' + esc(o.name) + (o.add ? ' +' + o.add : '') + '</span>').join('') + '</div>' : '') +
    (isDrink && sweets.length ? '<label>ความหวาน</label><div class="opts" id="im-sweet">' + sweets.map(s => '<span class="chip" data-v="' + esc(s) + '">' + esc(s) + '</span>').join('') + '</div>' : '') +
    '<label>หมายเหตุ</label><input id="im-note" maxlength="100" placeholder="เช่น ไม่ใส่น้ำแข็ง, แยกน้ำแข็ง">' +
    '<div class="row" style="margin-top:16px"><div class="qty"><button onclick="imQty(-1)">' + ic('minus') + '</button><strong id="im-qty">1</strong><button onclick="imQty(1)">' + ic('plus') + '</button></div>' +
    '<button class="btn-primary btn-lg grow" id="im-add">เพิ่ม ฿<span id="im-price"></span></button></div>'
  );
  const refresh = () => {
    bg.querySelectorAll('#im-opt .chip').forEach(c => c.classList.toggle('active', c.dataset.v === sel.option));
    bg.querySelectorAll('#im-sweet .chip').forEach(c => c.classList.toggle('active', c.dataset.v === sel.sweet));
    const add = (opts.find(o => o.name === sel.option) || {}).add || 0;
    bg.querySelector('#im-qty').textContent = sel.qty;
    bg.querySelector('#im-price').textContent = money((m.price + add) * sel.qty);
  };
  window.imQty = d => { sel.qty = Math.max(1, Math.min(99, sel.qty + d)); refresh(); };
  bg.querySelectorAll('#im-opt .chip').forEach(c => c.onclick = () => { sel.option = c.dataset.v; refresh(); });
  bg.querySelectorAll('#im-sweet .chip').forEach(c => c.onclick = () => { sel.sweet = c.dataset.v; refresh(); });
  bg.querySelector('#im-add').onclick = () => {
    const add = (opts.find(o => o.name === sel.option) || {}).add || 0;
    addToCart({ itemId: m.id, name: m.name, option: sel.option, sweet: sel.sweet, note: bg.querySelector('#im-note').value.trim(), qty: sel.qty, unitPrice: r2(m.price + add) });
    closeModal(bg); onAdd && onAdd();
  };
  refresh();
}
function addToCart(it) {
  const key = [it.itemId, it.option, it.sweet, it.note].join('|');
  const ex = S.cart.find(c => c.key === key);
  if (ex) ex.qty = Math.min(99, ex.qty + it.qty); else S.cart.push({ ...it, key });
}
function cartSubtotal() { return r2(S.cart.reduce((a, c) => a + c.unitPrice * c.qty, 0)); }
function cartPayload() { return S.cart.map(c => ({ itemId: c.itemId, option: c.option, sweet: c.sweet, note: c.note, qty: c.qty })); }
function changeQty(i, d) { S.cart[i].qty += d; if (S.cart[i].qty <= 0) S.cart.splice(i, 1); S.mode === 'customer' ? renderCustCartModal() : renderCart(); }
function cartItemsHtml() {
  return S.cart.map((c, i) => '<div class="cart-item"><div class="meta"><div><strong>' + esc(c.name) + '</strong></div>' +
    '<div class="sub">' + [c.option, c.sweet, c.note].filter(Boolean).map(esc).join(' · ') + '</div>' +
    '<div class="small">฿' + money(c.unitPrice) + '</div></div>' +
    '<div class="right"><div class="qty"><button onclick="changeQty(' + i + ',-1)">' + ic('minus') + '</button><strong>' + c.qty + '</strong><button onclick="changeQty(' + i + ',1)">' + ic('plus') + '</button></div>' +
    '<div style="margin-top:4px;font-weight:600">฿' + money(c.unitPrice * c.qty) + '</div></div></div>').join('');
}

/* =========================================================
 *  STAFF: LOGIN
 * ========================================================= */
let pinBuf = '';
function showLogin() {
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  pinBuf = ''; drawPin();
  $('#pinpad').innerHTML = ['1','2','3','4','5','6','7','8','9','⌫','0','✓'].map(k => '<button data-k="' + k + '"' + (k === '✓' ? ' class="btn-primary"' : '') + '>' + (k === '⌫' ? ic('del') : k === '✓' ? ic('check') : k) + '</button>').join('');
  $('#pinpad').querySelectorAll('button').forEach(b => b.onclick = () => pinKey(b.dataset.k));
}
document.addEventListener('keydown', e => {
  if ($('#login').classList.contains('hidden')) return;
  if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('⌫'); else if (e.key === 'Enter') pinKey('✓');
});
function drawPin() { $('#pin-dots').innerHTML = Array.from({ length: Math.max(4, pinBuf.length) }, (_, i) => '<span class="' + (i < pinBuf.length ? 'on' : '') + '"></span>').join(''); }
let pinBusy = false;
async function pinKey(k) {
  if (pinBusy) return;
  if (k === '⌫') pinBuf = pinBuf.slice(0, -1);
  else if (k !== '✓' && pinBuf.length < 8) pinBuf += k;
  drawPin();
  if (k !== '✓' || pinBuf.length < 4) return;
  pinBusy = true;
  try {
    const data = await call('login', pinBuf);
    S.pin = pinBuf; try { sessionStorage.setItem('cafepos_pin', pinBuf); } catch (e) {}
    onStaffData(data); startStaff();
  } catch (e) { pinBuf = ''; drawPin(); }
  finally { pinBusy = false; }
}
function logout() { S.pin = ''; try { sessionStorage.removeItem('cafepos_pin'); } catch (e) {} clearInterval(S.pollTimer); showLogin(); }
function onStaffData(data) {
  S.settings = data.settings; S.menu = data.menu; applyLogo();
  $('#shop-name').textContent = S.settings.shopName; $('#login-shop').textContent = S.settings.shopName;
}
function startStaff() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#ord-date').value = today(); $('#rep-from').value = today(); $('#rep-to').value = today();
  $('#auto-print').checked = loadLocal('autoPrint', false);
  $('#sound-on').checked = loadLocal('sound', true);
  renderPos(); renderOrderFilters(); loadOrders(true);
  clearInterval(S.pollTimer);
  S.pollTimer = setInterval(() => loadOrders(true), 20000);
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
function showTab(t) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll('main .page').forEach(p => p.classList.toggle('hidden', p.id !== 'page-' + t));
  if (t === 'orders') loadOrders();
  if (t === 'menu') renderMenuTable();
  if (t === 'report') loadReport();
  if (t === 'settings') renderSettings();
  if (t === 'pos') renderPos();
}

/* =========================================================
 *  STAFF: POS
 * ========================================================= */
function renderPos() { renderCats($('#pos-cats'), renderPos); renderPosGrid(); renderCart(); }
function renderPosGrid() {
  const list = filteredMenu($('#pos-search').value);
  $('#pos-grid').innerHTML = list.length ? list.map(m => itemCard(m, true)).join('') : '<div class="empty">ไม่พบเมนู</div>';
  $('#pos-grid').querySelectorAll('.card').forEach(c => c.onclick = () => openItemModal(c.dataset.id, renderCart));
}
function renderCart() {
  $('#pos-cart').innerHTML = S.cart.length ? cartItemsHtml() : '<div class="empty">' + ic('cart') + '<br>แตะเมนูเพื่อเพิ่มรายการ</div>';
  const t = calcTotals(cartSubtotal(), 0);
  $('#pos-sub').textContent = money(t.subtotal);
  $('#pos-svc-row').classList.toggle('hidden', !t.service);
  $('#pos-svc-p').textContent = S.settings.servicePercent; $('#pos-svc').textContent = money(t.service);
  $('#pos-total').textContent = '฿' + money(t.total);
  $('#btn-checkout').disabled = !S.cart.length;
}
function clearCart() { if (S.cart.length && !confirm('ล้างรายการทั้งหมด?')) return; S.cart = []; $('#pos-table').value = ''; renderCart(); }
async function holdOrder() {
  if (!S.cart.length) return toast('ยังไม่มีรายการ', true);
  const o = await call('createPosOrder', S.pin, { items: cartPayload(), table: $('#pos-table').value, paid: false });
  S.cart = []; $('#pos-table').value = ''; renderCart();
  toast('พักบิลแล้ว คิว #' + o.queue); loadOrders(true);
}

/* ---------------- Payment modal ---------------- */
function openPayNew() {
  if (!S.cart.length) return;
  openPayModal({ subtotal: cartSubtotal(), title: 'ชำระเงิน' + ($('#pos-table').value ? ' · ' + $('#pos-table').value : ''), onConfirm: async pay => {
    const o = await call('createPosOrder', S.pin, { items: cartPayload(), table: $('#pos-table').value, paid: true, ...pay });
    S.cart = []; $('#pos-table').value = ''; renderCart(); loadOrders(true);
    return o;
  }});
}
function openPayExisting(orderId) {
  const o = S.orders.find(x => x.orderId === orderId); if (!o) return;
  openPayModal({ subtotal: o.subtotal, title: 'รับชำระ คิว #' + o.queue + (o.table ? ' · โต๊ะ ' + o.table : ''), onConfirm: async pay => {
    const res = await call('payOrder', S.pin, orderId, pay); loadOrders(true); return res;
  }});
}
function openPayModal(ctx) {
  let method = 'cash', discount = 0, received = 0;
  const bg = modal(
    '<div class="row"><h3 class="grow">' + esc(ctx.title) + '</h3><button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
    '<div class="sumrow"><span>รวม</span><span>฿' + money(ctx.subtotal) + '</span></div>' +
    '<div class="row"><label style="margin:0" class="grow">ส่วนลด (บาท หรือ %)</label><input id="pm-disc" placeholder="0 หรือ 10%" style="width:130px;text-align:right"></div>' +
    '<div class="sumrow small muted" id="pm-svc-row"></div>' +
    '<div class="sumrow total"><span>ยอดชำระ</span><span id="pm-total"></span></div>' +
    '<div class="pay-tabs"><button data-m="cash">' + ic('cash') + 'เงินสด</button><button data-m="promptpay">' + ic('qr') + 'พร้อมเพย์</button><button data-m="card">' + ic('card') + 'บัตร</button></div>' +
    '<div id="pm-body"></div>' +
    '<button class="btn-ok btn-lg" style="width:100%;margin-top:14px" id="pm-ok">ยืนยันชำระเงิน</button>',
    { sticky: true }
  );
  const totals = () => {
    const raw = bg.querySelector('#pm-disc').value.trim();
    discount = /%$/.test(raw) ? r2(ctx.subtotal * (parseFloat(raw) || 0) / 100) : (parseFloat(raw) || 0);
    return calcTotals(ctx.subtotal, discount);
  };
  const draw = (keepBody) => {
    const t = totals();
    bg.querySelector('#pm-total').textContent = '฿' + money(t.total);
    bg.querySelector('#pm-svc-row').innerHTML = (t.discount ? '<span>ส่วนลด</span><span>-' + money(t.discount) + '</span>' : '') + (t.service ? ' <span>Service</span><span>' + money(t.service) + '</span>' : '');
    bg.querySelectorAll('.pay-tabs button').forEach(b => b.classList.toggle('active', b.dataset.m === method));
    const body = bg.querySelector('#pm-body');
    if (method === 'cash') {
      if (!keepBody || !body.querySelector('#pm-recv')) {
        const quick = [...new Set([t.total, Math.ceil(t.total / 20) * 20, Math.ceil(t.total / 100) * 100, Math.ceil(t.total / 500) * 500, 1000])].filter(v => v >= t.total).slice(0, 4);
        body.innerHTML = '<label>รับเงินมา</label><input id="pm-recv" type="number" inputmode="decimal" style="font-size:22px;text-align:right" placeholder="0.00">' +
          '<div class="quick">' + quick.map(v => '<button data-v="' + v + '">' + (v === t.total ? 'พอดี' : v.toLocaleString()) + '</button>').join('') + '</div><div class="change" id="pm-change"></div>';
        body.querySelector('#pm-recv').oninput = e => { received = parseFloat(e.target.value) || 0; drawChange(); };
        body.querySelectorAll('.quick button').forEach(b => b.onclick = () => { received = Number(b.dataset.v); body.querySelector('#pm-recv').value = received; drawChange(); });
        setTimeout(() => body.querySelector('#pm-recv')?.focus(), 50);
      }
      drawChange();
    } else if (method === 'promptpay') {
      body.innerHTML = promptPayBox(t.total) + '<p class="small muted center" style="text-align:center">ให้ลูกค้าสแกน แล้วตรวจสอบยอดเงินเข้าก่อนกดยืนยัน</p>';
    } else {
      body.innerHTML = '<p class="muted" style="text-align:center;padding:20px 0">รูดบัตรที่เครื่อง EDC แล้วกดยืนยัน</p>';
    }
  };
  const drawChange = () => {
    const t = totals(); const el = bg.querySelector('#pm-change'); if (!el) return;
    const ch = r2(received - t.total);
    el.style.color = ch < 0 ? 'var(--bad)' : 'var(--ok)';
    el.textContent = received ? (ch < 0 ? 'ขาดอีก ฿' + money(-ch) : 'เงินทอน ฿' + money(ch)) : '';
  };
  bg.querySelector('#pm-disc').oninput = () => draw(true);
  bg.querySelectorAll('.pay-tabs button').forEach(b => b.onclick = () => { method = b.dataset.m; draw(); });
  bg.querySelector('#pm-ok').onclick = async () => {
    const t = totals();
    if (method === 'cash' && received < t.total) return toast('รับเงินไม่พอ', true);
    const btn = bg.querySelector('#pm-ok'); btn.disabled = true;
    try {
      const order = await ctx.onConfirm({ paymentMethod: method, received: method === 'cash' ? received : t.total, discount: t.discount });
      closeModal(bg);
      showReceipt(order);
      if (loadLocal('autoPrint', false)) printReceipt(order);
    } catch (e) { btn.disabled = false; }
  };
  draw();
}

/* ---------------- Receipt ---------------- */
function receiptHtml(o, opts = {}) {
  const s = S.settings;
  const vat = Number(s.vatPercent) || 0;
  const vatAmt = vat ? r2(o.total * vat / (100 + vat)) : 0;
  const isBill = o.status === 'pending';
  const lines = (o.items || []).map(it =>
    '<tr><td colspan="2">' + esc(it.name) + (it.option ? ' (' + esc(it.option) + ')' : '') + '</td></tr>' +
    '<tr><td style="padding-left:8px">' + it.qty + ' x ' + money(it.unitPrice) + (it.sweet ? ' · ' + esc(it.sweet) : '') + (it.note ? '<br>* ' + esc(it.note) : '') + '</td><td class="right">' + money(it.lineTotal) + '</td></tr>'
  ).join('');
  let qr = '';
  if (isBill && s.promptpayId) {
    const u = qrDataUrl(promptPayPayload(s.promptpayId, o.total));
    if (u) qr = '<hr><div class="c">สแกนจ่ายด้วย PromptPay</div><img class="qr" src="' + u + '"><div class="c">' + esc(s.promptpayName || '') + '</div>';
  }
  return '<div class="receipt" style="width:' + (Number(s.paperWidth) === 58 ? '52mm' : '74mm') + '">' +
    (s.receiptLogo !== 'off' ? '<img class="r-logo" src="' + logoSrc() + '">' : '') +
    '<div class="c shop">' + esc(s.shopName) + '</div>' +
    (s.address ? '<div class="c">' + esc(s.address) + '</div>' : '') +
    (s.phone ? '<div class="c">โทร ' + esc(s.phone) + '</div>' : '') +
    (s.taxId ? '<div class="c">TAX ID ' + esc(s.taxId) + (vat ? ' (VAT Included)' : '') + '</div>' : '') +
    '<hr><div class="c" style="font-weight:700">' + (isBill ? 'ใบแจ้งรายการ (ยังไม่ชำระ)' : 'ใบเสร็จรับเงิน') + '</div>' +
    '<div class="c">คิว</div><div class="c queue">' + esc(o.queue) + '</div>' +
    '<table><tr><td>เลขที่</td><td class="right">' + esc(o.orderId) + '</td></tr>' +
    '<tr><td>วันที่</td><td class="right">' + esc(o.paidAt || o.createdAt) + '</td></tr>' +
    (o.table ? '<tr><td>โต๊ะ/ชื่อ</td><td class="right">' + esc(o.table) + '</td></tr>' : '') + '</table><hr>' +
    '<table>' + lines + '</table><hr><table>' +
    '<tr><td>รวม</td><td class="right">' + money(o.subtotal) + '</td></tr>' +
    (Number(o.discount) ? '<tr><td>ส่วนลด</td><td class="right">-' + money(o.discount) + '</td></tr>' : '') +
    (Number(o.service) ? '<tr><td>Service ' + esc(s.servicePercent) + '%</td><td class="right">' + money(o.service) + '</td></tr>' : '') +
    '<tr class="tot"><td>ยอดสุทธิ</td><td class="right">฿' + money(o.total) + '</td></tr>' +
    (vatAmt ? '<tr><td class="small">VAT ' + vat + '% (รวมในราคา)</td><td class="right">' + money(vatAmt) + '</td></tr>' : '') +
    (!isBill ? '<tr><td>ชำระโดย ' + esc(METHOD_TH[o.paymentMethod] || o.paymentMethod) + '</td><td class="right">' + money(o.received) + '</td></tr>' +
      (o.paymentMethod === 'cash' ? '<tr><td>เงินทอน</td><td class="right">' + money(o.change) + '</td></tr>' : '') : '') +
    '</table>' + qr +
    (o.note ? '<hr><div>หมายเหตุ: ' + esc(o.note) + '</div>' : '') +
    '<hr><div class="c">' + esc(s.receiptFooter || '') + '</div><div class="c" style="font-size:10px;margin-top:4px">&nbsp;</div></div>';
}
function showReceipt(o) {
  if (!o) return;
  const bg = modal(
    '<div class="row"><h3 class="grow">' + (o.status === 'pending' ? 'บิลค้างชำระ' : 'ชำระเงินสำเร็จ') + '</h3><button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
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
 *  STAFF: ORDERS
 * ========================================================= */
function renderOrderFilters() {
  const f = [['pending', 'ค้างชำระ'], ['paid', 'ชำระแล้ว'], ['served', 'เสิร์ฟแล้ว'], ['cancelled', 'ยกเลิก'], ['all', 'ทั้งหมด']];
  $('#ord-filters').innerHTML = f.map(([k, t]) => '<span class="chip' + (S.ordFilter === k ? ' active' : '') + '" data-k="' + k + '">' + t + '</span>').join('');
  $('#ord-filters').querySelectorAll('.chip').forEach(c => c.onclick = () => { S.ordFilter = c.dataset.k; renderOrderFilters(); renderOrders(); });
}
async function loadOrders(silent) {
  if (!S.pin) return;
  try {
    S.orders = silent ? await api('getOrders', S.pin, $('#ord-date').value || today()) : await call('getOrders', S.pin, $('#ord-date').value || today());
  } catch (e) { return; }
  const pending = S.orders.filter(o => o.status === 'pending').length;
  const b = $('#pending-badge'); b.textContent = pending; b.classList.toggle('hidden', !pending);
  const custPending = S.orders.filter(o => o.status === 'pending' && o.source === 'customer').length;
  if (S.lastPending >= 0 && custPending > S.lastPending) { beep(); toast('มีออเดอร์ใหม่จาก QR โต๊ะ'); }
  S.lastPending = custPending;
  renderOrders();
}
function renderOrders() {
  const list = S.orders.filter(o => S.ordFilter === 'all' || o.status === S.ordFilter);
  $('#ord-list').innerHTML = list.length ? list.map(o =>
    '<div class="ocard ' + o.status + '"><div class="row"><div class="q">#' + o.queue + '</div><div class="grow">' +
    (o.table ? '<strong>' + (o.source === 'customer' ? 'โต๊ะ ' : '') + esc(o.table) + '</strong><br>' : '') +
    '<span class="small muted">' + esc(o.createdAt.slice(11, 16)) + ' · ' + (o.source === 'customer' ? 'QR โต๊ะ' : 'หน้าร้าน') + '</span></div>' +
    '<span class="tag ' + o.status + '">' + STATUS_TH[o.status] + '</span></div>' +
    '<ul>' + (o.items || []).map(it => '<li>' + esc(it.name) + (it.option ? ' (' + esc(it.option) + ')' : '') + ' ×' + it.qty +
      (it.sweet || it.note ? '<div class="small muted">' + [it.sweet, it.note].filter(Boolean).map(esc).join(' · ') + '</div>' : '') + '</li>').join('') + '</ul>' +
    (o.note ? '<div class="small muted">หมายเหตุ: ' + esc(o.note) + '</div>' : '') +
    '<div class="row"><strong class="grow">฿' + money(o.total) + '</strong>' + (o.paymentMethod ? '<span class="small muted">' + METHOD_TH[o.paymentMethod] + '</span>' : '') + '</div>' +
    '<div class="acts">' +
      (o.status === 'pending' ? '<button class="btn-ok" onclick="openPayExisting(\'' + o.orderId + '\')">รับชำระ</button><button onclick="printById(\'' + o.orderId + '\')">' + ic('print') + 'บิล</button><button class="btn-bad" onclick="setStatus(\'' + o.orderId + '\',\'cancelled\')">ยกเลิก</button>' : '') +
      (o.status === 'paid' ? '<button class="btn-primary" onclick="setStatus(\'' + o.orderId + '\',\'served\')">' + ic('check') + 'เสิร์ฟแล้ว</button>' : '') +
      (o.status === 'paid' || o.status === 'served' ? '<button onclick="printById(\'' + o.orderId + '\')">' + ic('print') + 'ใบเสร็จ</button>' : '') +
    '</div></div>').join('') : '<div class="empty" style="grid-column:1/-1">ไม่มีออเดอร์</div>';
}
function printById(id) { const o = S.orders.find(x => x.orderId === id); if (o) showReceipt(o); }
async function setStatus(id, st) {
  if (st === 'cancelled' && !confirm('ยืนยันยกเลิกออเดอร์นี้?')) return;
  await call('updateOrderStatus', S.pin, id, st); loadOrders(true);
}
function beep() {
  if (!loadLocal('sound', true)) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, .18].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.2, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .15); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .16); });
  } catch (e) {}
}

/* =========================================================
 *  STAFF: MENU ADMIN
 * ========================================================= */
function renderMenuTable() {
  $('#menu-table').innerHTML = S.menu.length ? S.menu.map(m =>
    '<tr><td>' + (m.image ? '<img class="thumb" src="' + esc(m.image) + '" referrerpolicy="no-referrer">' : '<div class="thumb">' + ic('cup') + '</div>') + '</td>' +
    '<td><strong>' + esc(m.name) + '</strong></td><td>' + esc(m.category) + '</td>' +
    '<td class="right">฿' + money(m.price) + '</td>' +
    '<td class="small">' + (m.optionList || []).map(o => esc(o.name) + (o.add ? ' +' + o.add : '')).join(', ') + '</td>' +
    '<td><label class="switch" style="margin:0"><input type="checkbox" ' + (m.available ? 'checked' : '') + ' onchange="toggleAvail(\'' + esc(m.id) + '\',this.checked)"> ' + (m.available ? 'ขาย' : 'หมด') + '</label></td>' +
    '<td class="right" style="white-space:nowrap"><button class="btn-ghost btn-icon" title="แก้ไข" onclick="openMenuForm(\'' + esc(m.id) + '\')">' + ic('edit') + '</button> <button class="btn-ghost btn-icon" title="ลบ" onclick="delMenu(\'' + esc(m.id) + '\')">' + ic('trash') + '</button></td></tr>'
  ).join('') : '<tr><td colspan="7" class="empty">ยังไม่มีเมนู</td></tr>';
}
async function toggleAvail(id, on) {
  const m = S.menu.find(x => x.id === id); if (!m) return;
  S.menu = await call('saveMenuItem', S.pin, { ...m, available: on });
  renderMenuTable();
}
async function delMenu(id) {
  const m = S.menu.find(x => x.id === id);
  if (!confirm('ลบเมนู "' + (m ? m.name : '') + '" ?')) return;
  S.menu = await call('deleteMenuItem', S.pin, id); renderMenuTable();
}
function openMenuForm(id) {
  const m = S.menu.find(x => x.id === id) || { name: '', category: '', price: '', options: '', image: '', available: true, sort: (S.menu.length + 1) };
  const cats = categories().slice(1);
  const bg = modal(
    '<div class="row"><h3 class="grow">' + (id ? 'แก้ไขเมนู' : 'เพิ่มเมนูใหม่') + '</h3><button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
    '<div class="row" style="align-items:flex-start;gap:14px">' +
      '<div style="width:130px;flex:0 0 130px"><div id="mf-prev" class="thumb" style="width:130px;height:130px;margin-top:12px;overflow:hidden;border-radius:14px"></div>' +
      '<label style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px;border:1px solid var(--line);border-radius:10px;margin-top:8px;cursor:pointer;color:var(--ink);font-size:13px">' + ic('image') + ' อัปโหลดรูป<input type="file" accept="image/*" id="mf-file" class="hidden"></label></div>' +
      '<div class="grow"><label>ชื่อเมนู *</label><input id="mf-name" value="' + esc(m.name) + '">' +
      '<label>หมวดหมู่</label><input id="mf-cat" list="mf-cats" value="' + esc(m.category) + '" placeholder="เช่น กาแฟ"><datalist id="mf-cats">' + cats.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' +
      '<label>ราคา (บาท) *</label><input id="mf-price" type="number" min="0" step="0.5" value="' + esc(m.price) + '"></div></div>' +
    '<label>ตัวเลือก + ราคาเพิ่ม (คั่นด้วย , ) </label><input id="mf-opts" value="' + esc(m.options) + '" placeholder="ร้อน:0, เย็น:10, ปั่น:20">' +
    '<div class="small muted">ตัวอย่าง "ร้อน:0, เย็น:10, ปั่น:20" = ราคาเย็นเพิ่ม 10 บาท ปั่นเพิ่ม 20 บาท · เว้นว่างได้</div>' +
    '<label>หรือวางลิงก์รูปภาพ (URL)</label><input id="mf-img" value="' + esc(m.image) + '" placeholder="https://...">' +
    '<div class="row"><div class="grow"><label>ลำดับการแสดง</label><input id="mf-sort" type="number" value="' + esc(m.sort) + '"></div>' +
    '<div class="grow"><label>สถานะ</label><label class="switch"><input type="checkbox" id="mf-av" ' + (m.available ? 'checked' : '') + '> เปิดขาย</label></div></div>' +
    '<button class="btn-primary btn-lg" style="width:100%;margin-top:16px" id="mf-save">บันทึก</button>', { sticky: true });
  const prev = () => { const u = bg.querySelector('#mf-img').value.trim(); bg.querySelector('#mf-prev').innerHTML = u ? '<img src="' + esc(u) + '" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover">' : ic('cup'); };
  bg.querySelector('#mf-img').oninput = prev; bg.querySelector('#mf-cat').oninput = prev; prev();
  bg.querySelector('#mf-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = await resizeImage(f, 800);
      const url = await call('uploadImage', S.pin, { name: f.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data });
      bg.querySelector('#mf-img').value = url; prev(); toast('อัปโหลดรูปแล้ว');
    } catch (err) {}
  };
  bg.querySelector('#mf-save').onclick = async () => {
    const item = { id: id || '', name: bg.querySelector('#mf-name').value, category: bg.querySelector('#mf-cat').value || 'อื่นๆ', price: bg.querySelector('#mf-price').value,
      options: bg.querySelector('#mf-opts').value, image: bg.querySelector('#mf-img').value, available: bg.querySelector('#mf-av').checked, sort: bg.querySelector('#mf-sort').value };
    if (!item.name.trim()) return toast('กรุณาใส่ชื่อเมนู', true);
    if (item.price === '' || Number(item.price) < 0) return toast('กรุณาใส่ราคา', true);
    S.menu = await call('saveMenuItem', S.pin, item);
    closeModal(bg); renderMenuTable(); toast('บันทึกเมนูแล้ว');
  };
}
function resizeImage(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
    };
    img.onerror = () => reject(new Error('อ่านไฟล์รูปไม่ได้'));
    img.src = url;
  });
}

/* =========================================================
 *  STAFF: REPORT
 * ========================================================= */
function setRange(days) {
  const to = new Date(), from = new Date(); from.setDate(to.getDate() - days);
  const f = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  $('#rep-from').value = f(from); $('#rep-to').value = f(to); loadReport();
}
async function loadReport() {
  const r = await call('getReport', S.pin, $('#rep-from').value, $('#rep-to').value);
  const maxDay = Math.max(1, ...Object.values(r.byDay));
  const maxItem = Math.max(1, ...r.topItems.map(i => i.qty));
  const methods = Object.entries(r.byMethod);
  $('#rep-body').innerHTML =
    '<div class="stats">' +
      '<div class="stat"><div class="muted small">ยอดขายรวม</div><div class="v">฿' + money(r.total) + '</div></div>' +
      '<div class="stat"><div class="muted small">จำนวนบิล</div><div class="v">' + r.orderCount + '</div></div>' +
      '<div class="stat"><div class="muted small">เฉลี่ย/บิล</div><div class="v">฿' + money(r.avg) + '</div></div>' +
      '<div class="stat"><div class="muted small">ส่วนลดรวม</div><div class="v">฿' + money(r.discount) + '</div></div>' +
    '</div>' +
    '<div class="form-grid" style="gap:16px">' +
      '<div class="panel"><h3 style="margin-top:0">ช่องทางชำระ</h3>' + methods.map(([k, v]) => '<div class="sumrow"><span>' + METHOD_TH[k] + '</span><strong>฿' + money(v) + '</strong></div>').join('') + '</div>' +
      '<div class="panel"><h3 style="margin-top:0">ยอดขายรายวัน</h3>' + (Object.keys(r.byDay).sort().map(d => '<div class="small">' + d + ' <span style="float:right">฿' + money(r.byDay[d]) + '</span></div><div class="bar" style="width:' + (r.byDay[d] / maxDay * 100) + '%;margin-bottom:8px"></div>').join('') || '<div class="muted">ไม่มีข้อมูล</div>') + '</div>' +
    '</div>' +
    '<div class="panel"><h3 style="margin-top:0">เมนูขายดี</h3><table class="list"><thead><tr><th>#</th><th>เมนู</th><th style="width:40%"></th><th class="right">จำนวน</th><th class="right">ยอดเงิน</th></tr></thead><tbody>' +
      (r.topItems.map((it, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(it.name) + '</td><td><div class="bar" style="width:' + (it.qty / maxItem * 100) + '%"></div></td><td class="right">' + it.qty + '</td><td class="right">฿' + money(it.amount) + '</td></tr>').join('') || '<tr><td colspan="5" class="muted">ไม่มีข้อมูล</td></tr>') +
    '</tbody></table></div>';
}

/* =========================================================
 *  STAFF: SETTINGS
 * ========================================================= */
const SETTING_FIELDS = [
  ['shopName', 'ชื่อร้าน'], ['phone', 'เบอร์โทรร้าน'], ['address', 'ที่อยู่'], ['taxId', 'เลขผู้เสียภาษี'],
  ['promptpayId', 'PromptPay (เบอร์มือถือ / เลขบัตร ปชช.)'], ['promptpayName', 'ชื่อบัญชี PromptPay'],
  ['vatPercent', 'VAT % (ราคารวม VAT แล้ว, 0 = ไม่แสดง)', 'number'], ['servicePercent', 'Service charge %', 'number'],
  ['paperWidth', 'ขนาดกระดาษใบเสร็จ', 'select:58,80'], ['receiptFooter', 'ข้อความท้ายใบเสร็จ'],
  ['sweetLevels', 'ระดับความหวาน (คั่นด้วย ,)'], ['logoUrl', 'ลิงก์โลโก้ (เว้นว่าง = ใช้โลโก้ Dee Alert)'], ['receiptLogo', 'โลโก้บนใบเสร็จ', 'select:on,off'], ['adminPin', 'เปลี่ยน PIN ใหม่ (เว้นว่าง = ไม่เปลี่ยน)', 'password']
];
function renderSettings() {
  $('#set-form').innerHTML = SETTING_FIELDS.map(([k, t, type]) => {
    const v = k === 'adminPin' ? '' : (S.settings[k] || '');
    if (type && type.startsWith('select:')) return '<div><label>' + t + '</label><select id="st-' + k + '">' + type.slice(7).split(',').map(o => '<option ' + (o === String(v || (k === 'receiptLogo' ? 'on' : '')) ? 'selected' : '') + ' value="' + o + '">' + ({ on: 'แสดง', off: 'ไม่แสดง' }[o] || o + ' มม.') + '</option>').join('') + '</select></div>';
    return '<div><label>' + t + '</label><input id="st-' + k + '" type="' + (type || 'text') + '" value="' + esc(v) + '"' + (k === 'adminPin' ? ' inputmode="numeric" maxlength="8" autocomplete="new-password"' : '') + '></div>';
  }).join('');
  $('#cust-url').value = BOOT.appUrl + '?mode=customer&table=1';
}
async function saveSettingsForm() {
  const obj = {};
  SETTING_FIELDS.forEach(([k]) => obj[k] = $('#st-' + k).value.trim());
  if (obj.adminPin && !/^\d{4,8}$/.test(obj.adminPin)) return toast('PIN ต้องเป็นตัวเลข 4-8 หลัก', true);
  const data = await call('saveSettings', S.pin, obj);
  if (obj.adminPin) { S.pin = obj.adminPin; try { sessionStorage.setItem('cafepos_pin', S.pin); } catch (e) {} }
  onStaffData(data); renderSettings(); toast('บันทึกการตั้งค่าแล้ว');
}
function printTableQrs() {
  const n = Math.max(1, Math.min(60, parseInt($('#tbl-count').value) || 1));
  let html = '<div class="table-qrs">';
  for (let i = 1; i <= n; i++) {
    const u = qrDataUrl(BOOT.appUrl + '?mode=customer&table=' + i, 400);
    html += '<div class="tq"><img class="tl" src="' + logoSrc() + '"><img class="q" src="' + u + '"><div class="t">โต๊ะ ' + i + '</div><div class="s">Scan to order · สแกนเพื่อสั่ง</div></div>';
  }
  html += '</div>';
  const bg = modal('<div class="row"><h3 class="grow">QR โต๊ะ 1–' + n + '</h3><button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
    '<div class="preview" style="max-height:60vh">' + html + '</div><button class="btn-primary btn-lg" style="width:100%" id="tq-print">' + ic('print') + 'พิมพ์ (A4)</button>', { width: 760 });
  bg.querySelector('#tq-print').onclick = () => doPrint(html, 'A4');
}

/* =========================================================
 *  CUSTOMER MODE (สแกน QR ที่โต๊ะ)
 * ========================================================= */
async function startCustomer() {
  document.body.classList.add('customer');
  $('#cust').classList.remove('hidden');
  $('#c-table').textContent = S.table ? 'โต๊ะ ' + S.table : 'สั่งกลับบ้าน';
  try {
    const d = await call('getPublicData');
    S.settings = d.settings; S.menu = d.menu; applyLogo();
    $('#c-shop').textContent = S.settings.shopName; document.title = S.settings.shopName;
  } catch (e) { return; }
  S.cart = loadLocal('cart_' + S.table, []);
  const last = loadLocal('lastOrder_' + S.table, null);
  renderCust();
  if (last) trackOrder(last, true);
}
function renderCust() {
  renderCats($('#c-cats'), renderCust);
  const list = filteredMenu('');
  $('#c-grid').innerHTML = list.length ? list.map(m => itemCard(m, false)).join('') : '<div class="empty">ยังไม่มีเมนู</div>';
  $('#c-grid').querySelectorAll('.card').forEach(c => c.onclick = () => openItemModal(c.dataset.id, renderCustBar));
  renderCustBar();
}
function renderCustBar() {
  saveLocal('cart_' + S.table, S.cart);
  const n = S.cart.reduce((a, c) => a + c.qty, 0);
  $('#c-bar').classList.toggle('hidden', !n);
  $('#c-count').textContent = n;
  $('#c-total').textContent = '฿' + money(calcTotals(cartSubtotal(), 0).total);
}
let custCartBg = null;
function openCustCart() {
  custCartBg = modal('<div id="cc-body"></div>');
  renderCustCartModal();
}
function renderCustCartModal() {
  renderCustBar();
  if (!custCartBg || !custCartBg.isConnected) return;
  if (!S.cart.length) { closeModal(custCartBg); return; }
  const t = calcTotals(cartSubtotal(), 0);
  custCartBg.querySelector('#cc-body').innerHTML =
    '<div class="row"><h3 class="grow">ตะกร้าของคุณ' + (S.table ? ' · โต๊ะ ' + esc(S.table) : '') + '</h3><button class="btn-ghost btn-icon" onclick="closeModal()">' + ic('x') + '</button></div>' +
    cartItemsHtml() +
    (t.service ? '<div class="sumrow small muted" style="margin-top:8px"><span>Service ' + esc(S.settings.servicePercent) + '%</span><span>' + money(t.service) + '</span></div>' : '') +
    '<div class="sumrow total"><span>รวม</span><span>฿' + money(t.total) + '</span></div>' +
    (!S.table ? '<label>ชื่อผู้สั่ง *</label><input id="cc-name" maxlength="20" placeholder="ชื่อเล่น สำหรับเรียกรับ">' : '') +
    '<label>หมายเหตุถึงร้าน</label><input id="cc-note" maxlength="200">' +
    '<button class="btn-primary btn-lg" style="width:100%;margin-top:14px" id="cc-send">ยืนยันสั่ง</button>';
  custCartBg.querySelector('#cc-send').onclick = sendCustOrder;
}
async function sendCustOrder() {
  const name = $('#cc-name') ? $('#cc-name').value.trim() : '';
  if (!S.table && !name) return toast('กรุณาใส่ชื่อ', true);
  const btn = $('#cc-send'); btn.disabled = true;
  try {
    const o = await call('createCustomerOrder', { table: S.table || name, items: cartPayload(), note: $('#cc-note').value });
    S.cart = []; renderCustBar(); closeAllModals();
    saveLocal('lastOrder_' + S.table, o.orderId);
    lastSt = o.status;
    showCustDone(o);
    trackOrder(o.orderId, false, true);
  } catch (e) { btn.disabled = false; }
}
function showCustDone(o) {
  const paid = o.status === 'paid' || o.status === 'served';
  const bg = modal(
    '<div class="done-box"><img class="logo-img" src="' + logoSrc() + '" style="width:72px;height:72px;margin:0 auto 10px"><div class="state" style="' + (o.status === 'cancelled' ? 'background:var(--bad-soft);color:var(--bad)' : '') + '">' + ic(o.status === 'cancelled' ? 'x' : paid ? 'check' : 'clock') + '</div>' +
    '<h3>' + (o.status === 'cancelled' ? 'ออเดอร์ถูกยกเลิก' : paid ? (o.status === 'served' ? 'เสิร์ฟแล้ว ขอบคุณค่ะ' : 'ชำระเงินแล้ว กำลังเตรียม') : 'ส่งออเดอร์แล้ว!') + '</h3>' +
    '<div class="muted">หมายเลขคิว</div><div class="big">' + esc(o.queue) + '</div>' +
    '<div style="margin:10px 0;font-size:20px">ยอดชำระ <strong>฿' + money(o.total) + '</strong></div>' +
    (o.status === 'pending' ? '<p class="muted small">ชำระที่เคาน์เตอร์ หรือสแกนจ่ายด้านล่าง แล้วแสดงสลิปกับพนักงาน</p>' + (S.settings.promptpayId ? promptPayBox(o.total) : '') : '') +
    '<button class="btn-ghost" style="width:100%;margin-top:14px" onclick="closeModal()">สั่งเพิ่ม</button></div>', { sticky: true });
  return bg;
}
/* ติดตามสถานะออเดอร์ล่าสุดของลูกค้า ทุก 10 วินาที */
let trackTimer = null, lastSt = null;
async function trackOrder(orderId, first, waitOnly) {
  clearTimeout(trackTimer);
  if (!waitOnly) {
    try {
      const st = await api('getOrderStatus', orderId);
      if (!st) { saveLocal('lastOrder_' + S.table, null); return; }
      const changed = lastSt !== st.status;
      lastSt = st.status;
      if (first ? st.status !== 'served' && st.status !== 'cancelled' : changed) { closeAllModals(); showCustDone(st); }
      if (st.status === 'served' || st.status === 'cancelled') { saveLocal('lastOrder_' + S.table, null); return; }
    } catch (e) {}
  }
  trackTimer = setTimeout(() => trackOrder(orderId), 10000);
}

/* =========================================================
 *  DEMO MODE (เปิดไฟล์นี้ในเบราว์เซอร์ตรงๆ เพื่อทดลอง UI)
 * ========================================================= */
const Demo = (() => {
  const KEY = 'cafepos_demo_db';
  let db = null;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!db) db = {
    settings: { shopName: 'Dee Alert ดีอะเลิร์ท', address: '123 ถ.สุขุมวิท กรุงเทพฯ', phone: '02-123-4567', taxId: '', promptpayId: '0812345678', promptpayName: 'ร้าน เดโม่ คาเฟ่',
      vatPercent: '7', servicePercent: '0', receiptFooter: 'ขอบคุณค่ะ · Good ideas brew better days', paperWidth: '80', adminPin: '1234', sweetLevels: 'หวานปกติ,หวานน้อย,หวาน 50%,ไม่หวาน,หวานมาก' },
    menu: [['อเมริกาโน่','กาแฟ',45,'ร้อน:0, เย็น:10, ปั่น:20'],['ลาเต้','กาแฟ',55,'ร้อน:0, เย็น:10, ปั่น:20'],['คาปูชิโน่','กาแฟ',55,'ร้อน:0, เย็น:10, ปั่น:20'],['มอคค่า','กาแฟ',60,'ร้อน:0, เย็น:10, ปั่น:20'],
      ['ชาไทย','ชา',45,'เย็น:0, ปั่น:10'],['ชาเขียวมัทฉะ','ชา',60,'ร้อน:0, เย็น:5, ปั่น:15'],['โกโก้','นม & โกโก้',50,'ร้อน:0, เย็น:5, ปั่น:15'],['อิตาเลียนโซดา','โซดา',45,''],['ครัวซองต์','เบเกอรี่',65,'']]
      .map((r, i) => ({ id: 'M' + (i + 1), name: r[0], category: r[1], price: r[2], options: r[3], image: '', available: true, sort: i + 1 })),
    orders: [], items: []
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const pin = p => { if (String(p) !== db.settings.adminPin) throw new Error('PIN ไม่ถูกต้อง'); };
  const menu = () => db.menu.map(m => ({ ...m, optionList: parseOptions(m.options) })).sort((a, b) => a.sort - b.sort);
  const now = () => { const d = new Date(); return today() + ' ' + d.toTimeString().slice(0, 8); };
  const detail = id => { const o = db.orders.find(x => x.orderId === id); return o ? { ...o, items: db.items.filter(i => i.orderId === id) } : null; };
  const tot = (sub, disc) => { const d = Math.max(0, Math.min(sub, Number(disc) || 0)); const sv = r2((sub - d) * (Number(db.settings.servicePercent) || 0) / 100); return { discount: r2(d), service: sv, total: r2(sub - d + sv) }; };
  function create(p) {
    const lines = p.items.map(it => { const m = db.menu.find(x => x.id === it.itemId); const add = (parseOptions(m.options).find(o => o.name === it.option) || {}).add || 0; const u = r2(m.price + add); return { itemId: m.id, name: m.name, option: it.option || '', sweet: it.sweet || '', qty: it.qty, unitPrice: u, lineTotal: r2(u * it.qty), note: it.note || '' }; });
    const sub = r2(lines.reduce((a, l) => a + l.lineTotal, 0)); const t = tot(sub, p.discount);
    const prefix = today().slice(2).replace(/-/g, ''); const q = db.orders.filter(o => o.orderId.startsWith(prefix)).length + 1;
    const id = prefix + '-' + String(q).padStart(4, '0'); const ts = now();
    const method = p.paid ? (p.paymentMethod || 'cash') : ''; const rec = p.paid ? (method === 'cash' ? Number(p.received) : t.total) : '';
    if (p.paid && method === 'cash' && rec < t.total) throw new Error('รับเงินไม่พอ');
    db.orders.push({ orderId: id, queue: q, createdAt: ts, source: p.source, table: p.table || '', subtotal: sub, ...t, paymentMethod: method, received: rec, change: p.paid ? r2(rec - t.total) : '', status: p.paid ? 'paid' : 'pending', paidAt: p.paid ? ts : '', note: p.note || '' });
    lines.forEach(l => db.items.push({ orderId: id, createdAt: ts, ...l })); save(); return detail(id);
  }
  return {
    __reload: () => { try { const x = JSON.parse(localStorage.getItem(KEY)); if (x) db = x; } catch (e) {} },
    getPublicData: () => ({ settings: { ...db.settings, adminPin: undefined }, menu: menu().filter(m => m.available) }),
    login: p => { pin(p); return { settings: { ...db.settings, adminPin: undefined }, menu: menu() }; },
    getStaffData: p => { pin(p); return { settings: { ...db.settings, adminPin: undefined }, menu: menu() }; },
    createCustomerOrder: p => create({ ...p, source: 'customer', paid: false }),
    createPosOrder: (p0, p) => { pin(p0); return create({ ...p, source: 'pos' }); },
    getOrderStatus: id => { const o = db.orders.find(x => x.orderId === id); return o ? { orderId: o.orderId, queue: o.queue, status: o.status, total: o.total } : null; },
    payOrder: (p0, id, pay) => { pin(p0); const o = db.orders.find(x => x.orderId === id); const t = tot(o.subtotal, pay.discount); const rec = pay.paymentMethod === 'cash' ? Number(pay.received) : t.total; if (rec < t.total) throw new Error('รับเงินไม่พอ'); Object.assign(o, t, { paymentMethod: pay.paymentMethod, received: rec, change: r2(rec - t.total), status: 'paid', paidAt: now() }); save(); return detail(id); },
    updateOrderStatus: (p0, id, st) => { pin(p0); db.orders.find(x => x.orderId === id).status = st; save(); return detail(id); },
    getOrders: (p0, d) => { pin(p0); return db.orders.filter(o => o.createdAt.slice(0, 10) === d || o.status === 'pending').map(o => detail(o.orderId)).reverse(); },
    saveMenuItem: (p0, it) => { pin(p0); const row = { ...it, id: it.id || ('M' + Date.now()), price: Number(it.price), sort: Number(it.sort) || 0 }; delete row.optionList; const i = db.menu.findIndex(m => m.id === row.id); i >= 0 ? db.menu[i] = row : db.menu.push(row); save(); return menu(); },
    deleteMenuItem: (p0, id) => { pin(p0); db.menu = db.menu.filter(m => m.id !== id); save(); return menu(); },
    uploadImage: (p0, f) => { pin(p0); return 'data:image/jpeg;base64,' + f.data; },
    saveSettings: (p0, obj) => { pin(p0); Object.keys(obj).forEach(k => { if (k === 'adminPin' && !obj[k]) return; db.settings[k] = obj[k]; }); save(); return { settings: { ...db.settings, adminPin: undefined }, menu: menu() }; },
    getReport: (p0, from, to) => {
      pin(p0); const os = db.orders.filter(o => o.createdAt.slice(0, 10) >= from && o.createdAt.slice(0, 10) <= to && (o.status === 'paid' || o.status === 'served'));
      const r = { orderCount: os.length, total: 0, discount: 0, byMethod: { cash: 0, promptpay: 0, card: 0 }, byDay: {}, topItems: [] }; const im = {};
      os.forEach(o => { r.total += o.total; r.discount += o.discount; r.byMethod[o.paymentMethod] += o.total; const d = o.createdAt.slice(0, 10); r.byDay[d] = (r.byDay[d] || 0) + o.total;
        db.items.filter(i => i.orderId === o.orderId).forEach(i => { im[i.name] = im[i.name] || { name: i.name, qty: 0, amount: 0 }; im[i.name].qty += i.qty; im[i.name].amount += i.lineTotal; }); });
      r.topItems = Object.values(im).sort((a, b) => b.qty - a.qty); r.avg = os.length ? r2(r.total / os.length) : 0; return r;
    }
  };
})();

/* =========================================================
 *  BOOT
 * ========================================================= */
(async function init() {
  applyLogo();
  if (!IS_LIVE) {
    const b = document.createElement('div'); b.className = 'demo-flag';
    b.textContent = 'โหมดทดลอง · ยังไม่ได้ใส่ apiUrl ใน config.js';
    document.body.appendChild(b);
  }
  if (S.mode === 'customer') return startCustomer();
  let saved = ''; try { saved = sessionStorage.getItem('cafepos_pin') || ''; } catch (e) {}
  if (saved) {
    try { const d = await api('login', saved); S.pin = saved; onStaffData(d); return startStaff(); } catch (e) {}
  }
  applyLogo();
  try { const d = await api('getPublicData'); S.settings = d.settings; applyLogo(); $('#login-shop').textContent = d.settings.shopName; } catch (e) {}
  showLogin();
})();
