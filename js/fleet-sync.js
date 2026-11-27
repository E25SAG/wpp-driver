import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

const fleetState = {
  city: { zone: "wiangpapao", available: true },
  civic: { zone: "wiangpapao", available: true }
};

function updateCnxStageUI() {
  const cityReady = fleetState.city.zone === "chiangmai" && fleetState.city.available !== false;
  const civicReady = fleetState.civic.zone === "chiangmai" && fleetState.civic.available !== false;

  const stage = document.getElementById("cnx-dynamic-stage");
  const cityUnit = document.getElementById("cnx-unit-city");
  const civicUnit = document.getElementById("cnx-unit-civic");
  const offlineOverlay = document.getElementById("cnx-offline-overlay");

  if (!stage || !cityUnit || !civicUnit) return;

  stage.classList.remove("state-offline", "state-solo");
  cityUnit.style.display = "";
  civicUnit.style.display = "";
  cityUnit.style.removeProperty("opacity");
  civicUnit.style.removeProperty("opacity");
  cityUnit.style.removeProperty("filter");
  civicUnit.style.removeProperty("filter");

  if (!cityReady && !civicReady) {
    stage.classList.add("state-offline");
    if (offlineOverlay) offlineOverlay.style.display = "flex";
  } else if (cityReady && civicReady) {
    if (offlineOverlay) offlineOverlay.style.display = "none";
  } else {
    stage.classList.add("state-solo");
    if (offlineOverlay) offlineOverlay.style.display = "none";
    cityUnit.style.display = cityReady ? "block" : "none";
    civicUnit.style.display = civicReady ? "block" : "none";
  }
}

onSnapshot(doc(db, "fleet", "city"), (snap) => {
  if (snap.exists()) {
    fleetState.city = snap.data();
    updateCnxStageUI();
  }
});

onSnapshot(doc(db, "fleet", "civic"), (snap) => {
  if (snap.exists()) {
    fleetState.civic = snap.data();
    updateCnxStageUI();
  }
});