# Dee Alert POS (Firebase)

ระบบขายหน้าร้านคาเฟ่ **Dee Alert ดีอะเลิร์ท**
หน้าเว็บอยู่บน **Vercel** · ฐานข้อมูลเป็น **Firebase Firestore** (เรียลไทม์) · เข้าสู่ระบบพนักงานด้วย **Firebase Auth**

```
[ iPad แคชเชียร์ ] ─┐
[ มือถือลูกค้า (QR) ]─┼─▶ Vercel (static) ──▶ Firestore (realtime, offline cache)
[ PC เจ้าของร้าน ] ─┘                       └─ Firebase Auth (พนักงาน)
```

## ฟีเจอร์หลัก
- **ขายหน้าร้าน:** ร้อน/เย็น/ปั่น บวกราคาอัตโนมัติ, ระดับความหวาน, พักบิล, ส่วนลด, Service charge
- **ชำระเงิน:** เงินสด (คำนวณเงินทอน), บัตร และ QR โอนเงิน 3 แบบ
  1. สร้างจากเบอร์ PromptPay และใส่ยอดเงินอัตโนมัติ
  2. **อัปโหลดรูป QR ของร้าน** เช่น แม่มณี / K SHOP / QR ร้านค้าธนาคาร ระบบจะอ่าน QR แล้ว**ใส่ยอดเงินอัตโนมัติ**
  3. แสดงรูป QR ตามต้นฉบับ (ลูกค้ากรอกยอดเงินเอง) ใช้ในกรณีที่ระบบอ่าน QR ไม่ได้
- **QR สั่งที่โต๊ะ:** ออเดอร์เด้งเข้าหน้าร้าน**ทันที** พร้อมเสียงแจ้งเตือน และลูกค้าเห็นสถานะเปลี่ยนแบบเรียลไทม์
- **พิมพ์ใบเสร็จ:** เครื่องพิมพ์ความร้อน 58/80 มม. พร้อมโลโก้ และพิมพ์บิลค้างชำระที่มี QR ได้
- **วิเคราะห์:**
  - ช่วงเวลาที่ลูกค้ามา (รายชั่วโมง และตาราง วัน × เวลา)
  - เมนูขายดีในแต่ละช่วงเวลา
  - สัดส่วน **ร้อน / เย็น / ปั่น** แยกตาม ลูกค้าทั้งหมด / ลูกค้าประจำ / บิลใหญ่ / ช่วงเวลา / เมนู
  - ลูกค้าที่สั่งบ่อย: จำนวนครั้ง, ยอดรวม, เมนูโปรด, ชอบร้อนหรือเย็น และช่วงเวลาที่มาเป็นประจำ
  - สรุปข้อความอัตโนมัติ และ**ส่งออก CSV** (เปิดใน Excel / Google Sheets ได้)

> ข้อมูลลูกค้าประจำมาจากช่อง **"เบอร์ลูกค้า"** ในหน้าขาย และช่องเบอร์โทร (ไม่บังคับ) ที่ลูกค้ากรอกตอนสั่งผ่าน QR

---

## ติดตั้ง (ประมาณ 15 นาที)

### 1) สร้างโปรเจกต์ Firebase
1. เข้า https://console.firebase.google.com แล้วกด **Create project** (ใช้แพ็กเกจ Spark ฟรีได้)
2. **Build → Firestore Database → Create database**
   - Location: `asia-southeast1 (Singapore)` (ใกล้ไทย ตอบสนองเร็ว)
   - Start in **production mode**
3. **Build → Authentication → Get started →** เปิด **Email/Password**
4. **Project settings → General → Your apps →** กดไอคอน `</>` เพื่อเพิ่ม Web app แล้วคัดลอกค่า `firebaseConfig`

### 2) ใส่ Security Rules
ไปที่ **Firestore → Rules** แล้ววางเนื้อหาจากไฟล์ `firestore.rules` จากนั้นกด **Publish**
(หรือใช้ CLI: `firebase deploy --only firestore:rules`)

### 3) สร้างบัญชีพนักงาน
1. **Authentication → Users → Add user** แล้วใส่อีเมลและรหัสผ่าน
2. คัดลอก **User UID** ของบัญชีนั้น
3. **Firestore → Start collection** ตั้งชื่อ `staff` แล้วตั้ง Document ID = **UID ที่คัดลอกมา**
   ใส่ field อะไรก็ได้ เช่น `name: "เจ้าของร้าน"`, `role: "owner"`

> ถ้าล็อกอินแล้วขึ้นหน้า "ยังไม่มีสิทธิ์พนักงาน" ระบบจะแสดง UID ให้กดคัดลอกไปสร้างเอกสารในข้อ 3 ได้เลย

### 4) ใส่ค่าใน `config.js`
```js
window.CAFE_CONFIG = {
  firebase: {
    apiKey: 'AIza...',
    authDomain: 'dee-alert-pos.firebaseapp.com',
    projectId: 'dee-alert-pos',
    storageBucket: 'dee-alert-pos.firebasestorage.app',
    messagingSenderId: '...',
    appId: '1:...:web:...'
  },
  publicUrl: ''   // ใส่โดเมนจริงหลัง deploy เช่น 'https://deealert.vercel.app/'
};
```
ค่าเหล่านี้**ไม่ใช่ความลับ** commit ขึ้น GitHub ได้ เพราะความปลอดภัยของข้อมูลมาจาก `firestore.rules`

### 5) GitHub → Vercel
```bash
git add . && git commit -m "Dee Alert POS v2 (Firebase)" && git push
```
ใน Vercel กด Import repo แล้วตั้ง Framework: **Other** · Build Command: *(ว่าง)* · Output: *(ว่าง)*

### 6) อนุญาตโดเมนสำหรับล็อกอิน
**Authentication → Settings → Authorized domains →** เพิ่มโดเมน Vercel เช่น `deealert.vercel.app`

### 7) เริ่มใช้งาน
1. เปิดเว็บแล้วล็อกอินพนักงาน
2. ไปที่ **ตั้งค่า** แล้วใส่ข้อมูลร้าน กับ PromptPay หรืออัปโหลดรูป QR รับเงิน
3. ไปที่ **เมนู** แล้วเพิ่มเมนูพร้อมรูป
4. ใน **ตั้งค่า** สร้างและพิมพ์ **QR โต๊ะ**

---

## โครงสร้างไฟล์
```
├── index.html            หน้าเว็บ (POS / หน้าลูกค้า / ล็อกอิน)
├── config.js             ← ค่า Firebase
├── css/style.css         ธีม Navy × Cream (แก้สีที่ :root)
├── js/
│   ├── app.js            UI ทั้งหมด
│   ├── store.js          ชั้นข้อมูล: Firestore + Auth (และ Demo mode)
│   ├── core.js           ราคา, ร้อน/เย็น/ปั่น, PromptPay / อ่าน-แก้ QR (EMVCo)
│   └── analytics.js      คำนวณสถิติ & ส่งออก CSV
├── assets/               โลโก้, ไอคอน
├── firestore.rules       กฎความปลอดภัย
├── firebase.json         สำหรับ deploy rules ด้วย Firebase CLI
└── vercel.json
```

## โครงสร้างข้อมูลใน Firestore
| Collection | เอกสาร | เก็บอะไร |
|---|---|---|
| `settings` | `shop` | ข้อมูลร้าน, PromptPay, รูป/ข้อมูล QR รับเงิน, ตั้งค่าใบเสร็จ |
| `menu` | auto id | name, category, price, options (`ร้อน:0, เย็น:10, ปั่น:20`), image, available, sort |
| `orders` | auto id | dayKey, queue, createdAt, source, table, customer, customerKey, items[], ยอดเงิน, paymentMethod, status |
| `counters` | `YYYY-MM-DD` | เลขคิวล่าสุดของวัน |
| `staff` | UID | รายชื่อพนักงานที่มีสิทธิ์ |

**สิทธิ์ (firestore.rules)**
- ลูกค้าที่ไม่ได้ล็อกอิน อ่านเมนูและตั้งค่าร้านได้, สร้างออเดอร์ได้เฉพาะสถานะ `pending` และอ่านออเดอร์ของตัวเองได้ทีละรายการ
- ฟังก์ชันอื่นทั้งหมด (ดูรายการออเดอร์, รับชำระ, แก้เมนู, ดูรายงาน) ต้องเป็นพนักงาน
- ตอนรับชำระ ระบบจะคำนวณราคาใหม่จากเมนูปัจจุบันเสมอ ลูกค้าจึงแก้ราคาเองไม่ได้

## รูปภาพ
รูปเมนูและรูป QR จะถูก**ย่อขนาดแล้วเก็บใน Firestore โดยตรง** จึงไม่ต้องใช้ Firebase Storage (ซึ่งตอนนี้ต้องใช้แพ็กเกจ Blaze) ทำให้ใช้แพ็กเกจฟรีได้ทั้งระบบ

## QR รับเงินจากรูป: ควรรู้
- รองรับ QR มาตรฐาน **Thai QR / PromptPay / Bill Payment (EMVCo)** ระบบตรวจ CRC ก่อนใช้ทุกครั้ง
- ก่อนใช้จริง **ลองสแกนจ่ายยอดเล็ก ๆ (เช่น 1 บาท) ด้วยแอปธนาคาร 1 ครั้ง** เพื่อยืนยันว่ายอดเงินขึ้นถูกต้องและเงินเข้าบัญชีที่ถูก
- ถ้า QR ของร้านไม่รองรับการใส่ยอดเงิน ให้เลือกโหมด "แสดงรูป QR ตามต้นฉบับ"
- ระบบไม่ได้เช็กว่าเงินเข้าแล้วหรือยัง พนักงานต้องดูแอปธนาคาร/สลิปก่อนกดยืนยัน

## โหมดทดลอง
ถ้า `config.js` ยังว่าง หน้าเว็บจะทำงานแบบ Demo (ข้อมูลเก็บในเบราว์เซอร์)
- ล็อกอินด้วยอีเมลและรหัสผ่านอะไรก็ได้
- ไปที่ **ตั้งค่า → สร้างยอดขายตัวอย่าง 30 วัน** เพื่อดูหน้าวิเคราะห์
- ทดลองบนเครื่องตัวเองต้องเปิดผ่าน web server เช่น `npx serve .` หรือ `python3 -m http.server` (เปิดไฟล์ตรง ๆ ไม่ได้ เพราะใช้ ES modules)
