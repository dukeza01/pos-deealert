/**
 * ตั้งค่าการเชื่อมต่อกับ Google Apps Script
 * -----------------------------------------
 * apiUrl    : Web app URL ที่ได้จาก Apps Script (Deploy > Web app) ลงท้ายด้วย /exec
 *             ถ้าเว้นว่าง ระบบจะเปิดในโหมดทดลอง (Demo) ใช้ข้อมูลจำลอง
 * publicUrl : (ไม่บังคับ) โดเมนหน้าเว็บสำหรับสร้าง QR โต๊ะ เช่น https://deealert.vercel.app/
 *             เว้นว่าง = ใช้โดเมนที่เปิดอยู่ตอนนี้
 */
window.CAFE_CONFIG = {
  apiUrl: 'https://script.google.com/macros/s/AKfycbyolLhlIhw91H93OIPJzUwTIWbNrCatayGbs9eU4xX-dgDXcbeaIp2j8c3Uowf8wH4b/exec',
  publicUrl: ''
};
