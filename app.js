let currentUser = null;
let allProperties = [];
let floorplanEditor = null;
let authMode = "login";

const DEFAULT_IMAGE = "https://unsplash.com";

// Formatera svenska kronor snyggt
function formatSEK(amount) {
  return new Intl.NumberFormat("sv-SE").format(amount) + " kr";
}

// Initiera appen
document.addEventListener("DOMContentLoaded", async () => {
  floorplanEditor = new FloorplanEditor("floorplan-canvas");
  setupNavigation();
  setupAuthModal();
  setupFilters();
  setupCreatePropertyForm();

  // Lyssna på inloggningsstatus i Supabase
  const { data: { session } } = await sb.auth.getSession();
  updateUserState(session?.user || null);

  sb.auth.onAuthStateChange((_event, session) => {
    updateUserState(session?.user || null);
  });

  await loadProperties();
});

// Uppdatera UI beroende på om användaren är inloggad
function updateUserState(user) {
  currentUser = user;
  const authNav = document.getElementById("auth-nav");
  const portalTabs = document.getElementById("portal-tabs");

  if (user) {
    const displayName = user.user_metadata?.full_name || user.email;
    authNav.innerHTML = `
      <span class="badge-test">Inloggad: ${displayName}</span>
      <button class="btn btn-outline btn-sm" id="btn-logout">Logga ut</button>
    `;
    document.getElementById("btn-logout").addEventListener("click", async () => {
      await sb.auth.signOut();
      switchTab("listings");
    });
    portalTabs.classList.remove("hidden");
  } else {
    authNav.innerHTML = `
      <span class="badge-test">TESTSYSTEM · FIKTIVA BOSTÄDER</span>
      <button class="btn btn-outline" id="btn-open-auth">Logga in / Skapa konto</button>
    `;
    document.getElementById("btn-open-auth").addEventListener("click", () => {
      document.getElementById("auth-modal").classList.remove("hidden");
    });
    portalTabs.classList.add("hidden");
  }
}

// Fliknavigering
function setupNavigation() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.dataset.tab);
    });
  });
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  document.querySelectorAll(".view-section").forEach((sec) => sec.classList.add("hidden"));
  document.getElementById(`view-${tabName}`).classList.remove("hidden");

  if (tabName === "my-portal" && currentUser) {
    loadMyPortal();
  }
}

// Autentisering (Logga in / Skapa konto)
function setupAuthModal() {
  const modal = document.getElementById("auth-modal");
  document.getElementById("close-auth-modal").addEventListener("click", () => modal.classList.add("hidden"));

  document.querySelectorAll(".auth-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".auth-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      authMode = tab.dataset.authMode;
      document.getElementById("auth-name-group").classList.toggle("hidden", authMode === "login");
      document.getElementById("auth-submit-btn").textContent = authMode === "login" ? "Logga in" : "Skapa konto";
      document.getElementById("auth-feedback").textContent = "";
    });
  });

  document.getElementById("auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    const fullName = document.getElementById("auth-name").value.trim();
    const feedback = document.getElementById("auth-feedback");

    feedback.textContent = "Bearbetar...";

    if (authMode === "signup") {
      const { error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName || email.split("@")[0] } }
      });
      if (error) {
        feedback.textContent = "Fel: " + error.message;
      } else {
        feedback.textContent = "Konto skapat! Du är nu inloggad (eller kontrollera din e-post om bekräftelse krävs).";
        setTimeout(() => modal.classList.add("hidden"), 1000);
      }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        feedback.textContent = "Inloggningen misslyckades: " + error.message;
      } else {
        modal.classList.add("hidden");
      }
    }
  });
}

// Hämta och rendera bostäder
async function loadProperties() {
  const { data, error } = await sb
    .from("properties")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    document.getElementById("properties-grid").innerHTML = `<p>Kunde inte hämta bostäder: ${error.message}</p>`;
    return;
  }

  allProperties = data || [];
  renderProperties();
}

function setupFilters() {
  ["filter-search", "filter-max-price", "filter-min-rooms", "filter-hide-sold"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderProperties);
  });
}

function renderProperties() {
  const query = document.getElementById("filter-search").value.toLowerCase().trim();
  const maxPrice = Number(document.getElementById("filter-max-price").value) || Infinity;
  const minRooms = Number(document.getElementById("filter-min-rooms").value) || 0;
  const hideSold = document.getElementById("filter-hide-sold").checked;

  const filtered = allProperties.filter((p) => {
    if (hideSold && p.status === "sold") return false;
    if (query && !p.address.toLowerCase().includes(query)) return false;
    if (p.price > maxPrice) return false;
    if (Number(p.rooms) < minRooms) return false;
    return true;
  });

  const grid = document.getElementById("properties-grid");
  if (filtered.length === 0) {
    grid.innerHTML = `<p class="loading-text">Inga bostäder matchade din filtrering.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((prop) => {
      const coverImg = prop.image_urls?.length > 0 ? prop.image_urls[0] : DEFAULT_IMAGE;
      const isSold = prop.status === "sold";
      return `
        <article class="property-card" onclick="openPropertyDetail('${prop.id}')">
          <img src="${coverImg}" alt="${prop.address}" class="property-img" />
          <div class="property-body">
            <span class="status-pill ${isSold ? "status-sold" : "status-available"}">
              ${isSold ? "SÅLD" : "TILL SALU"}
            </span>
            <h3 class="property-address">${prop.address}</h3>
            <p class="property-meta">${prop.rooms} rum · ${prop.area} m²</p>
            <p class="property-price">
              ${isSold ? `Såld för ${formatSEK(prop.sold_price || prop.price)}` : `Baspris: ${formatSEK(prop.price)}`}
            </p>
          </div>
        </article>
      `;
    })
    .join("");
}

// Detaljvy för en bostad (Köp direkt, Lägg lägre bud, Se visningstider)
async function openPropertyDetail(propertyId) {
  const prop = allProperties.find((p) => p.id === propertyId);
  if (!prop) return;

  const modal = document.getElementById("property-modal");
  const body = document.getElementById("property-modal-body");
  document.getElementById("close-property-modal").onclick = () => modal.classList.add("hidden");

  const imagesHtml = (prop.image_urls?.length > 0 ? prop.image_urls : [DEFAULT_IMAGE])
    .map((url) => `<img src="${url}" alt="Bostadsbild" />`)
    .join("");

  const floorplanHtml = prop.floorplan_data
    ? `<div style="margin-top:16px;"><h4>Möbleringsförslag / Planritning</h4><img src="${prop.floorplan_data}" style="max-width:100%; border:1px solid var(--border); border-radius:8px; margin-top:8px;" /></div>`
    : "";

  let interactiveSection = "";

  if (!currentUser) {
    interactiveSection = `
      <div class="info-box">
        <strong>Logga in för att gå vidare</strong>
        <p>Du måste vara inloggad på Igelkotts Fastigheter för att se visningstider, lägga ett bud eller köpa bostaden.</p>
      </div>
    `;
  } else if (prop.status === "sold") {
    interactiveSection = `
      <div class="info-box">
        <strong>Bostaden är såld</strong>
        <p>Slutpris: ${formatSEK(prop.sold_price || prop.price)}</p>
      </div>
    `;
  } else if (prop.seller_id === currentUser.id) {
    interactiveSection = `
      <div class="info-box">
        <strong>Detta är din egen annons</strong>
        <p>Gå till <em>Min kundportal</em> för att hantera inkomna bud på bostaden.</p>
      </div>
    `;
  } else {
    // Inloggad spekulant ser visningstider + köp direkt + lägg lägre bud
    interactiveSection = `
      <div class="info-box">
        <strong>Visningstider för denna bostad</strong>
        <p>${prop.viewing_times ? prop.viewing_times : "Säljaren har inte angett några fasta visningstider ännu."}</p>
      </div>

      <div class="action-box">
        <h4>Köp direkt till baspris</h4>
        <p class="help-text">Säkra bostaden direkt utan budgivning för <strong>${formatSEK(prop.price)}</strong>.</p>
        <button class="btn btn-primary" onclick="buyDirect('${prop.id}', ${prop.price})">Köp nu för ${formatSEK(prop.price)}</button>
      </div>

      <div class="action-box">
        <h4>Lägg ett lägre bud</h4>
        <p class="help-text">Budet måste vara lägre än baspriset (${formatSEK(prop.price)}). Säljaren avgör om budet accepteras.</p>
        <div style="display:flex; gap:10px; margin-top:8px;">
          <input type="number" id="bid-amount-input" max="${prop.price - 1}" min="1" placeholder="Ange belopp i kr..." />
          <button class="btn btn-outline" onclick="placeLowerBid('${prop.id}', ${prop.price})">Lägg bud</button>
        </div>
        <p id="detail-feedback" class="feedback-msg"></p>
      </div>
    `;
  }

  body.innerHTML = `
    <span class="eyebrow">BOSTADSDETALJER · SÄLJARE: ${prop.seller_name}</span>
    <h2>${prop.address}</h2>
