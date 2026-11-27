import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

/* =========================================================
   WPP DRIVER — REAL-TIME AVAILABILITY & DIRECT CONTACT
   ========================================================= */

const WPP_DRIVERS = {
  city: {
    id: "city",
    modelTitle: "HONDA CITY",
    fullTitle: "Honda City Turbo (สีดำ)",
    plate: "ขท 1604 เชียงราย",
    baseFare: 40,
    perKm: 9,
    status: "online",
    locationNote: "อ.เวียงป่าเป้า",
    schedule: null // เก็บ { startDate, endDate, hours: [...] } จากคนขับ
  },
  civic: {
    id: "civic",
    modelTitle: "HONDA CIVIC RS",
    fullTitle: "Honda Civic RS (สีขาว)",
    plate: "7ขธ 2509 กรุงเทพฯ",
    baseFare: 50,
    perKm: 12,
    status: "online",
    locationNote: "อ.เวียงป่าเป้า",
    schedule: null
  }
};

const ALL_HOURS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00"
];
const DEFAULT_FREE_HOURS = ["06:00", "07:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00"];

let selectedCar = "any"; // "city" | "civic" | "any"
let selectedTimeSlot = "";

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initStageIntro();
  initCarSelectionInteractions();
  initBookingForm();
  syncDriverFleetStatus();
});

/* ---------------------------------------------------------
   1. SYNC FLEET STATUS & DRIVER SCHEDULE FROM FIRESTORE
   --------------------------------------------------------- */
function syncDriverFleetStatus() {
  const applyFleetData = (carKey, data) => {
    if (!data) return;
    const isInWpp = !data.zone || data.zone === "wiangpapao";
    const isOnline = isInWpp && (data.available !== false && data.status !== "busy");

    WPP_DRIVERS[carKey].status = isOnline ? "online" : "busy";
    WPP_DRIVERS[carKey].locationNote = data.locationNote || WPP_DRIVERS[carKey].locationNote;
    WPP_DRIVERS[carKey].schedule = data.schedule || null;

    const stageSide = document.getElementById(`side-${carKey}`);
    if (stageSide) {
      stageSide.classList.toggle("away-zone", !isInWpp);
    }

    const pillEl = document.getElementById(`status-pill-${carKey}`);
    const contactPillEl = document.getElementById(`contact-pill-${carKey}`);
    const locEl = document.getElementById(`location-${carKey}`);

    const statusLabel = !isInWpp
      ? "● อยู่เชียงใหม่"
      : isOnline
        ? "● ว่างพร้อมรับงาน"
        : "● ไม่ว่าง / ติดภารกิจ";

    if (pillEl) {
      pillEl.className = isOnline ? "pill-online" : "pill-busy";
      pillEl.textContent = statusLabel;
    }
    if (contactPillEl) {
      contactPillEl.className = isOnline ? "pill-online" : "pill-busy";
      contactPillEl.textContent = isOnline ? "ว่างพร้อมรับงาน" : "ไม่ว่างชั่วคราว";
    }
    if (locEl) {
      const timeTag = data.updatedAt ? ` (${data.updatedAt})` : "";
      locEl.textContent = `${WPP_DRIVERS[carKey].locationNote}${timeTag}`;
    }

    updateTopZoneAlert();

    // อัปเดตตารางเวลาว่างทันทีเมื่อคนขับเปลี่ยนการตั้งค่า
    const dateInput = document.getElementById("wpp-date");
    if (dateInput && dateInput.value) {
      renderTimeSlots(dateInput.value);
    }
  };

  const updateTopZoneAlert = () => {
    const alertBanner = document.getElementById("wpp-zone-alert");
    const alertText = document.getElementById("wpp-zone-alert-text");
    if (!alertBanner || !alertText) return;

    const cityBusy = WPP_DRIVERS.city.status !== "online";
    const civicBusy = WPP_DRIVERS.civic.status !== "online";

    if (cityBusy && civicBusy) {
      alertBanner.style.display = "flex";
      alertText.textContent = "ขณะนี้รถทั้ง 2 คันไม่ว่างในพื้นที่ อ.เวียงป่าเป้า (ตรวจสอบตารางเวลาว่างล่วงหน้าได้ด้านล่าง)";
    } else if (cityBusy) {
      alertBanner.style.display = "flex";
      alertText.textContent = "Honda City ไม่ว่าง ณ เวลานี้ — Honda Civic RS พร้อมให้บริการ";
    } else if (civicBusy) {
      alertBanner.style.display = "flex";
      alertText.textContent = "Honda Civic RS ไม่ว่าง ณ เวลานี้ — Honda City พร้อมให้บริการ";
    } else {
      alertBanner.style.display = "none";
    }
  };

  onSnapshot(doc(db, "fleet", "city"), (snap) => {
    if (snap.exists()) applyFleetData("city", snap.data());
  });

  onSnapshot(doc(db, "fleet", "civic"), (snap) => {
    if (snap.exists()) applyFleetData("civic", snap.data());
  });
}

/* ---------------------------------------------------------
   2. SHARED DARK / LIGHT THEME
   --------------------------------------------------------- */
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

/* ---------------------------------------------------------
   3. CINEMATIC STAGE INTRO
   --------------------------------------------------------- */
function initStageIntro() {
  const stage = document.getElementById("wpp-stage");
  if (!stage) return;
  requestAnimationFrame(() => {
    setTimeout(() => {
      stage.classList.add("is-ready");
    }, 150);
  });
}

/* ---------------------------------------------------------
   4. CAR SELECTION & HOVER SPOTLIGHT
   --------------------------------------------------------- */
function initCarSelectionInteractions() {
  const stage = document.getElementById("wpp-stage");
  const arena = document.querySelector(".wpp-duo-arena");
  const centerHeader = document.getElementById("wpp-center-header");
  const modelCallout = document.getElementById("wpp-model-callout");
  const sideCity = document.getElementById("side-city");
  const sideCivic = document.getElementById("side-civic");
  const btnReset = document.getElementById("btn-reset-car");
  const selectedCarLabel = document.getElementById("selected-car-label");
  const fleetCards = document.querySelectorAll(".fleet-card");
  const carSelectDropdown = document.getElementById("wpp-car-select");

  if (!stage || !sideCity || !sideCivic) return;

  const showModelCallout = (text) => {
    centerHeader.classList.add("is-hidden");
    modelCallout.textContent = text;
    modelCallout.classList.add("visible");
  };

  const showDefaultBranding = () => {
    modelCallout.classList.remove("visible");
    centerHeader.classList.remove("is-hidden");
  };

  let isCollapsing = false;

  const resetToDuoView = () => {
    isCollapsing = true;
    selectedCar = "any";
    stage.classList.remove("selected-city", "selected-civic");
    sideCity.classList.remove("dimmed");
    sideCivic.classList.remove("dimmed");
    showDefaultBranding();
    btnReset.classList.remove("visible");
    selectedCarLabel.textContent = "แตะที่รถหรือคนขับเพื่อเลือกคันที่ต้องการ (หรือดูคิวว่างทั้ง 2 คัน)";
    fleetCards.forEach((c) => c.classList.remove("active-choice"));
    if (carSelectDropdown) carSelectDropdown.value = "any";

    const dateInput = document.getElementById("wpp-date");
    if (dateInput) renderTimeSlots(dateInput.value);
    calculateWppFare();

    setTimeout(() => {
      isCollapsing = false;
    }, 900);
  };

  window.applyCarChoice = (carKey) => {
    selectedCar = carKey;
    stage.classList.remove("selected-city", "selected-civic");
    sideCity.classList.remove("dimmed");
    sideCivic.classList.remove("dimmed");

    if (carKey === "city" || carKey === "civic") {
      stage.classList.add(`selected-${carKey}`);
      showModelCallout(WPP_DRIVERS[carKey].modelTitle);
      btnReset.classList.add("visible");
      selectedCarLabel.textContent = `เลือกแล้ว: ${WPP_DRIVERS[carKey].fullTitle} (แตะซ้ำเพื่อดูรถทั้ง 2 คัน)`;
    } else {
      resetToDuoView();
      return;
    }

    fleetCards.forEach((c) => {
      c.classList.toggle("active-choice", c.dataset.car === carKey);
    });
    if (carSelectDropdown) {
      carSelectDropdown.value = carKey;
    }

    const dateInput = document.getElementById("wpp-date");
    if (dateInput) renderTimeSlots(dateInput.value);
    calculateWppFare();
  };

  const supportsHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (supportsHover) {
    sideCity.addEventListener("mouseenter", () => {
      if (selectedCar !== "any" || isCollapsing) return;
      sideCivic.classList.add("dimmed");
      showModelCallout(WPP_DRIVERS.city.modelTitle);
    });

    sideCity.addEventListener("mouseleave", () => {
      if (selectedCar !== "any") return;
      sideCivic.classList.remove("dimmed");
      showDefaultBranding();
    });

    sideCivic.addEventListener("mouseenter", () => {
      if (selectedCar !== "any" || isCollapsing) return;
      sideCity.classList.add("dimmed");
      showModelCallout(WPP_DRIVERS.civic.modelTitle);
    });

    sideCivic.addEventListener("mouseleave", () => {
      if (selectedCar !== "any") return;
      sideCity.classList.remove("dimmed");
      showDefaultBranding();
    });
  }

  sideCity.addEventListener("click", (e) => {
    e.stopPropagation();
    if (selectedCar === "city") resetToDuoView();
    else window.applyCarChoice("city");
  });

  sideCivic.addEventListener("click", (e) => {
    e.stopPropagation();
    if (selectedCar === "civic") resetToDuoView();
    else window.applyCarChoice("civic");
  });

  if (arena) {
    arena.addEventListener("click", () => {
      if (selectedCar !== "any") resetToDuoView();
    });
  }

  btnReset.addEventListener("click", (e) => {
    e.stopPropagation();
    resetToDuoView();
  });

  const btnScrollBook = document.getElementById("btn-scroll-book");
  if (btnScrollBook) {
    btnScrollBook.addEventListener("click", (e) => {
      e.stopPropagation();
      const bookingSection = document.getElementById("booking-section");
      if (bookingSection) {
        bookingSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  fleetCards.forEach((card) => {
    card.addEventListener("click", () => {
      const carKey = card.dataset.car;
      if (selectedCar === carKey) resetToDuoView();
      else window.applyCarChoice(carKey);
      document.getElementById("booking-section").scrollIntoView({ behavior: "smooth" });
    });
  });

  if (carSelectDropdown) {
    carSelectDropdown.addEventListener("change", (e) => {
      window.applyCarChoice(e.target.value);
    });
  }
}

/* ---------------------------------------------------------
   5. SCHEDULE CHECKER & DIRECT CONTACT ACTIONS
   --------------------------------------------------------- */
function buildSummaryMessage(forceCarName = null) {
  const carSelect = document.getElementById("wpp-car-select");
  const carText = forceCarName || carSelect.selectedOptions[0].text;
  const dateVal = document.getElementById("wpp-date").value;
  const origin = document.getElementById("wpp-origin").value.trim() || "-";
  const dest = document.getElementById("wpp-dest").value.trim() || "-";
  const km = document.getElementById("wpp-km").value;
  const fareText = document.getElementById("wpp-fare-display").textContent;
  const timeStr = selectedTimeSlot ? `${selectedTimeSlot} น.` : "ยังไม่ระบุเวลา";

  return (
    `🚗 สอบถาม/จองรถรับ-ส่ง VIP เวียงป่าเป้า\n` +
    `• รถที่สนใจ: ${carText}\n` +
    `• วันที่/เวลา: ${dateVal} เวลา ${timeStr}\n` +
    `• จุดรับ: ${origin}\n` +
    `• จุดส่ง: ${dest} (~${km} กม.)\n` +
    `• ค่าโดยสารประมาณ: ${fareText}`
  );
}

function initBookingForm() {
  const dateInput = document.getElementById("wpp-date");
  const carSelect = document.getElementById("wpp-car-select");
  const kmInput = document.getElementById("wpp-km");

  const todayStr = new Date().toISOString().split("T")[0];
  dateInput.value = todayStr;
  dateInput.min = todayStr;

  renderTimeSlots(todayStr);

  dateInput.addEventListener("change", (e) => {
    selectedTimeSlot = "";
    renderTimeSlots(e.target.value);
  });

  carSelect.addEventListener("change", (e) => {
    window.applyCarChoice(e.target.value);
  });

  kmInput.addEventListener("input", calculateWppFare);
  calculateWppFare();

  // ปุ่มคัดลอกรายละเอียด
  const copyBtn = document.getElementById("btn-wpp-copy-summary");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const msg = buildSummaryMessage();
      try {
        await navigator.clipboard.writeText(msg);
        alert("คัดลอกรายละเอียดเรียบร้อยแล้ว สามารถนำไปวางในแชท LINE ได้เลยครับ");
      } catch (err) {
        alert(msg);
      }
    });
  }

  // กดปุ่ม "ทักแชท LINE" ของแต่ละคัน -> คัดลอกสรุปรายละเอียดให้อัตโนมัติแล้วเปิด LINE ทันที
  document.querySelectorAll(".btn-direct-line").forEach((link) => {
    link.addEventListener("click", async () => {
      const carKey = link.dataset.car;
      const carName = WPP_DRIVERS[carKey] ? WPP_DRIVERS[carKey].fullTitle : null;
      const msg = buildSummaryMessage(carName);
      try {
        await navigator.clipboard.writeText(msg);
      } catch (err) {}
    });
  });
}

// เช็กว่าในวันที่ dateStr และเวลา time คนขับ carKey เปิดว่างไว้หรือไม่
function isDriverFreeAt(carKey, dateStr, time) {
  const sched = WPP_DRIVERS[carKey].schedule;

  // กรณีคนขับตั้งค่าตารางเวลาไว้ใน Driver Portal
  if (sched && sched.startDate && sched.endDate) {
    const inDateRange = dateStr >= sched.startDate && dateStr <= sched.endDate;
    if (!inDateRange) return false; // อยู่นอกช่วงวันที่คนขับเปิดรับงาน
    const allowedHours = Array.isArray(sched.hours) ? sched.hours : [];
    return allowedHours.includes(time);
  }

  // ค่าเริ่มต้น (หากคนขับยังไม่เคยกดตั้งค่าช่วงวันที่): วันหยุดว่างทั้งวัน, จันทร์-ศุกร์ว่างนอกเวลาราชการ
  const dateObj = new Date(dateStr + "T00:00:00");
  const dayOfWeek = dateObj.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  if (isWeekend) return true;
  return DEFAULT_FREE_HOURS.includes(time);
}

function renderTimeSlots(dateStr) {
  const container = document.getElementById("timeslot-grid");
  const noteEl = document.getElementById("slot-availability-note");
  if (!container) return;

  container.innerHTML = "";
  let freeCount = 0;

  ALL_HOURS.forEach((time) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot-btn";
    btn.textContent = time;

    let isFree = false;
    if (selectedCar === "city") {
      isFree = isDriverFreeAt("city", dateStr, time);
    } else if (selectedCar === "civic") {
      isFree = isDriverFreeAt("civic", dateStr, time);
    } else {
      // โหมด "ดูคิวว่างทั้ง 2 คัน": ถ้ามีคันใดคันหนึ่งว่างในเวลานั้น ให้กดเลือกได้
      isFree = isDriverFreeAt("city", dateStr, time) || isDriverFreeAt("civic", dateStr, time);
    }

    if (!isFree) {
      btn.disabled = true;
      btn.title = "ช่วงเวลานี้คนขับไม่ว่าง";
      if (selectedTimeSlot === time) selectedTimeSlot = "";
    } else {
      freeCount++;
      if (selectedTimeSlot === time) btn.classList.add("selected");
      btn.addEventListener("click", () => {
        document.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedTimeSlot = time;
      });
    }

    container.appendChild(btn);
  });

  if (noteEl) {
    if (freeCount === 0) {
      noteEl.style.color = "#f87171";
      noteEl.textContent = "⚠️ วันที่เลือกไม่มีช่วงเวลาว่าง (ลองเปลี่ยนวันที่หรือทักสอบถามคนขับโดยตรง)";
    } else {
      noteEl.style.color = "#34d399";
      noteEl.textContent = `✓ พบช่วงเวลาว่าง ${freeCount} ช่วงเวลาในวันที่เลือก (แตะเลือกเวลาเพื่อใส่ในข้อความติดต่อ)`;
    }
  }
}

function calculateWppFare() {
  const km = Math.max(0, parseFloat(document.getElementById("wpp-km").value) || 0);
  const display = document.getElementById("wpp-fare-display");

  if (selectedCar === "city") {
    const fare = Math.round(WPP_DRIVERS.city.baseFare + km * WPP_DRIVERS.city.perKm);
    display.textContent = `฿${fare.toLocaleString()}`;
  } else if (selectedCar === "civic") {
    const fare = Math.round(WPP_DRIVERS.civic.baseFare + km * WPP_DRIVERS.civic.perKm);
    display.textContent = `฿${fare.toLocaleString()}`;
  } else {
    const fareCity = Math.round(WPP_DRIVERS.city.baseFare + km * WPP_DRIVERS.city.perKm);
    const fareCivic = Math.round(WPP_DRIVERS.civic.baseFare + km * WPP_DRIVERS.civic.perKm);
    display.textContent = `฿${fareCity.toLocaleString()} – ฿${fareCivic.toLocaleString()}`;
  }
}