import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, getUserRole } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

const CAR_META = {
  city: {
    title: "HONDA CITY TURBO (ดำ)",
    plate: "ทะเบียน ขท 1604 เชียงราย",
    avatar: "https://s.imgz.io/2026/11/26/DriverCityc67790b90c6c7684.png",
    defaultLocation: "อ.เวียงป่าเป้า"
  },
  civic: {
    title: "HONDA CIVIC RS (ขาว)",
    plate: "ทะเบียน 7ขธ 2509 กรุงเทพฯ",
    avatar: "https://s.imgz.io/2026/11/26/DriverCivic5d50597007583e69.png",
    defaultLocation: "อ.เวียงป่าเป้า"
  }
};

const ALL_HOURS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00"
];
const AFTER_WORK_HOURS = ["06:00", "07:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00"];

let activeCar = null;
let currentCarData = { zone: "wiangpapao", available: true, status: "online", locationNote: "อ.เวียงป่าเป้า" };
let selectedFreeHours = new Set(AFTER_WORK_HOURS);
let unsubscribeFleet = null;

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initAuthListeners();
  initDashboardButtons();
});

function initTheme() {
  const savedTheme = localStorage.getItem("cnx_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);
  const btn = document.getElementById("theme-toggle");
  if (btn) {
    btn.textContent = savedTheme === "dark" ? "☀️" : "🌙";
    btn.addEventListener("click", () => {
      const curr = document.documentElement.getAttribute("data-theme");
      const next = curr === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("cnx_theme", next);
      btn.textContent = next === "dark" ? "☀️" : "🌙";
    });
  }
}

function initAuthListeners() {
  document.getElementById("btn-google-driver-login").addEventListener("click", async () => {
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      alert("ไม่สามารถเข้าสู่ระบบ Google ได้: " + err.message);
    }
  });

  const handleLogout = async () => {
    if (unsubscribeFleet) unsubscribeFleet();
    await signOut(auth);
  };

  document.getElementById("btn-driver-logout").addEventListener("click", handleLogout);
  document.getElementById("btn-unauth-signout").addEventListener("click", handleLogout);

  onAuthStateChanged(auth, (user) => {
    const loginSec = document.getElementById("driver-login-section");
    const dashSec = document.getElementById("driver-dashboard-section");
    const unauthAlert = document.getElementById("unauthorized-alert");

    if (!user) {
      loginSec.style.display = "block";
      dashSec.style.display = "none";
      unauthAlert.style.display = "none";
      return;
    }

    const roleInfo = getUserRole(user.email);
    if (roleInfo.role === "driver" || roleInfo.role === "admin") {
      loginSec.style.display = "none";
      dashSec.style.display = "block";
      document.getElementById("dash-user-email").textContent = `ล็อกอินแล้ว: ${user.email}`;

      const adminTabs = document.getElementById("admin-car-tabs");
      if (roleInfo.role === "admin") {
        adminTabs.style.display = "flex";
        switchControlledCar("city");
      } else {
        adminTabs.style.display = "none";
        switchControlledCar(roleInfo.car);
      }
    } else {
      loginSec.style.display = "block";
      dashSec.style.display = "none";
      unauthAlert.style.display = "block";
      document.getElementById("unauth-email-text").textContent = user.email;
    }
  });
}

function switchControlledCar(carKey) {
  activeCar = carKey;
  const meta = CAR_META[carKey];

  document.getElementById("dash-driver-avatar").src = meta.avatar;
  document.getElementById("dash-car-title").textContent = meta.title;
  document.getElementById("dash-car-plate").textContent = meta.plate;

  document.querySelectorAll("#admin-car-tabs button").forEach((b) => {
    b.classList.toggle("active", b.dataset.switchCar === carKey);
  });

  if (unsubscribeFleet) unsubscribeFleet();
  unsubscribeFleet = onSnapshot(doc(db, "fleet", carKey), (snap) => {
    if (snap.exists()) {
      currentCarData = snap.data();
    } else {
      const todayStr = new Date().toISOString().split("T")[0];
      const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
      currentCarData = {
        zone: "wiangpapao",
        available: true,
        status: "online",
        locationNote: meta.defaultLocation,
        schedule: {
          startDate: todayStr,
          endDate: nextMonth,
          hours: AFTER_WORK_HOURS
        }
      };
      setDoc(doc(db, "fleet", carKey), currentCarData);
    }
    refreshDashboardUI();
  });
}

function refreshDashboardUI() {
  document.getElementById("btn-zone-wpp").classList.toggle("active-wpp", currentCarData.zone === "wiangpapao");
  document.getElementById("btn-zone-cnx").classList.toggle("active-cnx", currentCarData.zone === "chiangmai");

  document.getElementById("btn-status-online").classList.toggle("active-online", currentCarData.available === true);
  document.getElementById("btn-status-busy").classList.toggle("active-busy", currentCarData.available === false);

  document.getElementById("driver-location-input").value = currentCarData.locationNote || "";

  // โหลดค่าตารางวันเวลาว่างมาแสดงบนหน้าจอคนขับ
  const todayStr = new Date().toISOString().split("T")[0];
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
  const sched = currentCarData.schedule || {};

  document.getElementById("sched-start-date").value = sched.startDate || todayStr;
  document.getElementById("sched-end-date").value = sched.endDate || nextMonth;

  selectedFreeHours = new Set(Array.isArray(sched.hours) ? sched.hours : AFTER_WORK_HOURS);
  renderDriverHourButtons();
}

function renderDriverHourButtons() {
  const grid = document.getElementById("driver-hours-grid");
  if (!grid) return;
  grid.innerHTML = "";

  ALL_HOURS.forEach((time) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const isFree = selectedFreeHours.has(time);
    btn.className = `driver-hour-btn ${isFree ? "is-free" : ""}`;
    btn.textContent = isFree ? `✓ ${time}` : time;

    btn.addEventListener("click", () => {
      if (selectedFreeHours.has(time)) {
        selectedFreeHours.delete(time);
      } else {
        selectedFreeHours.add(time);
      }
      renderDriverHourButtons();
    });

    grid.appendChild(btn);
  });
}

async function updateCarFirestore(patch) {
  if (!activeCar) return;
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} น.`;

  await setDoc(
    doc(db, "fleet", activeCar),
    { ...currentCarData, ...patch, updatedAt: timeStr },
    { merge: true }
  );

  const toast = document.getElementById("driver-save-toast");
  toast.style.display = "block";
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 2500);
}

function initDashboardButtons() {
  document.querySelectorAll("#admin-car-tabs button").forEach((btn) => {
    btn.addEventListener("click", () => switchControlledCar(btn.dataset.switchCar));
  });

  document.getElementById("btn-zone-wpp").addEventListener("click", () => {
    const nextLoc = !currentCarData.locationNote || currentCarData.locationNote.includes("เชียงใหม่")
      ? "อ.เวียงป่าเป้า"
      : currentCarData.locationNote;
    updateCarFirestore({ zone: "wiangpapao", locationNote: nextLoc });
  });

  document.getElementById("btn-zone-cnx").addEventListener("click", () => {
    const nextLoc = !currentCarData.locationNote || currentCarData.locationNote.includes("เวียงป่าเป้า")
      ? "ตัวเมืองเชียงใหม่"
      : currentCarData.locationNote;
    updateCarFirestore({ zone: "chiangmai", locationNote: nextLoc });
  });

  document.getElementById("btn-status-online").addEventListener("click", () => {
    updateCarFirestore({ available: true, status: "online" });
  });

  document.getElementById("btn-status-busy").addEventListener("click", () => {
    updateCarFirestore({ available: false, status: "busy" });
  });

  document.getElementById("btn-driver-gps").addEventListener("click", () => {
    const locInput = document.getElementById("driver-location-input");
    if (!navigator.geolocation) {
      alert("อุปกรณ์ไม่รองรับ GPS");
      return;
    }
    locInput.value = "กำลังค้นหาพิกัด GPS...";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        locInput.value = `พิกัด GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`;
      },
      () => {
        alert("ไม่สามารถดึงพิกัดได้ กรุณาพิมพ์ชื่อสถานที่เองครับ");
        locInput.value = "";
      }
    );
  });

  document.getElementById("btn-save-location").addEventListener("click", () => {
    const locVal = document.getElementById("driver-location-input").value.trim();
    updateCarFirestore({ locationNote: locVal || CAR_META[activeCar].defaultLocation });
  });

  // ปุ่มลัดเลือกช่วงเวลาว่างของคนขับ
  document.getElementById("btn-preset-all").addEventListener("click", () => {
    selectedFreeHours = new Set(ALL_HOURS);
    renderDriverHourButtons();
  });

  document.getElementById("btn-preset-afterwork").addEventListener("click", () => {
    selectedFreeHours = new Set(AFTER_WORK_HOURS);
    renderDriverHourButtons();
  });

  document.getElementById("btn-preset-clear").addEventListener("click", () => {
    selectedFreeHours.clear();
    renderDriverHourButtons();
  });

  // บันทึกช่วงวันที่ & เวลาว่างขึ้น Firestore
  document.getElementById("btn-save-schedule").addEventListener("click", () => {
    const startDate = document.getElementById("sched-start-date").value;
    const endDate = document.getElementById("sched-end-date").value;

    if (!startDate || !endDate || startDate > endDate) {
      alert("กรุณาเลือกช่วงวันที่ให้ถูกต้อง (วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด)");
      return;
    }

    const sortedHours = ALL_HOURS.filter((h) => selectedFreeHours.has(h));
    updateCarFirestore({
      schedule: {
        startDate,
        endDate,
        hours: sortedHours
      }
    });
  });
}