/* =========================================================
   FIREBASE CONFIGURATION & ROLE-BASED ACCESS CONTROL
   ========================================================= */

// 1. กำหนดสิทธิ์ (Role) ตามอีเมล Google ที่ลงชื่อเข้าใช้
// เพิ่มหรือแก้ไขอีเมลคนขับตรงนี้ได้ทันที (ใช้ตัวพิมพ์เล็กทั้งหมด)
export const STAFF_ROLES = {
  "tiwzai636@gmail.com": {
    role: "driver",
    car: "city",
    name: "คนขับ Honda City (ขท 1604)"
  },
  "sax15s7a@gmail.com": {
    role: "driver",
    car: "civic",
    name: "คนขับ Honda Civic RS (7ขธ 2509)"
  },
  "satawat@wpptech.ac.th": {
    role: "admin",
    car: "all",
    name: "แอดมิน (ควบคุมได้ทั้ง 2 คัน)"
  }
};

// 2. ค่าเชื่อมต่อโปรเจกต์ Firebase ของคุณ
export const firebaseConfig = {
  apiKey: "AIzaSyAUQiZb-9V5QeDsLdJQIiREmRuj0ywL2VM",
  authDomain: "car-booking-app-907d6.firebaseapp.com",
  projectId: "car-booking-app-907d6",
  storageBucket: "car-booking-app-907d6.firebasestorage.app",
  messagingSenderId: "1004142995977",
  appId: "1:1004142995977:web:9f5103602aa58c65a1a6d8",
  measurementId: "G-BMYT8N186Q"
};

// ฟังก์ชันตรวจสอบสิทธิ์จากอีเมล
export function getUserRole(email) {
  if (!email) return { role: "customer", car: null, name: "ลูกค้าทั่วไป" };
  const normalized = email.trim().toLowerCase();
  return STAFF_ROLES[normalized] || { role: "customer", car: null, name: "ลูกค้าทั่วไป" };
}