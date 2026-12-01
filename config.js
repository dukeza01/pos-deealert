/**
 * ตั้งค่า Firebase
 * ---------------------------------------------
 * 1) Firebase Console → Project settings → General → Your apps → Web app (</>)
 * 2) คัดลอกค่า firebaseConfig มาวางด้านล่าง
 * 3) ถ้าเว้นว่าง ระบบจะเปิดในโหมดทดลอง (ข้อมูลเก็บในเบราว์เซอร์)
 *
 * ค่าเหล่านี้ไม่ใช่ความลับ — ความปลอดภัยมาจาก firestore.rules และ Firebase Auth
 */
window.CAFE_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyAYy8ckUv1QCiLERSDYcmHVZCmkfQ0gCTQ',
    authDomain: 'cafe-pos-95727.firebaseapp.com',
    projectId: 'cafe-pos-95727',
    storageBucket: 'cafe-pos-95727.firebasestorage.app',
    messagingSenderId: '475353616235',
    appId: '1:475353616235:web:6a1790d9ea359b874d462e'
  },

  /**
   * บัญชีสำหรับเข้าด้วย passcode 6 หลัก
   * passcode = "รหัสผ่าน" ของอีเมลนั้นใน Firebase Authentication
   * (อีเมลไม่ต้องมีจริง ใช้เป็นชื่อบัญชีเท่านั้น และห้ามใส่ passcode ไว้ในไฟล์นี้)
   */
  accounts: {
    owner: 'owner@deealert.cafe',   // เจ้าของร้าน
    staff: 'staff@deealert.cafe'    // ลูกน้อง
  },

  // (ไม่บังคับ) โดเมนจริงสำหรับสร้าง QR โต๊ะ เช่น 'https://deealert.vercel.app/'
  publicUrl: ''
};
