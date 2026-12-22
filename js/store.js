/**
 * store.js — ชั้นข้อมูล
 *  - Firebase (Firestore + Auth) เมื่อใส่ค่าใน config.js
 *  - Demo (localStorage) เมื่อยังไม่ตั้งค่า เพื่อทดลองใช้งาน
 * ทั้งสองแบบมี interface เดียวกัน
 */
import { dayKey, pad2, r2, tempOf, customerKey, itemsText, parseOptions, applyLoyalty } from './core.js';

const FB_VER = '13.3.0';
const FB = p => `https://www.gstatic.com/firebasejs/${FB_VER}/${p}.js`;

export const DEFAULT_SETTINGS = {
  shopName: 'Dee Alert ดีอะเลิร์ท', address: '', phone: '', taxId: '',
  promptpayId: '', promptpayName: '', vatPercent: '0', servicePercent: '0', staffDiscount: '5', pickupOn: 'on', pickupPrep: '10',
  loyaltyOn: 'on', loyaltyGoal: '10', cardFreeOn: 'on',
  receiptFooter: 'ขอบคุณค่ะ · Good ideas brew better days', paperWidth: '80',
  sweetLevels: 'ไม่หวาน,หวานน้อย,หวาน 50%,หวานปกติ,หวานมาก',
  toppings: 'เพิ่มช็อต:15, เพิ่มน้ำผึ้ง:10',
  /** ตัวเลือกเพิ่มเติมที่ร้านสร้างเอง (ผูกกับเมนูได้ที่ เมนู → แก้ไข หรือ ตั้งค่า → ตัวเลือกเพิ่มเติม) */
  optionGroups: [
    { id: 'ice', name: 'ระดับน้ำแข็ง', multi: false, required: false, choices: [{ name: 'น้ำแข็งน้อย', add: 0 }, { name: 'แยกน้ำแข็ง', add: 0 }, { name: 'ไม่ใส่น้ำแข็ง', add: 0 }] }
  ],
  /** ช่องทางเดลิเวอรี่: markup = บวกราคาจากหน้าร้าน %, round = ปัดขึ้นทีละกี่บาท, gp = ค่าธรรมเนียมแอป % (ปรับตามสัญญาจริงของร้าน) */
  channels: [
    { key: 'grab', name: 'Grab', enabled: true, markup: 30, round: 5, gp: 30, color: '#00b14f' },
    { key: 'lineman', name: 'LINE MAN', enabled: true, markup: 30, round: 5, gp: 30, color: '#0b9b4a' }
  ],
  logoUrl: '', receiptLogo: 'on',
  payQrMode: 'promptpay',   // promptpay | image-amount | image
  payQrImage: '', payQrPayload: '', payQrLabel: ''
};

/** เมนูร้าน Dee Alert (ตามป้ายเมนู) — [ชื่อ, หมวด, ราคาฐาน, ตัวเลือก, ท็อปปิ้งที่เลือกได้] */
export const SAMPLE_MENU = [
  ['อเมริกาโน่', 'กาแฟสด', 35, 'ร้อน:0, เย็น:5, เย็นแก้วใหญ่:15', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['เอสเพรสโซ่', 'กาแฟสด', 35, 'ร้อน:0, เย็น:10, เย็นแก้วใหญ่:20', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['คาปูชิโน่', 'กาแฟสด', 45, 'ร้อน:0, เย็น:0, เย็นแก้วใหญ่:10', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['ลาเต้', 'กาแฟสด', 45, 'ร้อน:0, เย็น:0, เย็นแก้วใหญ่:10', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['มอคค่า', 'กาแฟสด', 45, 'ร้อน:0, เย็น:0, เย็นแก้วใหญ่:10', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['แมคเคียโต', 'กาแฟสด', 45, 'เย็น:0, เย็นแก้วใหญ่:10', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['นมสด', 'เมนูนม', 45, 'ร้อน:0, เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['นมสดน้ำผึ้ง', 'เมนูนม', 45, 'ร้อน:0, เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['ชาไทย', 'เมนูนม', 45, 'ร้อน:0, เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['ชาเขียวนม', 'เมนูนม', 45, 'ร้อน:0, เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['โกโก้', 'เมนูนม', 45, 'ร้อน:0, เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['นมชมพู', 'เมนูนม', 45, 'เย็น:0', 'เพิ่มน้ำผึ้ง'],
  ['เพรียวมัทฉะ', 'เมนูนม', 60, 'เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['มัทฉะลาเต้', 'เมนูนม', 75, 'เย็น:0', 'เพิ่มช็อต, เพิ่มน้ำผึ้ง'],
  ['แดงโซดา', 'โซดา', 35, 'เย็น:0', 'เพิ่มน้ำผึ้ง'],
  ['แดงมะนาวโซดา', 'โซดา', 35, 'เย็น:0', 'เพิ่มน้ำผึ้ง'],
  ['น้ำมะนาว', 'โซดา', 35, 'เย็น:0', 'เพิ่มน้ำผึ้ง'],
  ['น้ำมะนาวโซดา', 'โซดา', 35, 'เย็น:0', 'เพิ่มน้ำผึ้ง'],
  ['น้ำผึ้งมะนาว', 'โซดา', 40, 'เย็น:0', 'เพิ่มน้ำผึ้ง'],
  ['น้ำผึ้งมะนาวโซดา', 'โซดา', 40, 'เย็น:0', 'เพิ่มน้ำผึ้ง']
];
export const SHOP_TOPPINGS = 'เพิ่มช็อต:15, เพิ่มน้ำผึ้ง:10';
export const sampleMenuItems = () => SAMPLE_MENU.map((r, i) => ({ name: r[0], category: r[1], price: r[2], options: r[3], addons: r[4], image: '', available: true, sort: i + 1 }));

const fmtTs = ms => { if (!ms) return ''; const d = new Date(ms); return dayKey(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); };
function normalizeOrder(id, o) {
  const createdAtMs = o.createdAtMs || (o.createdAt && o.createdAt.toMillis ? o.createdAt.toMillis() : Date.now());
  const paidAtMs = o.paidAtMs || (o.paidAt && o.paidAt.toMillis ? o.paidAt.toMillis() : 0);
  return { ...o, id, orderId: id, createdAtMs, paidAtMs, createdAt: fmtTs(createdAtMs), paidAt: fmtTs(paidAtMs), items: o.items || [] };
}
/** ตัดชื่อออกจากข้อมูลแต้มในบิล และบันทึกยอดก่อน/หลัง */
const loyRecord = (loy, before, after) => { const { name, ...rest } = loy; return { ...rest, before, after }; };
const PAID_ALREADY = 'บิลนี้ถูกชำระหรือยกเลิกไปแล้ว (จากเครื่องอื่น)';
/** แก้ข้อมูลสมาชิกเอง: ปรับแก้วสะสม → ยอดสะสมทั้งหมดขยับตาม */
function editMember(cur, { name, cups }) {
  const m = { name: '', cups: 0, total: 0, redeemed: 0, ...(cur || {}) };
  const n = cups == null ? m.cups : Math.max(0, Math.floor(Number(cups) || 0));
  return { name: name == null ? m.name : String(name).trim().slice(0, 40), cups: n, total: Math.max(0, m.total + n - m.cups), redeemed: m.redeemed };
}
const sortDesc = arr => arr.sort((a, b) => b.createdAtMs - a.createdAtMs);

export async function createStore(config) {
  const fb = config && config.firebase;
  if (fb && fb.apiKey && fb.projectId) return createFirebaseStore(fb, config.accounts || {});
  return createDemoStore();
}

/* =========================================================
 *  FIREBASE
 * ========================================================= */
/** บัญชีตามบทบาท: passcode = รหัสผ่าน Firebase Auth ของอีเมลนั้น (ลองเจ้าของก่อน แล้วพนักงาน) */
const ROLE_ORDER = ['owner', 'staff'];
async function createFirebaseStore(cfg, accounts) {
  const [{ initializeApp, deleteApp }, fs, au] = await Promise.all([import(FB('firebase-app')), import(FB('firebase-firestore')), import(FB('firebase-auth'))]);
  const app = initializeApp(cfg);
  let db;
  try {
    db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  } catch (e) { db = fs.getFirestore(app); }
  const auth = au.getAuth(app);
  const { doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, runTransaction, serverTimestamp, query, where, getDocs, getDoc, orderBy, limit } = fs;
  const snapData = s => s.data({ serverTimestamps: 'estimate' });
  const memData = s => { const d = snapData(s); return { name: d.name || '', cups: Number(d.cups) || 0, total: Number(d.total) || 0, redeemed: Number(d.redeemed) || 0, updatedAtMs: d.updatedAt && d.updatedAt.toMillis ? d.updatedAt.toMillis() : 0 }; };
  const readMember = async (tx, phone) => { const ref = doc(db, 'members', phone), s = await tx.get(ref); const d = s.exists() ? s.data() : null; return { ref, cur: d && { name: d.name || '', cups: Number(d.cups) || 0, total: Number(d.total) || 0, redeemed: Number(d.redeemed) || 0 } }; };
  const writeMember = (tx, mem, loy, op) => { const next = applyLoyalty(mem.cur, loy, op); tx.set(mem.ref, { ...next, updatedAt: serverTimestamp() }); return loyRecord(loy, mem.cur ? mem.cur.cups : 0, next.cups); };
  /** ถ้ายังไม่ได้ Publish Rules ใหม่ (ไม่มีสิทธิ์ members) → ขายต่อได้ แต่บิลนี้ไม่สะสมแก้ว */
  const withLoyaltyFallback = async (data, fn) => {
    try { return await fn(data); } catch (e) {
      if (!data.loyalty || data.loyalty.free || !/permission-denied/.test(e.code || '')) throw e;
      const d = { ...data }; delete d.loyalty;
      const r = await fn(d);
      console.warn('loyalty skipped: publish firestore.rules'); window.dispatchEvent(new Event('loyalty-denied'));
      return r;
    }
  };

  return {
    mode: 'firebase',
    onSettings(cb) {
      return onSnapshot(doc(db, 'settings', 'shop'), s => cb({ ...DEFAULT_SETTINGS, ...(s.exists() ? s.data() : {}) }), e => console.error(e));
    },
    onMenu(cb) {
      return onSnapshot(collection(db, 'menu'), qs => cb(qs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.sort || 0) - (b.sort || 0))), e => console.error(e));
    },
    onAuth(cb) {
      return au.onAuthStateChanged(auth, async u => {
        if (!u) return cb(null);
        let isStaff = false, role = 'staff', name = '', reason = '';
        try {
          const s = await getDoc(doc(db, 'staff', u.uid));
          isStaff = s.exists();
          if (isStaff) { role = s.data().role === 'owner' ? 'owner' : 'staff'; name = s.data().name || ''; }
          else reason = 'missing';
        } catch (e) { reason = /permission/i.test(e.code || e.message) ? 'denied' : 'error:' + (e.code || e.message); }
        cb({ uid: u.uid, email: u.email, isStaff, role, name, reason, projectId: cfg.projectId });
      });
    },
    signIn: (email, pw) => au.signInWithEmailAndPassword(auth, email, pw).catch(e => { throw new Error(authErr(e)); }),
    hasPasscode: () => ROLE_ORDER.some(r => accounts[r]),
    async signInPasscode(code) {
      if (!/^\d{6}$/.test(code)) throw new Error('passcode ต้องเป็นตัวเลข 6 หลัก');
      for (const role of ROLE_ORDER) {
        if (!accounts[role]) continue;
        try { await au.signInWithEmailAndPassword(auth, accounts[role], code); return role; }
        catch (e) {
          if (/too-many-requests/.test(e.code)) throw new Error('ใส่ผิดหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่');
          if (/network/.test(e.code)) throw new Error('เชื่อมต่ออินเทอร์เน็ตไม่ได้');
          if (!/invalid-credential|wrong-password|user-not-found|invalid-login/.test(e.code)) throw new Error(authErr(e));
        }
      }
      throw new Error('passcode ไม่ถูกต้อง');
    },
    /** เปลี่ยน passcode ของบทบาทใดก็ได้ (ต้องรู้ passcode เดิม) — ใช้ Firebase app แยก จึงไม่หลุดจากบัญชีที่ใช้อยู่ */
    async changePasscode(role, oldCode, newCode) {
      if (!accounts[role]) throw new Error('ยังไม่ได้ตั้งบัญชี ' + role + ' ใน config.js');
      if (!/^\d{6}$/.test(newCode)) throw new Error('passcode ใหม่ต้องเป็นตัวเลข 6 หลัก');
      const tmp = initializeApp(cfg, 'pc-' + Date.now());
      try {
        const a2 = au.getAuth(tmp);
        await au.signInWithEmailAndPassword(a2, accounts[role], oldCode).catch(e => { throw new Error(/too-many/.test(e.code) ? 'ลองหลายครั้งเกินไป กรุณารอสักครู่' : 'passcode เดิมไม่ถูกต้อง'); });
        await au.updatePassword(a2.currentUser, newCode);
        await au.signOut(a2);
      } finally { await deleteApp(tmp).catch(() => {}); }
    },
    setMenuAvailable: (id, on) => updateDoc(doc(db, 'menu', id), { available: !!on }),
    signOut: () => au.signOut(auth),
    saveSettings: patch => setDoc(doc(db, 'settings', 'shop'), patch, { merge: true }),
    async saveMenuItem(item) {
      const ref = item.id ? doc(db, 'menu', item.id) : doc(collection(db, 'menu'));
      const data = { ...item }; delete data.id; delete data.optionList;
      await setDoc(ref, data);
      return ref.id;
    },
    deleteMenuItem: id => deleteDoc(doc(db, 'menu', id)),
    async createOrder(order) {
      const ref = doc(collection(db, 'orders'));
      const cref = doc(db, 'counters', order.dayKey);
      let loyalty = null;
      const write = ord => runTransaction(db, async tx => {
        const c = await tx.get(cref);
        const mem = ord.loyalty ? await readMember(tx, ord.loyalty.phone) : null;
        const n = (c.exists() ? Number(c.data().n) || 0 : 0) + 1;
        const data = { ...ord, queue: n, createdAt: serverTimestamp() };
        if (ord.status !== 'pending') data.paidAt = serverTimestamp();
        loyalty = mem ? data.loyalty = writeMember(tx, mem, ord.loyalty, 'earn') : null;
        tx.set(cref, { n });
        tx.set(ref, data);
        return n;
      });
      const queue = await withLoyaltyFallback(order, write);
      order = { ...order }; delete order.loyalty; if (loyalty) order.loyalty = loyalty;
      return normalizeOrder(ref.id, { ...order, queue, createdAtMs: Date.now(), paidAtMs: order.status !== 'pending' ? Date.now() : 0 });
    },
    /** loyOp: 'earn' (patch.loyalty) ตอนรับชำระ · 'void' / 'restore' ตอนยกเลิก/กู้คืนบิลที่มีแต้ม → คืนค่า loyalty ที่บันทึก */
    async updateOrder(id, patch, loyOp) {
      const ref = doc(db, 'orders', id);
      const stamp = p => { const d = { ...p }; if (d.status === 'paid') d.paidAt = serverTimestamp(); return d; };
      if (!loyOp) { await updateDoc(ref, stamp(patch)); return null; }
      let rec = null;
      await withLoyaltyFallback(patch, pt => runTransaction(db, async tx => {
        const o = await tx.get(ref), cur = o.exists() ? o.data() : null;
        if (!cur || (loyOp === 'earn' && cur.status !== 'pending') || (loyOp === 'void' && cur.status === 'cancelled') || (loyOp === 'restore' && cur.status !== 'cancelled')) throw new Error(PAID_ALREADY);
        const loy = loyOp === 'earn' ? pt.loyalty : cur.loyalty;
        const mem = loy ? await readMember(tx, loy.phone) : null;
        const data = stamp(pt);
        rec = null;
        if (mem) { rec = writeMember(tx, mem, loy, loyOp); if (loyOp === 'earn') data.loyalty = rec; }
        tx.update(ref, data);
      }));
      return rec;
    },
    async getMember(phone) { const s = await getDoc(doc(db, 'members', phone)); return s.exists() ? { phone, ...memData(s) } : null; },
    async listMembers() { const qs = await getDocs(query(collection(db, 'members'), orderBy('updatedAt', 'desc'), limit(500))); return qs.docs.map(d => ({ phone: d.id, ...memData(d) })); },
    saveMember: (phone, p) => runTransaction(db, async tx => {
      const r = await readMember(tx, phone);
      tx.set(r.ref, { ...editMember(r.cur, p), updatedAt: serverTimestamp() });
    }),
    deleteMember: phone => deleteDoc(doc(db, 'members', phone)),
    onOrdersLive(day, cb, role) {
      const A = new Map(), B = new Map();
      if (role === 'staff') {
        // พนักงาน: เห็นเฉพาะออเดอร์ของวันนี้ (Rules อนุญาตย้อนหลังไม่เกิน 36 ชม.)
        const start = new Date(); start.setHours(0, 0, 0, 0);
        return onSnapshot(query(collection(db, 'orders'), where('createdAt', '>=', start)), qs => cb(sortDesc(qs.docs.map(d => normalizeOrder(d.id, snapData(d))))), e => console.error(e));
      }
      const emit = () => { const m = new Map([...A, ...B]); cb(sortDesc([...m.values()])); };
      const u1 = onSnapshot(query(collection(db, 'orders'), where('dayKey', '==', day)), qs => { A.clear(); qs.forEach(d => A.set(d.id, normalizeOrder(d.id, snapData(d)))); emit(); }, e => console.error(e));
      const u2 = onSnapshot(query(collection(db, 'orders'), where('status', '==', 'pending')), qs => { B.clear(); qs.forEach(d => B.set(d.id, normalizeOrder(d.id, snapData(d)))); emit(); }, e => console.error(e));
      return () => { u1(); u2(); };
    },
    onOrder(id, cb) {
      return onSnapshot(doc(db, 'orders', id), s => cb(s.exists() ? normalizeOrder(s.id, snapData(s)) : null), () => cb(null));
    },
    async getOrdersRange(from, to) {
      const qs = await getDocs(query(collection(db, 'orders'), where('dayKey', '>=', from), where('dayKey', '<=', to)));
      return sortDesc(qs.docs.map(d => normalizeOrder(d.id, snapData(d))));
    }
  };
}
function authErr(e) {
  const c = (e && e.code) || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(c)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (/too-many-requests/.test(c)) return 'ลองผิดหลายครั้งเกินไป กรุณารอสักครู่';
  if (/network/.test(c)) return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้';
  return (e && e.message) || 'เข้าสู่ระบบไม่สำเร็จ';
}

/* =========================================================
 *  DEMO (localStorage) — realtime ข้ามแท็บผ่าน storage event
 * ========================================================= */
function createDemoStore() {
  const KEY = 'deealert_demo_v3';
  const fresh = () => ({
    settings: { ...DEFAULT_SETTINGS, promptpayId: '0812345678', promptpayName: 'ร้าน ดีอะเลิร์ท', address: '123 ถ.สุขุมวิท กรุงเทพฯ', phone: '02-123-4567' },
    menu: sampleMenuItems().map((m, i) => ({ id: 'M' + (i + 1), ...m })),
    orders: {}, counters: {}, user: null
  });
  let db;
  const load = () => { try { db = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { db = fresh(); } };
  load();
  const subs = new Set();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('demo storage full', e); } subs.forEach(f => f()); };
  window.addEventListener('storage', e => { if (e.key === KEY) { load(); subs.forEach(f => f()); } });
  const watch = (fn) => { subs.add(fn); fn(); return () => subs.delete(fn); };
  const clone = x => JSON.parse(JSON.stringify(x));
  const later = v => new Promise(r => setTimeout(() => r(v), 80));
  const demoLoy = (loy, op) => {
    db.members = db.members || {};
    const cur = db.members[loy.phone], next = applyLoyalty(cur, loy, op);
    db.members[loy.phone] = { ...next, updatedAtMs: Date.now() };
    return loyRecord(loy, cur ? cur.cups : 0, next.cups);
  };

  const store = {
    mode: 'demo',
    onSettings: cb => watch(() => cb({ ...DEFAULT_SETTINGS, ...clone(db.settings) })),
    onMenu: cb => watch(() => cb(clone(db.menu).sort((a, b) => (a.sort || 0) - (b.sort || 0)))),
    onAuth: cb => watch(() => cb(db.user ? { role: 'owner', ...db.user, isStaff: true } : null)),
    async signIn(email, pw) { if (!email || !pw) throw new Error('กรอกอีเมลและรหัสผ่าน'); db.user = { uid: 'demo', email, role: 'owner' }; save(); },
    hasPasscode: () => true,
    async signInPasscode(code) {
      await later();
      const codes = db.passcodes || (db.passcodes = { owner: '123456', staff: '253425' });
      const role = ['owner', 'staff'].find(r => codes[r] === code);
      if (!role) throw new Error('passcode ไม่ถูกต้อง');
      db.user = { uid: 'demo-' + role, email: role + '@demo', role }; save(); return role;
    },
    async changePasscode(role, oldCode, newCode) {
      const codes = db.passcodes || (db.passcodes = { owner: '123456', staff: '253425' });
      if (codes[role] !== oldCode) throw new Error('passcode เดิมไม่ถูกต้อง');
      if (!/^\d{6}$/.test(newCode)) throw new Error('passcode ใหม่ต้องเป็นตัวเลข 6 หลัก');
      codes[role] = newCode; save();
    },
    async setMenuAvailable(id, on) { const m = db.menu.find(x => x.id === id); if (m) { m.available = !!on; save(); } },
    async signOut() { db.user = null; save(); },
    async saveSettings(p) { Object.assign(db.settings, p); save(); },
    async saveMenuItem(item) {
      const it = { ...item, id: item.id || ('M' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)) }; delete it.optionList;
      const i = db.menu.findIndex(m => m.id === it.id);
      i >= 0 ? db.menu[i] = it : db.menu.push(it); save(); return it.id;
    },
    async deleteMenuItem(id) { db.menu = db.menu.filter(m => m.id !== id); save(); },
    async createOrder(order) {
      const n = (db.counters[order.dayKey] || 0) + 1; db.counters[order.dayKey] = n;
      const id = 'O' + Date.now() + Math.random().toString(36).slice(2, 6);
      const now = order.createdAtMs || Date.now();
      if (order.loyalty) order = { ...order, loyalty: demoLoy(order.loyalty, 'earn') };
      db.orders[id] = { ...order, queue: n, createdAtMs: now, paidAtMs: order.status !== 'pending' ? now : 0 };
      save(); return later(normalizeOrder(id, db.orders[id]));
    },
    async updateOrder(id, patch, loyOp) {
      const p = { ...patch }, cur = db.orders[id]; let rec = null;
      if (loyOp) {
        if ((loyOp === 'earn' && cur.status !== 'pending') || (loyOp === 'void' && cur.status === 'cancelled') || (loyOp === 'restore' && cur.status !== 'cancelled')) throw new Error(PAID_ALREADY);
        const loy = loyOp === 'earn' ? p.loyalty : cur.loyalty;
        if (loy) { rec = demoLoy(loy, loyOp); if (loyOp === 'earn') p.loyalty = rec; }
      }
      if (p.status === 'paid') p.paidAtMs = Date.now(); Object.assign(cur, p); save(); return rec;
    },
    async getMember(phone) { const m = (db.members || {})[phone]; return later(m ? { phone, ...clone(m) } : null); },
    async listMembers() { return later(Object.entries(db.members || {}).map(([phone, m]) => ({ phone, ...clone(m) })).sort((a, b) => b.updatedAtMs - a.updatedAtMs)); },
    async saveMember(phone, p) { db.members = db.members || {}; db.members[phone] = { ...editMember(db.members[phone], p), updatedAtMs: Date.now() }; save(); },
    async deleteMember(phone) { if (db.members) delete db.members[phone]; save(); },
    onOrdersLive: (day, cb, role) => watch(() => cb(sortDesc(Object.entries(db.orders).filter(([, o]) => role === 'staff' ? o.dayKey === dayKey() : (o.dayKey === day || o.status === 'pending')).map(([id, o]) => normalizeOrder(id, clone(o)))))),
    onOrder: (id, cb) => watch(() => cb(db.orders[id] ? normalizeOrder(id, clone(db.orders[id])) : null)),
    async getOrdersRange(from, to) { return later(sortDesc(Object.entries(db.orders).filter(([, o]) => o.dayKey >= from && o.dayKey <= to).map(([id, o]) => normalizeOrder(id, clone(o))))); },
    /** สร้างข้อมูลขายย้อนหลังสำหรับทดลองหน้า วิเคราะห์ */
    seedDemo(days = 30) { seed(db, days); save(); },
    resetDemo() { const u = db.user; db = fresh(); db.user = u; save(); }
  };
  return store;
}

/* ---------- ข้อมูลตัวอย่างสมจริง (peak เช้า/บ่าย, บ่ายนิยมเย็น/ปั่น, ลูกค้าประจำ) ---------- */
function seed(db, days) {
  let s = 42; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = (arr, w) => { let t = w.reduce((a, b) => a + b, 0) * rnd(); for (let i = 0; i < arr.length; i++) { if ((t -= w[i]) <= 0) return arr[i]; } return arr[arr.length - 1]; };
  const hourW = { 7: 6, 8: 14, 9: 12, 10: 7, 11: 6, 12: 9, 13: 11, 14: 10, 15: 9, 16: 6, 17: 4, 18: 2 };
  const regulars = Array.from({ length: 14 }, (_, i) => ({ phone: '08' + String(10000000 + i * 7919).slice(0, 8), name: ['ต้น', 'แนน', 'บอส', 'มิว', 'ฟ้า', 'เจ', 'ปอ', 'ออม', 'กาย', 'พลอย', 'โอ๊ต', 'แพร', 'นัท', 'ไอซ์'][i], likesHot: i % 4 === 0, w: 14 - i }));
  const menu = db.menu.filter(m => m.available !== false);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let d = days; d >= 1; d--) {
    const date = new Date(today); date.setDate(today.getDate() - d);
    const dow = date.getDay();
    const n = Math.round((dow === 0 || dow === 6 ? 46 : 32) * (0.85 + rnd() * 0.3));
    const key = dayKey(date);
    for (let k = 0; k < n; k++) {
      const h = Number(pick(Object.keys(hourW), Object.values(hourW)));
      const t = new Date(date); t.setHours(h, Math.floor(rnd() * 60), Math.floor(rnd() * 60));
      const reg = rnd() < 0.35 ? pick(regulars, regulars.map(r => r.w)) : null;
      const nItems = 1 + (rnd() < 0.3 ? 1 : 0) + (rnd() < 0.1 ? 2 : 0);
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const m = pick(menu, menu.map(x => /เบเกอรี่/.test(x.category) ? 1.2 : /ลาเต้|อเมริกาโน่|ชาไทย|มัทฉะลาเต้/.test(x.name) ? 4 : /โซดา/.test(x.category) ? 1.5 : 2));
        const opts = parseOptions(m.options).map(o => o.name);
        let opt = '';
        if (opts.length) {
          const hotP = reg ? (reg.likesHot ? 0.7 : 0.15) : (h < 10 ? 0.45 : h < 12 ? 0.25 : 0.12);
          const blendP = h >= 12 && h <= 16 ? 0.25 : 0.08;
          const r = rnd();
          const want = r < hotP ? 'ร้อน' : r < hotP + blendP ? 'ปั่น' : 'เย็น';
          opt = opts.includes(want) ? want : opts.includes('เย็น') ? 'เย็น' : opts[0];
        }
        const addons = [];
        if (/ช็อต/.test(m.addons || '') && rnd() < 0.12) addons.push({ name: 'เพิ่มช็อต', price: 15 });
        if (/น้ำผึ้ง/.test(m.addons || '') && rnd() < 0.06) addons.push({ name: 'เพิ่มน้ำผึ้ง', price: 10 });
        const add = ((parseOptions(m.options).find(o => o.name === opt) || {}).add || 0) + addons.reduce((x, y) => x + y.price, 0);
        const qty = rnd() < 0.12 ? 2 : 1;
        items.push({ itemId: m.id, name: m.name, category: m.category, option: opt, temp: tempOf(opt), addons, sweet: '', note: '', qty, unitPrice: m.price + add, lineTotal: (m.price + add) * qty });
      }
      let sub = items.reduce((a, x) => a + x.lineTotal, 0);
      const disc = rnd() < 0.05 ? 10 : 0;
      const chs = (db.settings.channels || DEFAULT_SETTINGS.channels).filter(c => c.enabled !== false);
      const dch = chs.length && rnd() < 0.25 ? pick(chs, chs.map(() => 1)) : null;
      if (dch) items.forEach(it => { const up = Math.ceil(it.unitPrice * (1 + dch.markup / 100) / (dch.round || 1) - 1e-9) * (dch.round || 1); it.unitPrice = up; it.lineTotal = up * it.qty; });
      sub = items.reduce((a, x) => a + x.lineTotal, 0);
      const method = dch ? 'platform' : pick(['promptpay', 'cash', 'card'], [6, 3, 1]);
      const q = (db.counters[key] || 0) + 1; db.counters[key] = q;
      db.orders['S' + key.replace(/-/g, '') + q] = {
        dayKey: key, queue: q, createdAtMs: t.getTime(), paidAtMs: t.getTime() + 60000, source: rnd() < 0.3 ? 'customer' : 'pos',
        table: '', customer: reg ? reg.name + ' ' + reg.phone : '', customerKey: reg ? customerKey(reg.phone) : '',
        items, itemsText: itemsText(items), subtotal: sub, discount: disc, service: 0, total: r2(sub - disc),
        paymentMethod: method, received: r2(sub - disc), change: 0, status: 'served', note: '',
        channel: dch ? dch.key : 'store', channelName: dch ? dch.name : 'หน้าร้าน', channelRef: dch ? (dch.key === 'grab' ? 'GF-' : 'LM-') + (100 + q) : '',
        gpPercent: dch ? dch.gp : 0, gpAmount: dch ? r2((sub - disc) * dch.gp / 100) : 0, net: dch ? r2((sub - disc) * (1 - dch.gp / 100)) : r2(sub - disc)
      };
    }
  }
}
