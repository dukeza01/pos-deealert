# Dee Alert POS

ระบบขายหน้าร้านคาเฟ่ **Dee Alert ดีอะเลิร์ท**
หน้าเว็บ (static) โฮสต์บน **Vercel** · หลังบ้านเป็น **Google Apps Script** · เก็บข้อมูลใน **Google Sheets**

```
[ iPad / มือถือ / PC ]  ──HTTPS──▶  Vercel (index.html, js, css)
                                      │  fetch POST (JSON)
                                      ▼
                         Google Apps Script Web App (gas/Code.gs)
                                      │
                                      ▼
                              Google Sheets + Google Drive (รูปเมนู)
```

## โครงสร้างไฟล์
```
├── index.html             หน้าเว็บหลัก (POS + หน้าลูกค้า)
├── config.js              ← ใส่ URL ของ Apps Script ที่นี่
├── css/style.css          ธีม (แก้สีได้ที่ :root)
├── js/app.js              logic ทั้งหมด + Demo mode
├── assets/                โลโก้, favicon, icon PWA
├── manifest.webmanifest   ติดตั้งเป็นแอปบน iPad/มือถือได้ (Add to Home Screen)
├── vercel.json            ตั้งค่า cache/headers
├── .vercelignore          ไม่ deploy โฟลเดอร์ gas/ ขึ้น Vercel
└── gas/Code.gs            โค้ดหลังบ้าน (วางใน Apps Script)
```

---

## ขั้นที่ 1: ตั้งค่าหลังบ้าน (Google Sheets + Apps Script)
1. เปิด https://sheets.new แล้วตั้งชื่อ เช่น `Dee Alert POS`
2. ไปที่ **Extensions → Apps Script** แล้ววางโค้ดจาก `gas/Code.gs` ทับลงในไฟล์ `Code.gs` จากนั้นกดบันทึก
3. เลือกฟังก์ชัน `setup` แล้วกด **Run** และกดอนุญาตสิทธิ์ (Advanced → Go to … → Allow)
   ระบบจะสร้างชีต `Menu`, `Orders`, `OrderItems`, `Settings` พร้อมเมนูตัวอย่าง
4. กด **Deploy → New deployment →** ⚙️ **Web app** แล้วตั้งค่า:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. กด Deploy แล้วคัดลอก URL ที่ลงท้ายด้วย `/exec`
   เปิด URL นี้ใน browser จะต้องเห็นข้อความ `{"ok":true,"service":"Dee Alert POS API",...}`

## ขั้นที่ 2: ใส่ URL ใน config.js
```js
window.CAFE_CONFIG = {
  apiUrl: 'https://script.google.com/macros/s/XXXXXXXX/exec',
  publicUrl: ''   // ใส่โดเมนจริงหลัง deploy เช่น https://deealert.vercel.app/
};
```

## ขั้นที่ 3: ขึ้น GitHub
```bash
git init
git add .
git commit -m "Dee Alert POS"
git branch -M main
git remote add origin https://github.com/<username>/dee-alert-pos.git
git push -u origin main
```

## ขั้นที่ 4: Deploy บน Vercel
1. เข้า https://vercel.com/new → **Import** repo `dee-alert-pos`
2. Framework Preset: **Other** · Build Command: *(เว้นว่าง)* · Output Directory: *(เว้นว่าง / `.`)*
3. กด **Deploy** จะได้ URL เช่น `https://dee-alert-pos.vercel.app`
4. (ไม่บังคับ) ผูกโดเมนของร้านที่ **Settings → Domains**

ทุกครั้งที่ `git push` ระบบ Vercel จะ deploy ใหม่ให้อัตโนมัติ

## การใช้งาน
| หน้า | URL |
|---|---|
| แคชเชียร์ / หลังร้าน | `https://<โดเมน>/` (PIN เริ่มต้น **1234**, เปลี่ยนทันทีในตั้งค่า) |
| ลูกค้าสั่งที่โต๊ะ | `https://<โดเมน>/?mode=customer&table=5` |
| ลูกค้าสั่งกลับบ้าน | `https://<โดเมน>/?mode=customer` |

QR ประจำโต๊ะสร้างและพิมพ์ได้จาก **ตั้งค่า → สร้าง & พิมพ์ QR โต๊ะ** (ระบบใช้โดเมน Vercel ให้อัตโนมัติ)

---

## สิ่งที่ต้องรู้
- **แก้โค้ดหลังบ้าน (`Code.gs`)** ต้องกด **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** ทุกครั้ง แบบนี้ URL จะเหมือนเดิม และไม่ต้องแก้ `config.js`
  ถ้ากด "New deployment" จะได้ URL ใหม่ ต้องนำ URL นั้นไปใส่ `config.js` ใหม่
- **แก้หน้าเว็บ** แค่ `git push` แล้ว Vercel จะ deploy ให้เอง
- หน้าเว็บเรียก API ด้วย `Content-Type: text/plain` เพื่อหลีกเลี่ยง CORS preflight (Apps Script ไม่รองรับ OPTIONS) **ห้ามเปลี่ยนเป็น application/json**
- URL ของ Apps Script ไม่ใช่ความลับ (ใครเปิดเว็บก็เห็นได้) ฟังก์ชันพนักงานทั้งหมดป้องกันด้วย PIN จึงควรตั้ง PIN **6–8 หลัก**
- ถ้า `apiUrl` ว่าง เว็บจะเปิดเป็น **โหมดทดลอง** (มีป้ายสีส้มมุมจอ) ใช้ข้อมูลจำลองในเบราว์เซอร์
- Apps Script ตอบประมาณ 1–2 วินาทีต่อคำสั่ง เหมาะกับร้านหลักร้อยบิลต่อวัน

## การพิมพ์ใบเสร็จ
- ใช้เครื่องพิมพ์ความร้อน 58/80 มม. แล้วตั้งขนาดให้ตรงกับเครื่องในหน้า **ตั้งค่า**
- ในหน้าต่างพิมพ์ของ Chrome ตั้ง **Margins: None** และปิด **Headers and footers**
- ถ้าเปิด Chrome ด้วย `--kiosk-printing` จะพิมพ์ได้ทันทีโดยไม่ต้องกดยืนยัน (Windows)

## ธีม & โลโก้
- สีหลักอยู่ที่ `css/style.css` ในส่วน `:root { --brand: #0b2c5f; ... }`
- เปลี่ยนโลโก้ได้ 2 วิธี:
  - แทนที่ไฟล์ `assets/logo.webp`
  - ใส่ลิงก์รูปในหน้า **ตั้งค่า → ลิงก์โลโก้**

## ข้อมูลใน Google Sheets
| ชีต | เก็บอะไร |
|---|---|
| `Menu` | id, name, category, price, options (`ร้อน:0, เย็น:10, ปั่น:20`), image, available, sort |
| `Orders` | 1 แถว/บิล: เลขที่, คิว, เวลา, ช่องทาง, โต๊ะ, ยอด, ส่วนลด, service, วิธีชำระ, สถานะ |
| `OrderItems` | 1 แถว/รายการ (เอาไปทำ Pivot / Looker Studio ได้) |
| `Settings` | ค่าตั้งร้าน, PromptPay, PIN |
