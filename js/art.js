/**
 * art.js — ภาพประกอบเครื่องดื่ม (SVG) สำหรับเมนูที่ยังไม่มีรูปถ่าย
 * สีของน้ำในแก้วเลือกจากชื่อเมนู · ถ้วยร้อนใช้สีน้ำเงินกรมท่าตามโลโก้
 */

// [regex ชื่อเมนู, สีน้ำ, สีชั้นบน (ฟองนม/ครีม) หรือ null, แต่งหน้า]
const PROFILES = [
  [/เอสเพรสโซ่|espresso/i, '#3a1f12', '#c08a5a', ''],
  [/อเมริกาโน่|americano|ดำ/i, '#2b170d', null, ''],
  [/แมคเคียโต|macchiato/i, '#efe4d2', '#a86a3c', 'caramel'],
  [/มอคค่า|mocha/i, '#6b3f26', '#f3e6d6', 'choco'],
  [/คาปูชิโน่|cappuccino/i, '#b07a50', '#f5ece0', 'cinnamon'],
  [/มัทฉะลาเต้|matcha latte/i, '#f1eee4', '#6ea64a', ''],
  [/เพรียวมัทฉะ|มัทฉะ|matcha/i, '#5f9a3a', null, ''],
  [/ชาเขียว/i, '#a9c97e', null, ''],
  [/ชาไทย|thai tea/i, '#e47c32', '#f3ddc5', ''],
  [/โกโก้|cocoa|ช็อก/i, '#6e432b', null, ''],
  [/นมชมพู|pink/i, '#f3a6bb', null, ''],
  [/นมสดน้ำผึ้ง|honey milk/i, '#f3e2bb', null, 'honey'],
  [/นมสด|milk/i, '#f6f2ea', null, ''],
  [/ลาเต้|latte/i, '#c89a6e', '#f5ece0', ''],
  [/แดงมะนาว/i, '#e24a5f', null, 'lemon'],
  [/แดง/i, '#de3d55', null, ''],
  [/น้ำผึ้งมะนาว/i, '#f1c453', null, 'lemon'],
  [/มะนาว|lemon/i, '#e8e57c', null, 'lemon'],
  [/น้ำผึ้ง|honey/i, '#f0bd4a', null, 'honey'],
  [/โซดา|soda/i, '#9fd8e8', null, ''],
  [/กาแฟ|coffee/i, '#8a5a3a', null, '']
];
const DEFAULT = ['#c9a27e', null, ''];

let uid = 0;
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

export function drinkProfile(m) {
  const p = PROFILES.find(([re]) => re.test(m.name)) || [null, ...DEFAULT];
  const opts = String(m.options || '');
  const isSoda = /โซดา|soda|น้ำมะนาว|น้ำผึ้งมะนาว/i.test(m.category + ' ' + m.name);
  const isBakery = /เบเกอรี่|ขนม|bakery|cake|food|อาหาร/i.test(m.category);
  const kind = isBakery ? 'bakery' : (/ร้อน|hot/.test(opts) && /กาแฟ|coffee/i.test(m.category) && !/เย็น/.test(opts.split(',')[0])) ? 'cup' : isSoda ? 'soda' : 'glass';
  return { liquid: p[1], top: p[2], deco: p[3], kind, fizzy: /โซดา|soda/i.test(m.name) || /โซดา/.test(m.category) && !/^น้ำมะนาว$|^น้ำผึ้งมะนาว$/.test(m.name) };
}

/** พื้นหลังอ่อนตามสีเครื่องดื่ม */
export function artBg(m) {
  const { liquid, kind } = drinkProfile(m);
  if (kind === 'cup') return '#f3ede3';
  return 'color-mix(in oklab, ' + liquid + ' 16%, #faf7f1)';
}

export function drinkArt(m) {
  const p = drinkProfile(m), id = 'a' + (++uid) + '_' + (hash(m.name) % 9999);
  if (p.kind === 'cup') return cupSvg(p, id);
  if (p.kind === 'bakery') return bakerySvg();
  return glassSvg(p, id);
}

function cupSvg(p, id) {
  const art = p.top
    ? `<path d="M80 49c-3-4-9-3-9 1 0 4 6 7 9 10 3-3 9-6 9-10 0-4-6-5-9-1z" fill="${p.top}" opacity=".95"/>`
    : `<ellipse cx="80" cy="53" rx="22" ry="3.6" fill="#c08a5a" opacity=".55"/>`;
  return `<svg viewBox="0 0 160 120" class="art" aria-hidden="true">
    <defs><linearGradient id="g${id}" x1="0" x2="1"><stop offset="0" stop-color="#0b2c5f"/><stop offset=".55" stop-color="#1d4c8f"/><stop offset="1" stop-color="#0b2c5f"/></linearGradient></defs>
    <g stroke="#c9bba6" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9">
      <path d="M68 34c-4-5 4-8 0-14"/><path d="M80 32c-4-5 4-8 0-14"/><path d="M92 34c-4-5 4-8 0-14"/></g>
    <ellipse cx="80" cy="103" rx="52" ry="9" fill="#0b2c5f"/>
    <ellipse cx="80" cy="101" rx="44" ry="6.5" fill="#1d4c8f"/>
    <path d="M114 60c12-2 16 6 13 13-3 7-11 9-17 8" fill="none" stroke="#0b2c5f" stroke-width="6" stroke-linecap="round"/>
    <path d="M41 52h78c-1 30-15 46-39 46S42 82 41 52z" fill="url(#g${id})"/>
    <ellipse cx="80" cy="52" rx="39" ry="9" fill="#f7f1e7"/>
    <ellipse cx="80" cy="53" rx="34" ry="6.8" fill="${p.liquid}"/>
    ${art}
    <path d="M50 62c2 14 9 24 20 28" stroke="#fff" stroke-width="3" opacity=".25" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function glassSvg(p, id) {
  const glass = 'M50 24h60l-6 82a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6z';
  const L = 38;  // ระดับน้ำ
  const top = p.top ? `<rect x="40" y="${L}" width="80" height="${p.deco === 'caramel' ? 30 : 14}" fill="${p.top}"/>` : '';
  const layer = p.deco === 'caramel' ? `<rect x="40" y="${L + 30}" width="80" height="6" fill="#d9a86c" opacity=".7"/>` : '';
  const ice = [[60, 44, -12], [80, 52, 8], [70, 66, -4], [88, 40, 14]].map(([x, y, r]) =>
    `<rect x="${x}" y="${y}" width="15" height="15" rx="3.5" transform="rotate(${r} ${x + 7} ${y + 7})" fill="#fff" opacity=".42"/>`).join('');
  const bubbles = p.fizzy ? [[62, 96, 2.2], [70, 84, 1.6], [92, 92, 2.4], [84, 76, 1.8], [96, 70, 1.4], [66, 72, 1.5], [78, 100, 1.8]].map(([x, y, r]) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".85"/>`).join('') : '';
  const drizzle = p.deco === 'choco' || p.deco === 'caramel' || p.deco === 'honey'
    ? `<path d="M54 ${L + 2}c8 6 12-4 20 2s12-4 20 2 10-4 14 0" stroke="${p.deco === 'choco' ? '#4a2a18' : '#c98a2a'}" stroke-width="2.4" fill="none" opacity=".8"/>` : '';
  const lemon = p.deco === 'lemon' ? `<g transform="translate(108 26)"><circle r="13" fill="#f6d64a"/><circle r="10.5" fill="#fbeea0"/>
      <g stroke="#f6d64a" stroke-width="1.4">${[0, 45, 90, 135].map(a => `<line x1="0" y1="-10" x2="0" y2="10" transform="rotate(${a})"/>`).join('')}</g><circle r="2" fill="#f6d64a"/></g>` : '';
  return `<svg viewBox="0 0 160 120" class="art" aria-hidden="true">
    <defs><clipPath id="c${id}"><path d="${glass}"/></clipPath></defs>
    <ellipse cx="80" cy="113" rx="34" ry="4" fill="#0b2c5f" opacity=".08"/>
    <line x1="99" y1="6" x2="88" y2="70" stroke="#0b2c5f" stroke-width="5" stroke-linecap="round"/>
    <g clip-path="url(#c${id})">
      <rect x="40" y="${L}" width="80" height="90" fill="${p.liquid}"/>${top}${layer}${ice}${bubbles}${drizzle}
      <rect x="40" y="20" width="80" height="${L - 20}" fill="#fff" opacity=".35"/>
    </g>
    <path d="${glass}" fill="none" stroke="#0b2c5f" stroke-opacity=".28" stroke-width="2"/>
    <path d="M57 32l5 70" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>
    ${lemon}
  </svg>`;
}

function bakerySvg() {
  return `<svg viewBox="0 0 160 120" class="art" aria-hidden="true">
    <ellipse cx="80" cy="100" rx="50" ry="8" fill="#0b2c5f" opacity=".1"/>
    <path d="M34 86c6-28 30-44 46-44s40 16 46 44c-10 6-24 2-30-6-4 8-28 8-32 0-6 8-20 12-30 6z" fill="#e2a454"/>
    <path d="M62 50c4 14 4 26 2 36M80 44v42M98 50c-4 14-4 26-2 36" stroke="#b9772e" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}
