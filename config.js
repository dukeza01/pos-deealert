/**
 * ตั้งค่า Firebase
 * ---------------------------------------------
 * 1) Firebase Console → Project settings → General → Your apps → Web app (</>)
 * 2) คัดลอกค่า firebaseConfig มาวางด้านล่าง
 * 3) ถ้าเว้นว่าง ระบบจะเปิดในโหมดทดลอง (ข้อมูลเก็บในเบราว์เซอร์)
 *
 * หมายเหตุ: ค่าเหล่านี้ไม่ใช่ความลับ (Firebase ออกแบบให้อยู่ฝั่งหน้าเว็บ)
 * ความปลอดภัยของข้อมูลมาจากไฟล์ firestore.rules
 */
window.CAFE_CONFIG = {
  firebase: {
    apiKey: "AIzaSyAYy8ckUv1QCiLERSDYcmHVZCmkfQ0gCTQ",
    authDomain: "cafe-pos-95727.firebaseapp.com",
    projectId: "cafe-pos-95727",
    storageBucket: "cafe-pos-95727.firebasestorage.app",
    messagingSenderId: "475353616235",
    measurementId: "G-MRVT3XEWRZ",
    appId: "1:475353616235:web:6a1790d9ea359b874d462e",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
  },
  // (ไม่บังคับ) โดเมนจริงสำหรับสร้าง QR โต๊ะ เช่น 'https://deealert.vercel.app/'
  publicUrl: ''
};
