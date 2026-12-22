/**
 * analytics.js — วิเคราะห์ยอดขาย (pure functions, ทดสอบใน Node ได้)
 * input: orders ที่ normalize แล้ว (มี createdAtMs, items[], total, status ...)
 */
import { r2, tempOf } from './core.js';

export const SLOTS = [
  { key: 'early', label: 'เช้าตรู่', range: '06–08', from: 6, to: 8 },
  { key: 'morning', label: 'เช้า', range: '08–10', from: 8, to: 10 },
  { key: 'late', label: 'สาย', range: '10–12', from: 10, to: 12 },
  { key: 'noon', label: 'เที่ยง–บ่าย', range: '12–15', from: 12, to: 15 },
  { key: 'after', label: 'บ่ายแก่', range: '15–18', from: 15, to: 18 },
  { key: 'evening', label: 'เย็น–ค่ำ', range: '18–24', from: 18, to: 24 },
  { key: 'night', label: 'ดึก', range: '00–06', from: 0, to: 6 }
];
export const slotOf = h => SLOTS.find(s => h >= s.from && h < s.to) || SLOTS[SLOTS.length - 1];
export const DOW = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];   // จันทร์ = 0
const dowOf = d => (d.getDay() + 6) % 7;
const TEMPS = ['iced', 'hot', 'blended'];
const emptyTemp = () => ({ hot: 0, iced: 0, blended: 0, other: 0 });
const isSold = o => o.status === 'paid' || o.status === 'served';

function tempShare(t) {
  const drinks = t.hot + t.iced + t.blended;
  const pct = k => drinks ? Math.round(t[k] / drinks * 1000) / 10 : 0;
  return { ...t, drinks, pct: { hot: pct('hot'), iced: pct('iced'), blended: pct('blended') }, top: drinks ? TEMPS.slice().sort((a, b) => t[b] - t[a])[0] : '' };
}
function addTemp(t, it) { t[it.temp || tempOf(it.option)] += Number(it.qty) || 0; }
function topN(map, n) { return Object.values(map).sort((a, b) => b.qty - a.qty || b.amount - a.amount).slice(0, n); }

/**
 * @param orders   ออเดอร์ทั้งหมดในช่วงวันที่
 * @param opts     { regularMin: จำนวนครั้งขั้นต่ำที่นับเป็นลูกค้าประจำ, bigOrderMin: จำนวนแก้ว/ชิ้นที่นับเป็นบิลใหญ่ }
 */
export function analyze(orders, opts = {}) {
  const regularMin = opts.regularMin || 3;
  const bigOrderMin = opts.bigOrderMin || 3;
  const sold = orders.filter(isSold);
  const voided = orders.filter(o => o.status === 'cancelled' && o.voidPrev);

  const k = { total: 0, count: sold.length, discount: 0, items: 0, cups: 0, free: 0, freeCard: 0, freeValue: 0 };
  const byMethod = { cash: 0, promptpay: 0, card: 0, platform: 0 };
  const byChannel = {};   // key → {key, name, orders, gross, gp, net}
  let netTotal = 0, gpTotal = 0;
  const byDay = {};
  const hourly = Array.from({ length: 24 }, (_, h) => ({ h, orders: 0, revenue: 0, items: 0 }));
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const dayCount = {};                                     // จำนวนวันจริงของแต่ละ dow (เพื่อหาค่าเฉลี่ย)
  const slot = Object.fromEntries(SLOTS.map(s => [s.key, { ...s, orders: 0, revenue: 0, items: {}, temp: emptyTemp() }]));
  const items = {};
  const temp = emptyTemp();
  const bigTemp = emptyTemp(); let bigCount = 0;
  const cust = {};

  for (const o of sold) {
    const d = new Date(o.createdAtMs);
    const h = d.getHours(), w = dowOf(d), total = Number(o.total) || 0;
    k.total += total; k.discount += Number(o.discount) || 0;
    const chKey = o.channel || 'store', gpAmt = Number(o.gpAmount) || 0;
    const bc = byChannel[chKey] || (byChannel[chKey] = { key: chKey, name: o.channelName || (chKey === 'store' ? 'หน้าร้าน' : chKey), orders: 0, gross: 0, gp: 0, net: 0 });
    bc.orders++; bc.gross += total; bc.gp += gpAmt; bc.net += total - gpAmt;
    netTotal += total - gpAmt; gpTotal += gpAmt;
    byMethod[o.paymentMethod] = (byMethod[o.paymentMethod] || 0) + total;
    byDay[o.dayKey] = (byDay[o.dayKey] || 0) + total;
    dayCount[o.dayKey] = w;
    hourly[h].orders++; hourly[h].revenue += total;
    heat[w][h]++;
    const sl = slot[slotOf(h).key]; sl.orders++; sl.revenue += total;

    let qtyInOrder = 0; const orderTemp = emptyTemp();
    for (const it of o.items || []) {
      const q = Number(it.qty) || 0, tk = it.temp || tempOf(it.option);
      if (it.free) { k.free += q; k.freeValue += (Number(it.listPrice) || 0) * q; if (it.card) k.freeCard += q; continue; }          // แก้วแถม: ไม่นับในเมนูขายดี
      qtyInOrder += q; k.items += q; if (tk !== 'other') k.cups += q;
      hourly[h].items += q;
      addTemp(temp, it); addTemp(sl.temp, it); addTemp(orderTemp, it);
      const im = items[it.name] || (items[it.name] = { name: it.name, category: it.category || '', qty: 0, amount: 0, temp: emptyTemp(), hours: Array(24).fill(0) });
      im.qty += q; im.amount += Number(it.lineTotal) || 0; im.temp[tk] += q; im.hours[h] += q;
      const si = sl.items[it.name] || (sl.items[it.name] = { name: it.name, qty: 0, amount: 0 });
      si.qty += q; si.amount += Number(it.lineTotal) || 0;
    }
    if (qtyInOrder >= bigOrderMin) { bigCount++; TEMPS.concat('other').forEach(t => bigTemp[t] += orderTemp[t]); }

    if (o.customerKey) {
      const c = cust[o.customerKey] || (cust[o.customerKey] = { key: o.customerKey, label: o.customer || o.customerKey.replace(/^\w+:/, ''), visits: 0, spend: 0, items: {}, temp: emptyTemp(), hours: Array(24).fill(0), last: 0 });
      c.visits++; c.spend += total; c.hours[h]++; c.last = Math.max(c.last, o.createdAtMs);
      if (o.customer) c.label = o.customer;
      for (const it of o.items || []) {
        if (it.free) continue;
        addTemp(c.temp, it);
        c.items[it.name] = (c.items[it.name] || 0) + (Number(it.qty) || 0);
      }
    }
  }

  // ---- สรุป
  const numDays = Object.keys(dayCount).length;
  const dowDays = Array(7).fill(0); Object.values(dayCount).forEach(w => dowDays[w]++);
  const heatAvg = heat.map((row, w) => row.map(v => dowDays[w] ? Math.round(v / dowDays[w] * 10) / 10 : 0));
  const peakHour = hourly.reduce((a, b) => b.orders > a.orders ? b : a, hourly[0]);
  let peakCell = { w: 0, h: 0, v: 0 };
  heatAvg.forEach((row, w) => row.forEach((v, h) => { if (v > peakCell.v) peakCell = { w, h, v }; }));
  const activeHours = hourly.filter(x => x.orders).map(x => x.h);
  const hourRange = activeHours.length ? [Math.min(...activeHours), Math.max(...activeHours)] : [7, 18];

  const slots = SLOTS.map(s => slot[s.key]).filter(s => s.orders)
    .map(s => ({ key: s.key, label: s.label, range: s.range, orders: s.orders, revenue: r2(s.revenue), share: sold.length ? Math.round(s.orders / sold.length * 1000) / 10 : 0, top: topN(s.items, 5), temp: tempShare(s.temp) }));

  const topItems = topN(items, 50).map(i => ({ ...i, amount: r2(i.amount), temp: tempShare(i.temp), peakHour: i.hours.indexOf(Math.max(...i.hours)) }));

  const customers = Object.values(cust).map(c => {
    const fav = Object.entries(c.items).sort((a, b) => b[1] - a[1])[0];
    return { key: c.key, label: c.label, visits: c.visits, spend: r2(c.spend), avg: r2(c.spend / c.visits), fav: fav ? fav[0] : '', favQty: fav ? fav[1] : 0, temp: tempShare(c.temp), usualHour: c.hours.indexOf(Math.max(...c.hours)), last: c.last };
  }).sort((a, b) => b.visits - a.visits || b.spend - a.spend);
  const regulars = customers.filter(c => c.visits >= regularMin);
  const regTemp = emptyTemp(); regulars.forEach(c => TEMPS.forEach(t => regTemp[t] += c.temp[t]));

  return {
    voids: { count: voided.length, total: r2(voided.reduce((x, o) => x + (Number(o.total) || 0), 0)) },
    channels: Object.values(byChannel).map(c => ({ ...c, gross: r2(c.gross), gp: r2(c.gp), net: r2(c.net), share: k.total ? Math.round(c.gross / k.total * 1000) / 10 : 0 })).sort((a, b) => (a.key === 'store' ? -1 : b.key === 'store' ? 1 : b.gross - a.gross)),
    kpi: { net: r2(netTotal), gp: r2(gpTotal), total: r2(k.total), count: k.count, avg: k.count ? r2(k.total / k.count) : 0, discount: r2(k.discount), items: k.items, cups: k.cups, free: k.free, freeCard: k.freeCard, freeValue: r2(k.freeValue), days: numDays, perDay: numDays ? r2(k.total / numDays) : 0 },
    byMethod, byDay, hourly, hourRange, heat, heatAvg, dowDays, peakHour, peakCell,
    slots, topItems, temp: tempShare(temp),
    big: { min: bigOrderMin, count: bigCount, temp: tempShare(bigTemp) },
    customers, regulars: { min: regularMin, count: regulars.length, temp: tempShare(regTemp), share: k.count ? Math.round(regulars.reduce((a, c) => a + c.visits, 0) / k.count * 1000) / 10 : 0 },
    identified: customers.reduce((a, c) => a + c.visits, 0)
  };
}

/** สรุปเป็นประโยคอ่านง่าย */
export function insights(a) {
  const out = [];
  if (!a.kpi.count) return out;
  const hr = h => String(h).padStart(2, '0') + ':00–' + String(h + 1).padStart(2, '0') + ':00';
  out.push(`ช่วงที่ลูกค้าเยอะที่สุดคือ ${hr(a.peakHour.h)} (${a.peakHour.orders} บิล หรือ ${Math.round(a.peakHour.orders / a.kpi.count * 100)}% ของทั้งหมด)`);
  if (a.peakCell.v) out.push(`วันและเวลาที่คึกคักที่สุดคือ ${DOW[a.peakCell.w]} ${hr(a.peakCell.h)} เฉลี่ย ${a.peakCell.v} บิลต่อชั่วโมง`);
  const t = a.temp;
  if (t.drinks) out.push(`ลูกค้าส่วนใหญ่ดื่ม${TEMP_TH[t.top]} (เย็น ${t.pct.iced}% · ร้อน ${t.pct.hot}% · ปั่น ${t.pct.blended}%)`);
  const busy = a.slots.slice().sort((x, y) => y.orders - x.orders)[0];
  if (busy && busy.top[0]) out.push(`ช่วง${busy.label} (${busy.range} น.) เป็นช่วงขายดีที่สุด เมนูอันดับ 1 คือ ${busy.top[0].name}`);
  const hotSlot = a.slots.filter(s => s.temp.drinks >= 5).sort((x, y) => y.temp.pct.hot - x.temp.pct.hot)[0];
  if (hotSlot && hotSlot.temp.pct.hot > (t.pct.hot + 5)) out.push(`ช่วง${hotSlot.label} คนสั่งร้อนมากกว่าช่วงอื่น (${hotSlot.temp.pct.hot}%) ควรเตรียมนมร้อนให้พร้อม`);
  if (a.regulars.count && a.regulars.temp.drinks) out.push(`ลูกค้าประจำ ${a.regulars.count} คน (มา ≥ ${a.regulars.min} ครั้ง) ส่วนใหญ่ดื่ม${TEMP_TH[a.regulars.temp.top]} ${a.regulars.temp.pct[a.regulars.temp.top]}%`);
  const dl = (a.channels || []).filter(c => c.key !== 'store');
  if (dl.length) { const g = dl.reduce((x, c) => x + c.gross, 0); out.push(`ยอดเดลิเวอรี่ ${Math.round(g / a.kpi.total * 100)}% ของยอดขาย (${dl.map(c => c.name + ' ' + c.orders + ' บิล').join(', ')}) · ถูกหัก GP รวม ฿${a.kpi.gp.toLocaleString('th-TH')}`); }
  if (a.big.count && a.big.temp.drinks) out.push(`บิลใหญ่ (≥ ${a.big.min} ชิ้น) ${a.big.count} บิล ส่วนใหญ่สั่ง${TEMP_TH[a.big.temp.top]} ${a.big.temp.pct[a.big.temp.top]}%`);
  return out;
}
const TEMP_TH = { hot: 'ร้อน', iced: 'เย็น', blended: 'ปั่น', '': '-' };

/** CSV (เปิดใน Excel / Google Sheets ได้, มี BOM ให้ภาษาไทยไม่เพี้ยน) */
export function toCSV(orders, kind = 'items') {
  const q = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  let rows;
  if (kind === 'orders') {
    rows = [['date', 'time', 'queue', 'status', 'channel', 'channel_ref', 'source', 'table', 'customer', 'items', 'subtotal', 'discount', 'service', 'total', 'gp_percent', 'gp_amount', 'net', 'payment']];
    orders.forEach(o => rows.push([o.dayKey, o.createdAt.slice(11, 16), o.queue, o.status, o.channelName || o.channel || 'หน้าร้าน', o.channelRef, o.source, o.table, o.customer, o.itemsText, o.subtotal, o.discount, o.service, o.total, o.gpPercent || 0, o.gpAmount || 0, o.net != null && o.net !== '' ? o.net : o.total, o.paymentMethod]));
  } else {
    rows = [['date', 'time', 'hour', 'weekday', 'queue', 'status', 'channel', 'customer', 'menu', 'category', 'option', 'temp', 'extras_toppings', 'sweet', 'qty', 'unit_price', 'line_total']];
    orders.forEach(o => { const d = new Date(o.createdAtMs); (o.items || []).forEach(it => rows.push([o.dayKey, o.createdAt.slice(11, 16), d.getHours(), DOW[dowOf(d)], o.queue, o.status, o.channelName || o.channel || 'หน้าร้าน', o.customer, it.name, it.category, it.option, it.temp || tempOf(it.option), [...(it.choices || []).map(c => c.name), ...(it.addons || []).map(a => a.name)].join('+'), it.sweet, it.qty, it.unitPrice, it.lineTotal])); });
  }
  return '﻿' + rows.map(r => r.map(q).join(',')).join('\n');
}
