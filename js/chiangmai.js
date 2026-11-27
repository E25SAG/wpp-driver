/* =========================================================
   CHIANG MAI MAIN LOGIC (CIVIC RS, LEAFLET MAP PIN, SURCHARGE)
   ========================================================= */

const CNX_CONFIG = {
  vehicleName: "Honda Civic RS",
  phone: "+66952302308",
  lineUrl: "https://line.me/ti/p/c0t8rjZAVW",
  baseFare: 0,
  perKmRate: 15,
  defaultCenter: [18.7883, 98.9853]
};

// จุดพิกัดสำคัญโซนขึ้นดอย (ใช้ตรวจจับเมื่อปักหมุดบนแผนที่)
const MOUNTAIN_ZONES = [
  { name: "Doi Suthep / Doi Pui", lat: 18.8049, lng: 98.9216, radiusKm: 5.5, fee: 200 },
  { name: "Mon Jam / Mae Rim Hills", lat: 18.9358, lng: 98.8231, radiusKm: 7.0, fee: 250 },
  { name: "Doi Inthanon", lat: 18.5880, lng: 98.4871, radiusKm: 15.0, fee: 300 },
  { name: "Mae Kampong", lat: 18.8659, lng: 99.3514, radiusKm: 6.0, fee: 250 },
  { name: "Doi Ang Khang", lat: 19.9016, lng: 99.0402, radiusKm: 10.0, fee: 300 },
  { name: "Doi Kham", lat: 18.7595, lng: 98.9185, radiusKm: 2.5, fee: 100 }
];

// คำสำคัญสำหรับตรวจจับจุดหมายขึ้นดอยจากการพิมพ์ชื่อ
const MOUNTAIN_KEYWORDS = [
  "suthep", "สุเทพ", "ดอยปุย", "doi pui", "mon jam", "ม่อนแจ่ม",
  "inthanon", "อินทนนท์", "kampong", "แม่กำปอง", "ang khang", "อ่างขาง",
  "doi kham", "ดอยคำ", "ดอย", "mountain", "hill", "สะเมิง", "samoeng"
];

let currentLang = "en";
let originCoords = { lat: 18.7677, lng: 98.9640 }; // Default: CNX Airport
let destCoords = { lat: 18.8005, lng: 98.9675 };   // Default: Nimman
let mapInstance = null;
let activeMarker = null;
let pickingTarget = "origin"; // "origin" หรือ "dest"
let tempPinCoords = null;

document.addEventListener("DOMContentLoaded", () => {
  initSplashAnimation();
  initTheme();
  initLanguage();
  initCalculator();
  initMapModal();
  initContactLinks();
});

/* ---------------------------------------------------------
   1. MEN IN BLACK SPLASH LOGO + LENS FLARE ANIMATION
   --------------------------------------------------------- */
function initSplashAnimation() {
  const logo = document.getElementById("hero-logo");
  const flare = document.getElementById("logo-flare");
  const backdrop = document.getElementById("splash-backdrop");
  const appShell = document.getElementById("app-shell");

  // Step 1: โลโก้ CNX ปรากฏขึ้นพร้อมแสง Lens Flare
  requestAnimationFrame(() => {
    setTimeout(() => {
      logo.classList.add("appear");
      if (flare) flare.classList.add("active");
    }, 120);
  });

  // Step 2: แสงแฟลร์ค่อยๆ จางลง โลโก้ลดขนาดเข้ามุมซ้ายบน และเผยหน้าเว็บ
  setTimeout(() => {
    if (flare) flare.classList.add("fade-out");
    logo.classList.add("docked");
    backdrop.classList.add("fade-out");
    appShell.classList.add("revealed");
  }, 1350);

  // ลบ Backdrop และ Flare ออกจาก DOM หลังจางหายสนิท
  setTimeout(() => {
    if (backdrop) backdrop.remove();
    if (flare) flare.remove();
  }, 2300);

  logo.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

/* ---------------------------------------------------------
   2. DARK / LIGHT THEME TOGGLE
   --------------------------------------------------------- */
function initTheme() {
  const savedTheme = localStorage.getItem("cnx_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);
  updateThemeIcon(savedTheme);

  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("cnx_theme", next);
    updateThemeIcon(next);
  });
}

function updateThemeIcon(theme) {
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
}

/* ---------------------------------------------------------
   3. 5-LANGUAGE SWITCHER
   --------------------------------------------------------- */
function initLanguage() {
  const langSelect = document.getElementById("lang-select");
  langSelect.value = currentLang;
  applyTranslations(currentLang);

  langSelect.addEventListener("change", (e) => {
    currentLang = e.target.value;
    applyTranslations(currentLang);
    calculateFare(); // อัปเดตข้อความป้ายบวกเพิ่มตามภาษา
  });
}

function applyTranslations(lang) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (dict[key]) el.setAttribute("placeholder", dict[key]);
  });
}

/* ---------------------------------------------------------
   4. FARE CALCULATOR + MOUNTAIN / LONG-DISTANCE SURCHARGE (+100..300)
   --------------------------------------------------------- */
function initCalculator() {
  const distanceInput = document.getElementById("distance-km");
  const originInput = document.getElementById("origin-input");
  const destInput = document.getElementById("dest-input");
  const presetBtns = document.querySelectorAll(".chip-btn");
  const gpsBtn = document.getElementById("btn-gps");

  distanceInput.addEventListener("input", calculateFare);
  originInput.addEventListener("input", calculateFare);
  destInput.addEventListener("input", calculateFare);

  // ปุ่มเลือกเส้นทางด่วน
  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      originInput.value = btn.getAttribute("data-origin");
      destInput.value = btn.getAttribute("data-dest");
      distanceInput.value = btn.getAttribute("data-km");
      // ล้างพิกัดปักหมุดเก่าเพื่อให้เช็กจากชื่อสถานที่แทน
      originCoords = null;
      destCoords = null;
      calculateFare();
    });
  });

  // ปุ่ม GPS ตำแหน่งปัจจุบัน
  gpsBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      originInput.value = "Chiang Mai City";
      return;
    }
    originInput.value = "Locating GPS...";
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        originCoords = { lat, lng };
        originInput.value = `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        if (destCoords) await computeRoadDistance();
        calculateFare();
      },
      () => {
        originInput.value = "Chiang Mai City Center";
      }
    );
  });

  calculateFare();
}

function evaluateSurcharge(km, originText, destText) {
  const combinedText = `${originText} ${destText}`.toLowerCase();
  let surcharge = 0;
  let reason = "";

  // 1. ตรวจจับจากพิกัดหมุดบนแผนที่ว่าอยู่ในโซนดอยหรือไม่
  const checkCoordMountain = (coord) => {
    if (!coord) return 0;
    for (const z of MOUNTAIN_ZONES) {
      const d = haversineKm(coord.lat, coord.lng, z.lat, z.lng);
      if (d <= z.radiusKm) return z.fee;
    }
    return 0;
  };

  const pinFee = Math.max(checkCoordMountain(originCoords), checkCoordMountain(destCoords));
  if (pinFee > 0) {
    surcharge = pinFee;
    reason = "mountain";
  }

  // 2. ตรวจจับจากชื่อสถานที่ขึ้นดอย (กรณีพิมพ์เองหรือกดปุ่มลัด)
  if (surcharge === 0) {
    const isMountainText = MOUNTAIN_KEYWORDS.some((kw) => combinedText.includes(kw));
    if (isMountainText) {
      surcharge = km >= 35 ? 250 : 200;
      reason = "mountain";
    }
  }

  // 3. ตรวจจับเส้นทางไกลมาก (เช่น ออกนอกเมืองไกลๆ 40 - 100+ กม.)
  if (km >= 80 && surcharge < 300) {
    surcharge = 300;
    if (!reason) reason = "long";
  } else if (km >= 55 && surcharge < 200) {
    surcharge = 200;
    if (!reason) reason = "long";
  } else if (km >= 35 && surcharge < 100) {
    surcharge = 100;
    if (!reason) reason = "long";
  }

  return { surcharge, reason };
}

function calculateFare() {
  const km = Math.max(0, parseFloat(document.getElementById("distance-km").value) || 0);
  const originText = document.getElementById("origin-input").value;
  const destText = document.getElementById("dest-input").value;
  const surchargeBadge = document.getElementById("surcharge-badge");

  const { surcharge, reason } = evaluateSurcharge(km, originText, destText);

  const baseTotal = km === 0 ? 0 : Math.round(CNX_CONFIG.baseFare + (km * CNX_CONFIG.perKmRate));
  const finalTotal = km === 0 ? 0 : baseTotal + surcharge;

  document.getElementById("display-km").textContent = `${km.toFixed(1)} km`;
  document.getElementById("display-fare").textContent = `฿${finalTotal.toLocaleString()}`;

  // แสดง/ซ่อนป้ายแจ้งเตือนค่าบริการพิเศษ (+100 ถึง +300 บาท)
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  if (km > 0 && surcharge > 0) {
    const template = reason === "mountain" ? dict.surchargeMountain : dict.surchargeLong;
    surchargeBadge.textContent = template.replace("{fee}", surcharge);
    surchargeBadge.style.display = "inline-block";
  } else {
    surchargeBadge.style.display = "none";
  }
}

/* ---------------------------------------------------------
   5. INTERACTIVE LEAFLET MAP PIN PICKER & AUTO DISTANCE
   --------------------------------------------------------- */
function initMapModal() {
  const modal = document.getElementById("map-modal");
  const closeBtn = document.getElementById("map-close-btn");
  const confirmBtn = document.getElementById("btn-confirm-pin");

  document.getElementById("btn-pin-origin").addEventListener("click", () => openMapPicker("origin"));
  document.getElementById("btn-pin-dest").addEventListener("click", () => openMapPicker("dest"));

  closeBtn.addEventListener("click", () => modal.classList.remove("open"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  confirmBtn.addEventListener("click", async () => {
    if (!tempPinCoords) {
      modal.classList.remove("open");
      return;
    }

    const labelStr = `Pinned (${tempPinCoords.lat.toFixed(4)}, ${tempPinCoords.lng.toFixed(4)})`;
    if (pickingTarget === "origin") {
      originCoords = { ...tempPinCoords };
      document.getElementById("origin-input").value = labelStr;
    } else {
      destCoords = { ...tempPinCoords };
      document.getElementById("dest-input").value = labelStr;
    }

    modal.classList.remove("open");

    // ถ้ามีพิกัดทั้งต้นทางและปลายทาง ให้คำนวณระยะทางตามถนนจริงทันที
    if (originCoords && destCoords) {
      await computeRoadDistance();
    }
    calculateFare();
  });
}

function openMapPicker(target) {
  pickingTarget = target;
  const modal = document.getElementById("map-modal");
  modal.classList.add("open");

  const startCoord = (target === "origin" ? originCoords : destCoords) || {
    lat: CNX_CONFIG.defaultCenter[0],
    lng: CNX_CONFIG.defaultCenter[1]
  };
  tempPinCoords = { ...startCoord };

  setTimeout(() => {
    if (!mapInstance) {
      mapInstance = L.map("leaflet-map").setView([startCoord.lat, startCoord.lng], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap"
      }).addTo(mapInstance);

      mapInstance.on("click", (e) => {
        tempPinCoords = { lat: e.latlng.lat, lng: e.latlng.lng };
        placeOrMoveMarker(tempPinCoords.lat, tempPinCoords.lng);
      });
    } else {
      mapInstance.invalidateSize();
      mapInstance.setView([startCoord.lat, startCoord.lng], 13);
    }

    placeOrMoveMarker(startCoord.lat, startCoord.lng);
  }, 120);
}

function placeOrMoveMarker(lat, lng) {
  if (activeMarker) {
    activeMarker.setLatLng([lat, lng]);
  } else {
    activeMarker = L.marker([lat, lng]).addTo(mapInstance);
  }
  document.getElementById("map-coords-text").textContent = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;
}

// ดึงระยะทางขับรถจริงจาก OSRM API (ฟรี ไม่ต้องใช้ Key)
async function computeRoadDistance() {
  const distInput = document.getElementById("distance-km");
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originCoords.lng},${originCoords.lat};${destCoords.lng},${destCoords.lat}?overview=false`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const roadKm = (data.routes[0].distance / 1000).toFixed(1);
      distInput.value = roadKm;
      return;
    }
  } catch (err) {
    // Fallback กรณีออฟไลน์ ใช้สูตรคำนวณระยะทางตรงคูณ 1.35
  }
  const approxKm = (haversineKm(originCoords.lat, originCoords.lng, destCoords.lat, destCoords.lng) * 1.35).toFixed(1);
  distInput.value = approxKm;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ---------------------------------------------------------
   6. DIRECT CONTACT & COPY SUMMARY
   --------------------------------------------------------- */
function initContactLinks() {
  document.getElementById("link-call").href = `tel:${CNX_CONFIG.phone}`;
  document.getElementById("link-line").href = CNX_CONFIG.lineUrl;

  const copyBtn = document.getElementById("btn-copy-summary");
  copyBtn.addEventListener("click", () => {
    const origin = document.getElementById("origin-input").value || "-";
    const dest = document.getElementById("dest-input").value || "-";
    const km = document.getElementById("display-km").textContent;
    const fare = document.getElementById("display-fare").textContent;

    const summary = `CNX Ride Inquiry (${CNX_CONFIG.vehicleName})\n• From: ${origin}\n• To: ${dest}\n• Distance: ${km}\n• Est. Fare: ${fare}`;

    navigator.clipboard.writeText(summary).then(() => {
      const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
      copyBtn.textContent = dict.copiedMsg;
      setTimeout(() => {
        copyBtn.textContent = dict.copyBtn;
      }, 2800);
    });
  });
}