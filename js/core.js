/**
 * core.js — ฟังก์ชันกลาง (ไม่ผูกกับ UI / ฐานข้อมูล) ทดสอบได้ใน Node
 * ราคา, ตัวเลือก ร้อน/เย็น/ปั่น, PromptPay/EMVCo QR
 */

export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const r2 = n => Math.round(Number(n) * 100) / 100;
export const money = n => (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pad2 = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };

/* ---------------- เมนู / ตัวเลือก ---------------- */

/** "ร้อน:0, เย็น:+10, ปั่น:20" → [{name:'ร้อน',add:0}, ...] */
export function parseOptions(str) {
  return String(str || '').split(/[,|\n]/).map(x => x.trim()).filter(Boolean).map(x => {
    const [n, a] = x.split(':');
    return { name: n.trim(), add: Number(String(a || '0').replace('+', '').trim()) || 0 };
  });
}

/** จัดกลุ่มตัวเลือกเป็น hot / iced / blended / other เพื่อวิเคราะห์ */
export function tempOf(option) {
  const s = String(option || '').toLowerCase();
  if (!s) return 'other';
  if (/ปั่น|frapp|blend|smooth/.test(s)) return 'blended';
  if (/เย็น|iced|ice|cold/.test(s)) return 'iced';
  if (/ร้อน|hot/.test(s)) return 'hot';
  return 'other';
}
export const TEMP_LABEL = { hot: 'ร้อน', iced: 'เย็น', blended: 'ปั่น', other: 'ไม่ระบุ' };

export function calcTotals(subtotal, discount, settings = {}) {
  const d = Math.max(0, Math.min(subtotal, Number(discount) || 0));
  const service = r2((subtotal - d) * (Number(settings.servicePercent) || 0) / 100);
  return { subtotal: r2(subtotal), discount: r2(d), service, total: r2(subtotal - d + service) };
}

/** ท็อปปิ้งที่เมนูนี้เลือกได้ (m.addons: ชื่อคั่นด้วย , · ไม่กำหนด = ได้ทุกอย่าง · '' = ไม่มี) */
export function allowedToppings(m, toppings) {
  const all = parseOptions(toppings);
  if (m.addons == null) return all;
  const ok = String(m.addons).split(',').map(x => x.trim()).filter(Boolean);
  return all.filter(t => ok.includes(t.name));
}

/* ---------------- กลุ่มตัวเลือกเพิ่มเติม (ร้านตั้งเอง) ----------------
 * settings.optionGroups = [{ id, name, multi: เลือกได้หลายอย่าง, required: ต้องเลือก, choices: [{name, add}] }]
 * menu.groups = [id, ...]  (กลุ่มที่ใช้กับเมนูนี้)
 */
export const groupsOf = (m, allGroups) => (Array.isArray(m.groups) ? m.groups : [])
  .map(id => (allGroups || []).find(g => g && g.id === id)).filter(g => g && Array.isArray(g.choices) && g.choices.length);
/** ค่าเริ่มต้น: กลุ่มที่ "ต้องเลือก" แบบเลือก 1 อย่าง → ตัวเลือกแรก */
export const defaultChoices = (m, allGroups) => groupsOf(m, allGroups).filter(g => g.required && !g.multi).map(g => ({ gid: g.id, name: g.choices[0].name }));
/** ถามระดับความหวานไหม (ตั้งรายเมนูได้ ถ้าไม่ตั้ง = ถามเฉพาะเครื่องดื่ม) */
export const asksSweet = m => m.askSweet === false ? false : m.askSweet === true ? true : !/เบเกอรี่|ขนม|อาหาร|bakery|food|cake/i.test(m.category || '');

/** ราคาต่อแก้วของแต่ละตัวเลือก → [{name, add, price}] */
/* ---------------- ช่องทางขาย (หน้าร้าน / Grab / LINE MAN) ----------------
 * ch = { key, name, markup: % บวกเพิ่มจากราคาหน้าร้าน, round: ปัดขึ้นทีละ (บาท), gp: % ค่าธรรมเนียมแอป }
 * ราคาเฉพาะเมนู: m.channelPrices[ch.key][ชื่อตัวเลือก หรือ '-'] (เว้นว่าง = คำนวณจาก %)
 */
export const isDelivery = ch => !!(ch && ch.key && ch.key !== 'store');
export const roundUp = (n, step = 1) => step > 0 ? Math.ceil(Number(n) / step - 1e-9) * step : r2(n);
export const optKey = name => name || '-';
/** ราคาหน้าร้านต่อแก้ว (ราคาฐาน + ส่วนเพิ่มของตัวเลือก) */
export const storePrice = (m, optName) => r2(Number(m.price) + ((parseOptions(m.options).find(o => o.name === optName) || {}).add || 0));
/** ราคาอัตโนมัติจาก % (ไม่สนราคาที่กำหนดเอง) */
export const autoChannelPrice = (m, optName, ch) => isDelivery(ch) ? roundUp(storePrice(m, optName) * (1 + (Number(ch.markup) || 0) / 100), Number(ch.round) || 1) : storePrice(m, optName);
/** ราคาที่ใช้จริงในช่องทางนั้น */
export function channelPrice(m, optName, ch) {
  if (!isDelivery(ch)) return storePrice(m, optName);
  const ov = m.channelPrices && m.channelPrices[ch.key] && m.channelPrices[ch.key][optKey(optName)];
  if (ov !== undefined && ov !== null && ov !== '' && Number(ov) >= 0) return r2(Number(ov));
  return autoChannelPrice(m, optName, ch);
}
/** ราคาท็อปปิ้งในช่องทางเดลิเวอรี่ (บวก % เดียวกัน ปัดขึ้นเป็นบาท) */
/** ราคาท็อปปิ้งอัตโนมัติในช่องทางเดลิเวอรี่ (บวก % เดียวกับเมนู ปัดขึ้นเป็นบาท) */
export const autoAddonPrice = (price, ch) => isDelivery(ch) ? roundUp(Number(price) * (1 + (Number(ch.markup) || 0) / 100), 1) : Number(price);
/** ราคาท็อปปิ้งที่ใช้จริง: ใช้ราคาที่ตั้งเองใน ch.toppingPrices[ชื่อ] ก่อน ถ้าไม่ได้ตั้งค่อยคำนวณจาก % */
export function channelAddonPrice(price, ch, name) {
  if (!isDelivery(ch)) return Number(price);
  const ov = ch.toppingPrices && name != null ? ch.toppingPrices[name] : undefined;
  if (ov !== undefined && ov !== null && ov !== '' && Number(ov) >= 0) return r2(Number(ov));
  return autoAddonPrice(price, ch);
}
/** ค่า GP และยอดสุทธิ */
export const gpOf = (total, ch) => { const gp = isDelivery(ch) ? Number(ch.gp) || 0 : 0; const amt = r2(total * gp / 100); return { gpPercent: gp, gpAmount: amt, net: r2(total - amt) }; };

/** ราคาต่อแก้วของแต่ละตัวเลือก → [{name, add, price}] (ตามช่องทาง ถ้าระบุ) */
export const optionPrices = (m, ch) => parseOptions(m.options).map(o => ({ ...o, price: channelPrice(m, o.name, ch) }));

/**
 * คำนวณรายการจากเมนูปัจจุบัน (ราคาจริงจากฐานข้อมูล ไม่ใช้ราคาที่ส่งมา)
 * items: [{itemId, option, addons:[ชื่อท็อปปิ้ง], sweet, note, qty}]  menuMap: {id: menuItem}
 * opts.toppings: รายการท็อปปิ้งของร้าน "เพิ่มช็อต:15, เพิ่มน้ำผึ้ง:10"
 */
export function priceLines(items, menuMap, { requireAvailable = true, toppings = '', channel = null, groups = [], allowFree = false } = {}) {
  if (!Array.isArray(items) || !items.length) throw new Error('ยังไม่มีรายการสินค้า');
  if (items.length > 50) throw new Error('รายการมากเกินไป');
  return items.map(it => {
    const m = menuMap[it.itemId];
    if (!m) throw new Error('ไม่พบเมนู (อาจถูกลบไปแล้ว) กรุณารีเฟรช');
    if (requireAvailable && m.available === false) throw new Error('"' + m.name + '" หมดชั่วคราว');
    const qty = Math.max(1, Math.min(99, Math.floor(Number(it.qty) || 1)));
    let add = 0, option = '';
    if (it.option) {
      const o = parseOptions(m.options).find(x => x.name === it.option);
      if (!o) throw new Error('ตัวเลือกของ "' + m.name + '" ไม่ถูกต้อง');
      add = o.add; option = o.name;
    }
    const allowed = allowedToppings(m, toppings);
    const addons = [...new Set((it.addons || []).map(a => typeof a === 'string' ? a : a && a.name))].filter(Boolean).map(name => {
      const t = allowed.find(x => x.name === name);
      if (!t) throw new Error('ท็อปปิ้ง "' + name + '" ใช้กับ "' + m.name + '" ไม่ได้');
      return { name: t.name, price: channelAddonPrice(t.add, channel, t.name) };
    });
    // ตัวเลือกเพิ่มเติม
    const mg = groupsOf(m, groups);
    const picked = Array.isArray(it.choices) ? it.choices : [];
    const choices = [];
    for (const g of mg) {
      const mine = [...new Set(picked.filter(c => c && c.gid === g.id).map(c => c.name))];
      if (!g.multi && mine.length > 1) throw new Error('"' + g.name + '" เลือกได้ 1 อย่าง');
      if (g.required && !mine.length) throw new Error('กรุณาเลือก "' + g.name + '" ของ ' + m.name);
      mine.forEach(n => {
        const c = g.choices.find(x => x.name === n);
        if (!c) throw new Error('ตัวเลือก "' + n + '" ไม่มีใน ' + g.name);
        choices.push({ gid: g.id, group: g.name, name: c.name, price: channelAddonPrice(Number(c.add) || 0, channel, null) });
      });
    }
    if (picked.some(c => c && !mg.some(g => g.id === c.gid))) throw new Error('ตัวเลือกของ "' + m.name + '" ไม่ถูกต้อง กรุณาเลือกใหม่');
    const addonTotal = r2(addons.reduce((a, x) => a + x.price, 0) + choices.reduce((a, x) => a + x.price, 0));
    const unitPrice = r2(channelPrice(m, option, channel) + addonTotal);
    void add;
    return {
      itemId: m.id, name: m.name, category: m.category || '', option, temp: tempOf(option), addons, choices,
      sweet: String(it.sweet || '').slice(0, 30), note: String(it.note || '').slice(0, 100),
      qty, unitPrice, lineTotal: r2(unitPrice * qty),
      ...(allowFree && it.free ? { free: true, card: !!it.card, listPrice: unitPrice, unitPrice: 0, lineTotal: 0 } : {})
    };
  });
}

const addonText = l => (l.choices && l.choices.length ? ' [' + l.choices.map(c => c.name).join(', ') + ']' : '') + (l.addons && l.addons.length ? ' + ' + l.addons.map(a => a.name).join(' + ') : '');
export const itemsText = lines => lines.map(l => l.name + (l.option ? ' (' + l.option + ')' : '') + addonText(l) + ' x' + l.qty + (l.free ? ' [แถม]' : '')).join(', ');

/** คีย์ลูกค้า: เบอร์โทร (ตัวเลขล้วน) หรือชื่อ (ตัวเล็ก) */
export function customerKey(s) {
  const raw = String(s || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 9) return 'tel:' + digits.replace(/^66/, '0');
  return 'name:' + raw.toLowerCase().replace(/\s+/g, ' ');
}

/* ---------------- สะสมแก้ว (ซื้อครบ N แก้ว แถม 1) ----------------
 * members/{เบอร์} = { name, cups: แก้วที่สะสมอยู่รอบนี้, total: แก้วสะสมทั้งหมด, redeemed: จำนวนแก้วแถมที่รับไป }
 * order.loyalty   = { phone, earned, free, used, goal, before, after }
 */
export const loyaltyCfg = (s = {}) => ({ on: s.loyaltyOn !== 'off', goal: Math.max(1, Math.floor(Number(s.loyaltyGoal)) || 10) });
/** เบอร์สมาชิก (ตัวเลขล้วน 0xxxxxxxxx) หรือ '' ถ้าไม่ใช่เบอร์โทร */
export function memberPhone(s) {
  const k = customerKey(s);
  const p = k.startsWith('tel:') ? k.slice(4) : '';
  return /^0\d{8,9}$/.test(p) ? p : '';
}
/** เมนูนี้นับแก้วไหม (ตั้งรายเมนูได้ ถ้าไม่ตั้ง = นับทุกอย่างยกเว้นขนม/อาหาร) */
export const countsCup = m => !m ? false : m.loyalty === true || m.loyalty === false ? m.loyalty : !/เบเกอรี่|ขนม|อาหาร|bakery|food|cake|snack/i.test(m.category || '');
export const earnedCups = (lines, menuMap = {}) => (lines || []).reduce((a, l) => a + (!l.free && countsCup(menuMap[l.itemId] || l) ? Number(l.qty) || 0 : 0), 0);
/* แก้วแถม = รายการปกติที่ลูกค้าเลือกเอง แต่ราคา 0: { free: true, card: true=บัตรกระดาษ / false=แก้วสะสมจากเบอร์, listPrice: ราคาเต็ม } */
export const telQty = lines => (lines || []).reduce((a, l) => a + (l.free && !l.card ? Number(l.qty) || 0 : 0), 0);
export const cardQty = lines => (lines || []).reduce((a, l) => a + (l.card ? Number(l.qty) || 0 : 0), 0);
export const canBeFree = (l, menuMap = {}) => !l.free && countsCup(menuMap[l.itemId] || l);
/** ทำ 1 แก้วของรายการที่ i ให้ฟรี (แยกบรรทัดถ้ามีหลายแก้ว) */
export function markFree(lines, i, card) {
  const l = lines[i], out = lines.slice(), f = { ...l, qty: 1, free: true, card: !!card, listPrice: l.unitPrice, unitPrice: 0, lineTotal: 0 };
  l.qty > 1 ? out.splice(i, 1, { ...l, qty: l.qty - 1, lineTotal: r2(l.unitPrice * (l.qty - 1)) }, f) : out.splice(i, 1, f);
  return out;
}
/** คืนรายการแถมเป็นราคาปกติ (test = เลือกเฉพาะบางรายการ) */
export const unfree = (lines, test = () => true) => lines.map((l, i) => {
  if (!l.free || l.listPrice == null || !test(l, i)) return l;
  const { free, card, listPrice, ...o } = l;
  return { ...o, unitPrice: listPrice, lineTotal: r2(listPrice * l.qty) };
});
/** op: earn = ชำระเงิน, void = ยกเลิกบิล (คืนแต้ม), restore = กู้คืนบิล → ข้อมูลสมาชิกใหม่ */
export function applyLoyalty(member, loy, op = 'earn') {
  const m = { name: '', cups: 0, total: 0, redeemed: 0, ...(member || {}) };
  const sign = op === 'void' ? -1 : 1;
  const cups = m.cups + sign * (loy.earned - loy.used);
  if (op === 'earn' && loy.used && cups < 0) throw new Error('แก้วสะสมไม่พอแลกแก้วแถม (อาจแลกไปแล้วจากเครื่องอื่น)');
  return { name: m.name || String(loy.name || '').slice(0, 40), cups, total: Math.max(0, m.total + sign * loy.earned), redeemed: Math.max(0, m.redeemed + sign * loy.free) };
}

/* ---------------- EMVCo / PromptPay ---------------- */

export function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;

/** QR PromptPay จากเบอร์มือถือ / เลขบัตร ปชช. / e-Wallet */
export function promptPayPayload(target, amount) {
  let id = String(target || '').replace(/\D/g, '');
  if (!id) return '';
  let tag;
  if (id.length >= 15) tag = '03';
  else if (id.length >= 13) tag = '02';
  else { tag = '01'; id = ('0000000000000' + id.replace(/^0/, '66')).slice(-13); }
  const merchant = tlv('00', 'A000000677010111') + tlv(tag, id);
  // เรียง tag จากน้อยไปมากตามมาตรฐาน EMVCo
  let p = tlv('00', '01') + tlv('01', amount > 0 ? '12' : '11') + tlv('29', merchant) + tlv('53', '764');
  if (amount > 0) p += tlv('54', Number(amount).toFixed(2));
  p += tlv('58', 'TH') + '6304';
  return p + crc16(p);
}

/** แยก TLV ระดับบนสุดของ EMV payload → [{id, value}] หรือ null ถ้าผิดรูปแบบ */
export function parseTLV(s) {
  const out = []; let i = 0;
  s = String(s || '');
  while (i < s.length) {
    if (i + 4 > s.length) return null;
    const id = s.slice(i, i + 2), len = parseInt(s.slice(i + 2, i + 4), 10);
    if (!/^\d{2}$/.test(id) || isNaN(len) || i + 4 + len > s.length) return null;
    out.push({ id, value: s.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return out;
}

/** ตรวจว่าเป็น QR ชำระเงินมาตรฐาน EMVCo (Thai QR / PromptPay) และ CRC ถูกต้อง */
export function emvInfo(payload) {
  const s = String(payload || '').trim();
  if (!s.startsWith('000201')) return { valid: false, reason: 'ไม่ใช่ QR ชำระเงินมาตรฐาน (EMVCo)' };
  const t = parseTLV(s);
  if (!t) return { valid: false, reason: 'รูปแบบ QR ไม่ถูกต้อง' };
  const crcTag = t[t.length - 1];
  if (!crcTag || crcTag.id !== '63') return { valid: false, reason: 'ไม่พบ CRC' };
  if (crc16(s.slice(0, -4)) !== crcTag.value.toUpperCase()) return { valid: false, reason: 'CRC ไม่ตรง (สแกนไม่ครบ)' };
  const get = id => (t.find(x => x.id === id) || {}).value || '';
  const kind = get('29') ? 'PromptPay' : get('30') ? 'Bill Payment (QR ร้านค้า)' : 'Thai QR';
  return { valid: true, kind, name: get('59'), amount: get('54'), currency: get('53') };
}

/** ใส่ยอดเงินลงใน QR ร้านค้าเดิม (เปลี่ยนเป็น dynamic QR) */
export function emvWithAmount(payload, amount) {
  const info = emvInfo(payload);
  if (!info.valid) return '';
  let t = parseTLV(payload).filter(x => x.id !== '63' && x.id !== '54');
  t = t.map(x => x.id === '01' ? { id: '01', value: amount > 0 ? '12' : '11' } : x);
  if (amount > 0) {
    const amt = { id: '54', value: Number(amount).toFixed(2) };
    const at = t.findIndex(x => Number(x.id) > 54);
    at < 0 ? t.push(amt) : t.splice(at, 0, amt);
  }
  const body = t.map(x => tlv(x.id, x.value)).join('') + '6304';
  return body + crc16(body);
}
