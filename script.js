const SUPABASE_URL = "https://khdyhvawwfujuvvhnthw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_lDj_7QJkvpEdH_8orM_D5Q_RNe1Levs";
const ADMIN_EMAIL = "vgmsparrow@gmail.com";
const LIVE_SITE_URL = "https://daifuku-f51c1b.netlify.app";

const CALLACREW_DESK_PHONE = "+91 78670 65129";
const CALLACREW_DESK_EMAIL = "vgmsparrow@gmail.com";
const CALLACREW_WHATSAPP_NUMBER = "917867065129";

const DEFAULT_THEME = "obsidian";
const THEME_STORAGE_KEY = "callacrew_theme";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let authMode = "login";
let allContractors = [];
let lightboxState = { images: [], index: 0, title: "" };
let lastScrollY = 0;

document.addEventListener("DOMContentLoaded", async () => {
  initTheme();
  checkEmailConfirmationRedirect();
  initTopbarScrollBehavior();

  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    updateAuthUI(session?.user || null);
    if (session?.user?.email_confirmed_at && wasConfirmationRedirect()) {
      showConfirmBanner();
    }

    supabaseClient.auth.onAuthStateChange((event, session) => {
      updateAuthUI(session?.user || null);
      if (event === "SIGNED_IN" && session?.user?.email_confirmed_at && wasConfirmationRedirect()) {
        showConfirmBanner();
      }
    });
  } catch (err) {
    console.error("Auth initialization error:", err);
    updateAuthUI(null);
  }

  document.addEventListener("keydown", handleGlobalKeydown);

  await loadContractors();
});

function wasConfirmationRedirect() {
  const hash = window.location.hash || "";
  const search = window.location.search || "";
  return (
    hash.includes("type=signup") ||
    hash.includes("type=email") ||
    search.includes("type=signup") ||
    search.includes("type=email") ||
    search.includes("code=")
  );
}

function showConfirmBanner() {
  const banner = document.getElementById("confirmBanner");
  if (banner) banner.classList.remove("hidden");
}

function hideConfirmBanner() {
  const banner = document.getElementById("confirmBanner");
  if (banner) banner.classList.add("hidden");
}

function checkEmailConfirmationRedirect() {
  if (!wasConfirmationRedirect()) return;
  showConfirmBanner();
  const authMsg = document.getElementById("authMessage");
  if (authMsg) {
    authMsg.textContent = "Successfully confirmed! Your email is verified.";
  }
  if (window.history && window.history.replaceState) {
    window.history.replaceState({}, document.title, LIVE_SITE_URL + "/");
  }
}

function initTopbarScrollBehavior() {
  const topbar = document.getElementById("siteTopbar");
  if (!topbar) return;

  lastScrollY = window.scrollY || 0;

  window.addEventListener(
    "scroll",
    () => {
      const currentY = window.scrollY || 0;
      const topbarHeight = topbar.offsetHeight || 76;

      if (currentY <= 12) {
        topbar.classList.remove("topbar-hidden");
      } else if (currentY > lastScrollY && currentY > topbarHeight) {
        topbar.classList.add("topbar-hidden");
      } else if (currentY < lastScrollY) {
        topbar.classList.remove("topbar-hidden");
      }

      lastScrollY = currentY;
    },
    { passive: true }
  );
}

function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_THEME;
  applyTheme(saved);
}

function applyTheme(themeName) {
  const valid = ["obsidian", "navy", "emerald"].includes(themeName) ? themeName : DEFAULT_THEME;
  document.documentElement.setAttribute("data-theme", valid);
  localStorage.setItem(THEME_STORAGE_KEY, valid);
  const picker = document.getElementById("themeSelect");
  if (picker && picker.value !== valid) {
    picker.value = valid;
  }
}

function isAdminUser() {
  return (
    currentUser?.email?.trim().toLowerCase() === ADMIN_EMAIL.trim().toLowerCase()
  );
}

function handleGlobalKeydown(event) {
  const lightbox = document.getElementById("lightboxModal");
  if (!lightbox.classList.contains("hidden")) {
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") stepLightbox(-1);
    if (event.key === "ArrowRight") stepLightbox(1);
    return;
  }

  if (event.key === "Escape") {
    closeAuthModal();
    closeContactModal();
    closeHelpModal();
  }
}

function handleBackdropClose(event, closeFn) {
  if (event.target === event.currentTarget) {
    closeFn();
  }
}

function updateAuthUI(user) {
  currentUser = user;
  const userStatus = document.getElementById("userStatus");
  const memberRoleBadge = document.getElementById("memberRoleBadge");
  const authActionBtn = document.getElementById("authActionBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const publishBtn = document.getElementById("publishBtn");
  const publisherPanel = document.getElementById("publisherPanel");

  if (user) {
    const admin = isAdminUser();
    userStatus.textContent = user.email;
    authActionBtn.classList.add("hidden");
    logoutBtn.classList.remove("hidden");

    publishBtn.classList.toggle("hidden", !admin);
    memberRoleBadge.classList.toggle("hidden", admin);
    if (!admin) {
      publisherPanel.classList.add("hidden");
    }
  } else {
    userStatus.textContent = "Guest";
    memberRoleBadge.classList.add("hidden");
    authActionBtn.classList.remove("hidden");
    logoutBtn.classList.add("hidden");
    publishBtn.classList.add("hidden");
    publisherPanel.classList.add("hidden");
  }

  handleSearch();
}

function openAuthModal() {
  document.getElementById("authMessage").textContent = "";
  document.getElementById("authModal").classList.remove("hidden");
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
}

function switchAuthMode(mode) {
  authMode = mode;
  document.getElementById("loginTab").classList.toggle("active", mode === "login");
  document.getElementById("signupTab").classList.toggle("active", mode === "signup");
  document.getElementById("authTitle").textContent =
    mode === "login" ? "Log In to CallACrew" : "Create Your CallACrew Account";
  document.getElementById("authSubmitBtn").textContent =
    mode === "login" ? "Log In" : "Create Account";
  document.getElementById("authMessage").textContent = "";
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  const msg = document.getElementById("authMessage");
  msg.textContent = "Please wait...";

  if (authMode === "login") {
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      msg.textContent = error.message;
      return;
    }
    closeAuthModal();
  } else {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: LIVE_SITE_URL
      }
    });
    if (error) {
      msg.textContent = error.message;
      return;
    }
    if (data.session) {
      showConfirmBanner();
      closeAuthModal();
    } else {
      msg.textContent = "Account created! Check your email to confirm, then log in.";
    }
  }
}

async function logoutUser() {
  await supabaseClient.auth.signOut();
}

function togglePublishPanel() {
  if (!isAdminUser()) return;
  document.getElementById("publisherPanel").classList.toggle("hidden");
}

async function uploadProjectImages(files) {
  if (!files || !files.length) return [];

  const uploadedUrls = [];
  for (const file of Array.from(files)) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("contractor-projects")
      .upload(filePath, file, { cacheControl: "3600", upsert: false });

    if (uploadError) {
      throw new Error(`Image upload failed (${file.name}): ${uploadError.message}`);
    }

    const { data } = supabaseClient.storage
      .from("contractor-projects")
      .getPublicUrl(filePath);

    if (data?.publicUrl) {
      uploadedUrls.push(data.publicUrl);
    }
  }

  return uploadedUrls;
}

async function publishContractor(event) {
  event.preventDefault();
  if (!isAdminUser()) {
    alert("Only the admin can publish contractors.");
    return;
  }

  const submitBtn = document.getElementById("publishSubmitBtn");
  const name = document.getElementById("pubName").value.trim();
  const trade = document.getElementById("pubTrade").value;
  const city = document.getElementById("pubCity").value.trim();
  const rate = document.getElementById("pubRate").value.trim();
  const experience = document.getElementById("pubExp").value.trim();
  const projects = document.getElementById("pubProjects").value.trim();
  const imageFiles = document.getElementById("pubImages").files;

  submitBtn.disabled = true;
  submitBtn.textContent = "Publishing...";

  try {
    const projectImages = await uploadProjectImages(imageFiles);

    const { error } = await supabaseClient.from("contractors").insert([
      {
        name,
        trade,
        city,
        rate,
        experience,
        projects: projects || null,
        project_images: projectImages
      }
    ]);

    if (error) {
      alert("Could not publish contractor: " + error.message);
      return;
    }

    document.getElementById("publishForm").reset();
    await loadContractors();
  } catch (err) {
    alert(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Add to Directory";
  }
}

async function deleteContractor(id, name) {
  if (!isAdminUser()) {
    alert("Only the admin can delete contractors.");
    return;
  }

  if (!confirm(`Delete "${name}" from the directory? This cannot be undone.`)) {
    return;
  }

  const { error } = await supabaseClient
    .from("contractors")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Could not delete contractor: " + error.message);
    return;
  }

  await loadContractors();
}

async function loadContractors() {
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "Loading...";

  const { data, error } = await supabaseClient
    .from("contractors")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    countEl.textContent = "Error loading";
    document.getElementById("resultsList").innerHTML =
      `<p class="muted">Failed to load contractors: ${escapeHtml(error.message)}</p>`;
    return;
  }

  allContractors = data || [];
  handleSearch();
}

function selectQuickTrade(trade) {
  document.getElementById("tradeSelect").value = trade;
  syncChipState(trade);
  handleSearch();
}

function syncChipState(activeTrade) {
  document.querySelectorAll(".chip-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.trade === activeTrade);
  });
}

function handleSearch(event) {
  if (event) event.preventDefault();
  const selectedTrade = document.getElementById("tradeSelect").value;
  const cityQuery = document.getElementById("cityInput").value.trim().toLowerCase();
  syncChipState(selectedTrade);

  const filtered = allContractors.filter((item) => {
    const matchesTrade = selectedTrade === "all" || item.trade === selectedTrade;
    const matchesCity =
      !cityQuery ||
      (item.city && item.city.toLowerCase().includes(cityQuery)) ||
      (item.name && item.name.toLowerCase().includes(cityQuery));
    return matchesTrade && matchesCity;
  });

  renderContractors(filtered);
}

function renderContractors(list) {
  const container = document.getElementById("resultsList");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = `${list.length} ${list.length === 1 ? "Crew" : "Crews"} Available`;

  if (!list.length) {
    container.innerHTML = `<p class="muted">No contractors matched your filter yet. Try another trade or town.</p>`;
    return;
  }

  const admin = isAdminUser();

  container.innerHTML = list
    .map((c) => {
      const projectItems = (c.projects || "")
        .split(/[\n;]+/)
        .map((p) => p.trim())
        .filter(Boolean);

      const images = Array.isArray(c.project_images) ? c.project_images.filter(Boolean) : [];
      const encodedImages = encodeURIComponent(JSON.stringify(images));

      const galleryHtml = images.length
        ? `<div class="project-gallery">
             ${images
               .map(
                 (url, idx) =>
                   `<img src="${escapeAttr(url)}" alt="${escapeAttr(c.name)} project work ${idx + 1}" class="project-thumb" onclick="openLightbox('${encodedImages}', ${idx}, '${escapeAttr(c.name)}')" />`
               )
               .join("")}
           </div>`
        : "";

      const projectsHtml = projectItems.length || images.length
        ? `<div class="projects-box">
             <span class="projects-label">Completed Works &amp; Projects</span>
             ${
               projectItems.length
                 ? `<ul class="projects-list">${projectItems.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>`
                 : ""
             }
             ${galleryHtml}
           </div>`
        : `<p class="no-projects">Verified CallACrew specialist &bull; Portfolio coming soon</p>`;

      return `
        <article class="contractor-card">
          <div>
            <div class="card-top">
              <span class="trade-chip">${escapeHtml(c.trade || "Trade")}</span>
              <span class="muted small">${escapeHtml(c.city || "")}</span>
            </div>
            <h3 class="contractor-name">${escapeHtml(c.name || "Unnamed Crew")}</h3>
            <div class="meta-row">
              <span><strong>Visit:</strong> ${escapeHtml(c.rate || "On request")}</span>
              <span><strong>Exp:</strong> ${escapeHtml(c.experience || "Verified")}</span>
            </div>
            <div style="margin-top: 0.9rem;">
              ${projectsHtml}
            </div>
          </div>

          <div class="card-actions">
            <button
              type="button"
              class="btn-secondary full"
              onclick="openContactModal('${escapeAttr(c.name)}', '${escapeAttr(c.trade)}', '${escapeAttr(c.city)}')"
            >
              Request Number from CallACrew
            </button>
            ${
              admin
                ? `<button
                     type="button"
                     class="btn-danger full"
                     onclick="deleteContractor('${escapeAttr(c.id)}', '${escapeAttr(c.name)}')"
                   >
                     Delete Contractor
                   </button>`
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");
}

function openLightbox(encodedImages, index, contractorName) {
  try {
    const images = JSON.parse(decodeURIComponent(encodedImages));
    if (!images.length) return;
    lightboxState = {
      images,
      index: Math.max(0, Math.min(index, images.length - 1)),
      title: `${contractorName} — Completed Work`
    };
    updateLightboxView();
    document.getElementById("lightboxModal").classList.remove("hidden");
  } catch (err) {
    console.error("Failed to open image preview:", err);
  }
}

function stepLightbox(delta) {
  const total = lightboxState.images.length;
  if (total <= 1) return;
  lightboxState.index = (lightboxState.index + delta + total) % total;
  updateLightboxView();
}

function updateLightboxView() {
  const { images, index, title } = lightboxState;
  const total = images.length;
  document.getElementById("lightboxTitle").textContent = title;
  document.getElementById("lightboxCounter").textContent = `${index + 1} / ${total}`;
  document.getElementById("lightboxImg").src = images[index];

  const showArrows = total > 1;
  document.getElementById("lightboxPrevBtn").classList.toggle("hidden", !showArrows);
  document.getElementById("lightboxNextBtn").classList.toggle("hidden", !showArrows);
}

function closeLightbox() {
  document.getElementById("lightboxModal").classList.add("hidden");
  document.getElementById("lightboxImg").src = "";
}

function openContactModal(name, trade, city) {
  document.getElementById("contactContractorTitle").textContent = `Connect with ${name}`;
  document.getElementById("deskPhoneDisplay").textContent = CALLACREW_DESK_PHONE;
  document.getElementById("deskEmailDisplay").textContent = CALLACREW_DESK_EMAIL;
  document.getElementById("deskRefDisplay").textContent = `${name} (${trade} — ${city})`;

  const message = encodeURIComponent(
    `Hi CallACrew, I'd like the contact number for ${name} (${trade} in ${city}).`
  );
  document.getElementById("whatsappLink").href =
    `https://wa.me/${CALLACREW_WHATSAPP_NUMBER}?text=${message}`;

  document.getElementById("contactModal").classList.remove("hidden");
}

function closeContactModal() {
  document.getElementById("contactModal").classList.add("hidden");
}

function openHelpModal() {
  document.getElementById("helpModal").classList.remove("hidden");
}

function closeHelpModal() {
  document.getElementById("helpModal").classList.add("hidden");
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return String(str ?? "").replace(/'/g, "\\'").replace(/"/g, "&quot;");
}