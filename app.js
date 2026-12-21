const config = window.REZZX_CONFIG ?? {};
const root = document.querySelector("#app");
const toastNode = document.querySelector("#toast");
const modulePath = new URL(document.querySelector('script[type="module"]')?.src || location.href).pathname;
const basePath = modulePath.slice(0, modulePath.lastIndexOf("/"));
const portalSessionKey = "rezzx.portal.session.v1";
const adminSessionKey = "rezzx.admin.session.v1";
const locales = {
  en: { dashboard: "Dashboard", visual: "VISUAL", controls: "CONTROLS", utilities: "UTILITIES", appearance: "APPEARANCE", add: "ADD TO HAPP", copy: "COPY CONFIG", download: "DOWNLOAD CONFIG", noFiles: "No configurations are assigned for this category and server.", instructions: "Don't have HAPP?", vpn: "Import or paste the configuration URL into HAPP. Turn your VPN on inside HAPP after importing.", expires: "ACCESS EXPIRES", server: "SERVER", selectConfig: "Select an available configuration to continue.", logout: "LOG OUT", login: "UNLOCK ACCESS", language: "LANGUAGE" },
  hi: { dashboard: "डैशबोर्ड", visual: "विज़ुअल", controls: "कंट्रोल", utilities: "यूटिलिटी", appearance: "दिखावट", add: "HAPP में जोड़ें", copy: "कॉन्फ़िग कॉपी करें", download: "कॉन्फ़िग डाउनलोड करें", noFiles: "इस श्रेणी और सर्वर के लिए कोई कॉन्फ़िग उपलब्ध नहीं है।", instructions: "HAPP नहीं है?", vpn: "कॉन्फ़िग URL को HAPP में इम्पोर्ट या पेस्ट करें। इम्पोर्ट के बाद HAPP में VPN चालू करें।", expires: "एक्सेस समाप्ति", server: "सर्वर", selectConfig: "जारी रखने के लिए उपलब्ध कॉन्फ़िग चुनें।", logout: "लॉग आउट", login: "एक्सेस अनलॉक करें", language: "भाषा" },
  ar: { dashboard: "لوحة التحكم", visual: "مرئي", controls: "عناصر التحكم", utilities: "الأدوات", appearance: "المظهر", add: "إضافة إلى HAPP", copy: "نسخ الإعداد", download: "تنزيل الإعداد", noFiles: "لا توجد إعدادات لهذه الفئة والخادم.", instructions: "ليس لديك HAPP؟", vpn: "استورد رابط الإعداد أو الصقه في HAPP. شغّل VPN من داخل HAPP بعد الاستيراد.", expires: "انتهاء الوصول", server: "الخادم", selectConfig: "اختر إعدادًا متاحًا للمتابعة.", logout: "تسجيل الخروج", login: "فتح الوصول", language: "اللغة" },
  th: { dashboard: "แดชบอร์ด", visual: "ภาพ", controls: "การควบคุม", utilities: "ยูทิลิตี้", appearance: "รูปลักษณ์", add: "เพิ่มไปยัง HAPP", copy: "คัดลอกการตั้งค่า", download: "ดาวน์โหลดการตั้งค่า", noFiles: "ไม่มีการกำหนดค่าสำหรับหมวดหมู่และเซิร์ฟเวอร์นี้", instructions: "ไม่มี HAPP?", vpn: "นำเข้าหรือวาง URL การตั้งค่าใน HAPP แล้วเปิด VPN ภายใน HAPP หลังนำเข้า", expires: "สิทธิ์หมดอายุ", server: "เซิร์ฟเวอร์", selectConfig: "เลือกการกำหนดค่าที่พร้อมใช้งานเพื่อดำเนินการต่อ", logout: "ออกจากระบบ", login: "ปลดล็อกการเข้าถึง", language: "ภาษา" },
  pt: { dashboard: "Painel", visual: "VISUAL", controls: "CONTROLES", utilities: "UTILITÁRIOS", appearance: "APARÊNCIA", add: "ADICIONAR AO HAPP", copy: "COPIAR CONFIGURAÇÃO", download: "BAIXAR CONFIGURAÇÃO", noFiles: "Nenhuma configuração atribuída para esta categoria e servidor.", instructions: "Não tem o HAPP?", vpn: "Importe ou cole a URL da configuração no HAPP. Ative a VPN dentro do HAPP após importar.", expires: "ACESSO EXPIRA", server: "SERVIDOR", selectConfig: "Selecione uma configuração disponível para continuar.", logout: "SAIR", login: "DESBLOQUEAR ACESSO", language: "IDIOMA" },
  id: { dashboard: "Dasbor", visual: "VISUAL", controls: "KONTROL", utilities: "UTILITAS", appearance: "TAMPILAN", add: "TAMBAHKAN KE HAPP", copy: "SALIN KONFIGURASI", download: "UNDUH KONFIGURASI", noFiles: "Tidak ada konfigurasi untuk kategori dan server ini.", instructions: "Belum punya HAPP?", vpn: "Impor atau tempel URL konfigurasi ke HAPP. Nyalakan VPN di dalam HAPP setelah impor.", expires: "AKSES BERAKHIR", server: "SERVER", selectConfig: "Pilih konfigurasi yang tersedia untuk melanjutkan.", logout: "KELUAR", login: "BUKA AKSES", language: "BAHASA" },
  bn: { dashboard: "ড্যাশবোর্ড", visual: "ভিজ্যুয়াল", controls: "কন্ট্রোল", utilities: "ইউটিলিটি", appearance: "চেহারা", add: "HAPP-এ যোগ করুন", copy: "কনফিগ কপি করুন", download: "কনফিগ ডাউনলোড", noFiles: "এই বিভাগ ও সার্ভারের জন্য কোনো কনফিগ নেই।", instructions: "HAPP নেই?", vpn: "কনফিগ URL HAPP-এ ইম্পোর্ট বা পেস্ট করুন। ইম্পোর্টের পরে HAPP-এর ভিতরে VPN চালু করুন।", expires: "অ্যাক্সেসের মেয়াদ", server: "সার্ভার", selectConfig: "চালিয়ে যেতে একটি উপলভ্য কনফিগ বেছে নিন।", logout: "লগ আউট", login: "অ্যাক্সেস আনলক", language: "ভাষা" }
};
const languageNames = { en: "English", hi: "हिन्दी", ar: "العربية", th: "ไทย", pt: "Português", id: "Bahasa Indonesia", bn: "বাংলা" };
const categoryNames = { VISUAL: "visual", CONTROLS: "controls", UTILITIES: "utilities", APPEARANCE: "appearance" };
const regions = { india: "India", frankfurt: "Frankfurt", singapore: "Singapore" };
const adminNav = [
  ["overview", "Overview"], ["keys", "Keys & users"], ["files", "Files & configs"],
  ["analytics", "Analytics"], ["settings", "Settings"]
];
let portal = readSession(portalSessionKey);
let admin = readSession(adminSessionKey, sessionStorage);
let portalData = null;
let adminSection = "overview";
let selectedCategory = "VISUAL";
let selectedServer = "india";
let selectedFileId = null;
let currentLanguage = localStorage.getItem("rezzx.language") || "en";
let turnstileWidget = null;
let toastTimer;
let countdownTimer;

function readSession(key, storage = localStorage) {
  try { return JSON.parse(storage.getItem(key) || "null"); } catch { return null; }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function text(key) {
  return (locales[currentLanguage] ?? locales.en)[key] ?? locales.en[key] ?? key;
}

function showToast(message, kind = "info") {
  toastNode.textContent = message;
  toastNode.className = `toast toast-${kind} toast-visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastNode.classList.remove("toast-visible"), 3600);
}

function isConfigured() {
  return Boolean(config.supabaseUrl && config.supabasePublishableKey);
}

function apiUrl(functionName, action, query = "") {
  return `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1/${functionName}?action=${encodeURIComponent(action)}${query}`;
}

async function requestJson(url, { method = "GET", body, token, headers = {} } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      apikey: config.supabasePublishableKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  let result = {};
  try { result = await response.json(); } catch { /* non-JSON response */ }
  if (!response.ok) {
    const error = new Error(result.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result;
}

async function portalRequest(action, options = {}) {
  return requestJson(apiUrl("portal", action), {
    ...options,
    token: options.token ?? portal?.token
  });
}

async function adminRequest(action, options = {}, query = "") {
  return requestJson(apiUrl("admin", action, query), {
    ...options,
    token: options.token ?? admin?.accessToken
  });
}

function savePortalSession(session) {
  portal = session;
  localStorage.setItem(portalSessionKey, JSON.stringify(session));
}

function clearPortalSession() {
  portal = null;
  portalData = null;
  localStorage.removeItem(portalSessionKey);
  selectedFileId = null;
}

function clearAdminSession() {
  admin = null;
  sessionStorage.removeItem(adminSessionKey);
}

function deviceId() {
  let id = localStorage.getItem("rezzx.device.id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("rezzx.device.id", id);
  }
  return id;
}

function deviceLabel() {
  const browser = /Edg\//.test(navigator.userAgent) ? "Edge" :
    /Firefox\//.test(navigator.userAgent) ? "Firefox" :
    /Chrome\//.test(navigator.userAgent) ? "Chrome" :
    /Safari\//.test(navigator.userAgent) ? "Safari" : "Browser";
  return `${navigator.platform || "Device"} · ${browser}`;
}

function currentRoute() {
  if (location.search.startsWith("?/")) {
    const restored = decodeURIComponent(location.search.slice(2).split("&")[0]);
    history.replaceState(null, "", `${basePath}${restored || "/"}`);
  }
  const pathname = location.pathname.slice(basePath.length) || "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function navigate(path) {
  history.pushState(null, "", `${basePath}${path}`);
  render();
}

function logo() {
  return `<div class="brand"><span class="brand-mark">R</span><span class="brand-name">REZZX <b>MODS</b></span></div>`;
}

function setupNotice() {
  if (isConfigured()) return "";
  return `<div class="notice notice-warn"><strong>Setup required</strong><span>Set the public Supabase URL and publishable key in <code>config.js</code> to connect this portal.</span></div>`;
}

function mountTurnstile() {
  const slot = document.querySelector("#turnstile-slot");
  if (!slot) return;
  if (!config.turnstileSiteKey) {
    slot.innerHTML = `<div class="captcha-placeholder">Cloudflare Turnstile must be configured before access-key login is enabled.</div>`;
    return;
  }
  const renderWidget = () => {
    if (!window.turnstile || !document.querySelector("#turnstile-slot")) return;
    turnstileWidget = window.turnstile.render("#turnstile-slot", {
      sitekey: config.turnstileSiteKey,
      theme: "dark",
      callback: (token) => { const input = document.querySelector("#turnstile-token"); if (input) input.value = token; },
      "expired-callback": () => { const input = document.querySelector("#turnstile-token"); if (input) input.value = ""; }
    });
  };
  if (window.turnstile) renderWidget();
  else {
    if (!document.querySelector("#turnstile-script")) {
      const script = document.createElement("script");
      script.id = "turnstile-script";
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = renderWidget;
      script.onerror = () => { slot.textContent = "Cloudflare Turnstile could not be loaded."; };
      document.head.append(script);
    } else {
      document.querySelector("#turnstile-script").addEventListener("load", renderWidget, { once: true });
    }
  }
}

function renderLogin(errorMessage = "") {
  clearInterval(countdownTimer);
  root.innerHTML = `<main class="auth-page">
    <div class="auth-glow"></div>
    <section class="auth-card">
      <div class="auth-heading">${logo()}<span class="eyebrow">SECURE CONFIGURATION ACCESS</span></div>
      <div class="panel-title"><span class="status-dot"></span><div><h1>Premium Access Panel</h1><p>Enter your access key to unlock your dashboard.</p></div></div>
      ${setupNotice()}
      ${errorMessage ? `<div class="notice notice-error" role="alert">${escapeHtml(errorMessage)}</div>` : ""}
      <form id="login-form" class="login-form">
        <label class="field-label" for="access-key">ACCESS KEY</label>
        <div class="key-input-wrap"><input id="access-key" name="key" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="REZZX-XXXX-XXXX-XXXX" required><button id="paste-key" class="text-button" type="button">Paste</button></div>
        <div class="form-inline"><span class="field-hint">Your key is bound to this device after first use.</span><button id="clear-key" class="text-button" type="button">Clear</button></div>
        <div id="turnstile-slot" class="turnstile-slot"></div>
        <input id="turnstile-token" type="hidden">
        <button class="button button-primary button-wide" type="submit" ${!isConfigured() || !config.turnstileSiteKey ? "disabled" : ""}><span>${text("login")}</span><span aria-hidden="true">→</span></button>
      </form>
      <div class="auth-footer"><span class="shield-icon">◆</span> Keys are checked securely by the REZZX service.</div>
    </section>
    <p class="copyright">REZZX MODS <span>·</span> PRIVATE ACCESS</p>
  </main>`;
  mountTurnstile();
}

function formatRemaining(expiry) {
  const ms = Date.parse(expiry) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "Expired";
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

function visibleFiles() {
  return (portalData?.files ?? []).filter((file) =>
    file.category === selectedCategory &&
    (file.server_region === "all" || file.server_region === selectedServer)
  );
}

function renderDashboard() {
  clearInterval(countdownTimer);
  const files = visibleFiles();
  if (!files.some((file) => file.id === selectedFileId && file.enabled)) selectedFileId = null;
  const selectedFile = files.find((file) => file.id === selectedFileId);
  const categories = ["VISUAL", "CONTROLS", "UTILITIES", "APPEARANCE"];
  root.innerHTML = `<div class="portal-shell" lang="${currentLanguage}" dir="${currentLanguage === "ar" ? "rtl" : "ltr"}">
    <header class="topbar"><a class="brand brand-link" href="${basePath}/" aria-label="REZZX MODS">${logo()}</a>
      <div class="topbar-actions"><label class="select-label">${text("language")}<select id="language-select" aria-label="${text("language")}">${Object.entries(languageNames).map(([code, name]) => `<option value="${code}" ${currentLanguage === code ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}</select></label><span class="user-chip"><i></i>${escapeHtml(portalData?.maskedKey ?? "")}</span><button id="logout-user" class="button button-quiet">${text("logout")}</button></div>
    </header>
    <main class="dashboard">
      <section class="welcome-row"><div><span class="eyebrow">REZZX MODS / ${text("dashboard").toUpperCase()}</span><h1>${text("dashboard")}<span class="title-period">.</span></h1><p class="muted">Your private configuration library, ready when you are.</p></div><div class="expiry-card"><span class="status-dot green"></span><div><span class="eyebrow">${text("expires")}</span><strong id="expiry-countdown">--</strong></div></div></section>
      <section class="control-row"><label class="server-select"><span class="eyebrow">${text("server")}</span><select id="server-select">${Object.entries(regions).map(([id, name]) => `<option value="${id}" ${selectedServer === id ? "selected" : ""}>${name}</option>`).join("")}</select></label><div class="region-note"><span class="live-dot"></span> Secure session active</div></section>
      <section class="library-section">
        <div class="section-heading"><div><span class="eyebrow">YOUR ASSIGNED LIBRARY</span><h2>Configurations</h2></div><span class="library-count">${files.length} AVAILABLE</span></div>
        <div class="category-tabs" role="tablist">${categories.map((category) => `<button class="category-tab ${selectedCategory === category ? "active" : ""}" type="button" role="tab" aria-selected="${selectedCategory === category}" data-category="${category}">${text(categoryNames[category])}</button>`).join("")}</div>
        <div class="config-grid">${files.length ? files.map((file) => `<article class="config-card ${selectedFileId === file.id ? "config-selected" : ""} ${file.enabled ? "" : "config-disabled"}">
          <div class="config-card-top"><span class="config-icon">${categoryGlyph(file.category)}</span><span class="status-pill ${file.enabled ? "status-on" : "status-off"}">${file.enabled ? "AVAILABLE" : "OFFLINE"}</span></div>
          <h3>${escapeHtml(file.display_name)}</h3><div class="config-meta"><span>${escapeHtml(file.category)}</span><span>·</span><span>${escapeHtml(regions[file.server_region] ?? "All servers")}</span></div>
          <button type="button" class="toggle-select ${selectedFileId === file.id ? "toggle-on" : ""}" data-select-file="${escapeHtml(file.id)}" ${file.enabled ? "" : "disabled"} aria-pressed="${selectedFileId === file.id}"><span class="switch-track"><i></i></span><span>${selectedFileId === file.id ? "ON" : "OFF"}</span></button>
        </article>`).join("") : `<div class="empty-state"><span class="empty-icon">⌁</span><strong>${text("noFiles")}</strong><span>Try another category or server, or contact your administrator.</span></div>`}</div>
      </section>
      <section class="actions-panel"><div class="actions-intro"><span class="eyebrow">QUICK CONNECT</span><h2>${selectedFile ? escapeHtml(selectedFile.display_name) : "Choose a configuration"}</h2><p>${selectedFile ? `Ready for ${escapeHtml(regions[selectedServer])}. Import the URL in HAPP, then switch VPN on inside HAPP.` : text("selectConfig")}</p></div>
        <div class="action-buttons"><button id="add-happ" class="button button-primary" ${selectedFile ? "" : "disabled"}><span class="happ-symbol">↗</span>${text("add")}</button><button id="copy-config" class="button button-outline" ${selectedFile ? "" : "disabled"}>${text("copy")}</button><button id="download-config" class="button button-outline" ${selectedFile ? "" : "disabled"}>${text("download")}</button></div>
        <div class="subscription-url" id="subscription-preview">${selectedFile ? escapeHtml(subscriptionUrl(selectedFile.id)) : "A secure subscription URL will appear here after you select a configuration."}</div>
      </section>
      <section class="help-card"><div class="help-icon">?</div><div><h3>${text("instructions")}</h3><p>${text("vpn")}</p><p class="help-small">If the HAPP app does not open automatically, copy the URL above and import it from HAPP's configuration screen.</p></div><a class="external-link" href="https://happ-proxy.com/" target="_blank" rel="noopener noreferrer" aria-label="HAPP website">↗</a></section>
      <footer class="portal-footer">REZZX MODS <span>·</span> CONFIGURATION ACCESS <span>·</span> SESSION ENDS ${new Date(portalData.sessionExpiresAt).toLocaleString()}</footer>
    </main>
  </div>`;
  updateCountdown();
  countdownTimer = setInterval(updateCountdown, 1000);
}

function categoryGlyph(category) {
  return ({ VISUAL: "◈", CONTROLS: "⌘", UTILITIES: "⌁", APPEARANCE: "◉" })[category] ?? "◈";
}

function subscriptionUrl(fileId) {
  const base = `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1/portal`;
  return `${base}?action=subscription&token=${encodeURIComponent(portal.subscriptionToken)}&file_id=${encodeURIComponent(fileId)}&server=${encodeURIComponent(selectedServer)}`;
}

function updateCountdown() {
  const target = document.querySelector("#expiry-countdown");
  if (target && portalData) target.textContent = formatRemaining(portalData.expiresAt);
}

async function loadPortal() {
  if (!portal?.token || !isConfigured()) {
    renderLogin();
    return;
  }
  try {
    portalData = await portalRequest("me");
    renderDashboard();
  } catch (error) {
    if (error.status === 401) clearPortalSession();
    renderLogin(error.status === 401 ? "Your session expired. Enter your key again." : error.message);
  }
}

function renderAdminLogin(message = "") {
  root.innerHTML = `<main class="admin-auth-page"><div class="auth-glow"></div><section class="auth-card admin-auth-card">
    ${logo()}<span class="eyebrow">RESTRICTED ROUTE / ADMINISTRATORS ONLY</span><h1>Admin Control Panel</h1><p class="muted">Sign in with an administrator account provisioned in Supabase.</p>${setupNotice()}
    ${message ? `<div class="notice notice-error" role="alert">${escapeHtml(message)}</div>` : ""}
    <form id="admin-login-form" class="login-form"><label class="field-label" for="admin-email">ADMIN EMAIL</label><input id="admin-email" name="email" type="email" autocomplete="username" required><label class="field-label" for="admin-password">PASSWORD</label><input id="admin-password" name="password" type="password" autocomplete="current-password" required><button class="button button-primary button-wide" ${isConfigured() ? "" : "disabled"} type="submit">SIGN IN <span>→</span></button></form>
    <p class="field-hint">There is no public admin signup or default credential.</p></section></main>`;
}

function renderAdminShell(content) {
  root.innerHTML = `<div class="admin-shell"><aside class="admin-sidebar">${logo()}<div class="admin-label">CONTROL ROOM</div><nav>${adminNav.map(([id, label]) => `<button type="button" class="admin-nav ${adminSection === id ? "active" : ""}" data-admin-section="${id}"><span class="nav-indicator"></span>${label}</button>`).join("")}</nav><div class="sidebar-bottom"><span class="secure-label"><i></i> SECURE ADMIN SESSION</span><button id="admin-logout" class="button button-quiet">Sign out</button></div></aside><main class="admin-main"><header class="admin-topbar"><div>${logo()}<span class="admin-route-label">/ ADMIN</span></div><span class="admin-secure">● AUTHENTICATED ADMIN</span></header><div class="admin-content">${content}</div></main></div>`;
}

function pageTitle(eyebrow, title, description = "") {
  return `<div class="admin-page-title"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${description ? `<p class="muted">${description}</p>` : ""}</div></div>`;
}

function renderAdminOverview(data) {
  return `${pageTitle("CONTROL ROOM / OVERVIEW", "Overview", "Live platform data from your private backend.")}
    <div class="stats-grid">${[
      ["TOTAL KEYS", data.totalKeys, "Issued access keys"],
      ["ACTIVE KEYS", data.activeKeys, "Active and unexpired"],
      ["PUBLISHED FILES", data.publishedFiles, "Visible to assigned users"],
      ["DOWNLOADS · 30D", data.downloads30d, "Recorded config downloads"]
    ].map(([label, value, note]) => `<article class="stat-card"><span class="eyebrow">${label}</span><strong>${Number(value).toLocaleString()}</strong><span class="stat-note">${note}</span></article>`).join("")}</div>
    <section class="admin-card overview-note"><span class="status-dot green"></span><div><h2>Key validation is server-side</h2><p>Access keys, device binding, expiry checks, and private configuration delivery are enforced by Supabase Edge Functions.</p></div></section>`;
}

function renderKeys(data) {
  return `${pageTitle("ACCESS CONTROL / KEYS & USERS", "Key management", "Issue and manage keys, device bindings, access, and expiry.")}
    <section class="admin-card"><div class="card-heading"><div><h2>Generate access keys</h2><p>Key values are shown once and are never stored in plaintext.</p></div></div>
      <form id="create-keys-form" class="key-generator"><label><span class="field-label">QUANTITY</span><input type="number" name="count" value="1" min="1" max="50"></label><label><span class="field-label">4-CHAR PREFIX</span><input name="prefix" value="KEY1" maxlength="4" pattern="[A-Za-z0-9]{4}" required></label><label><span class="field-label">EXPIRY · DAYS</span><input type="number" name="expiryDays" value="30" min="1" max="3650" required></label><button class="button button-primary" type="submit">GENERATE KEYS</button></form><div id="generated-keys"></div>
    </section>
    <section class="admin-card table-card"><div class="card-heading"><div><h2>User management</h2><p>${data.keys.length} keys · each key is restricted to one bound device.</p></div><button id="export-keys" class="button button-outline">EXPORT CSV</button></div>
      <div class="table-wrap"><table><thead><tr><th>ACCESS KEY</th><th>STATUS</th><th>EXPIRES</th><th>BOUND DEVICE</th><th>SESSIONS</th><th>ACTIONS</th></tr></thead><tbody>${data.keys.map((key) => `<tr><td><code>REZZX-${escapeHtml(key.prefix)}-••••-${escapeHtml(String(key.key_last4).slice(-4))}</code><span class="table-sub">Created ${new Date(key.created_at).toLocaleDateString()}</span></td><td><span class="status-pill ${key.status === "active" && Date.parse(key.expires_at) > Date.now() ? "status-on" : "status-off"}">${key.status === "active" && Date.parse(key.expires_at) > Date.now() ? "ACTIVE" : key.status.toUpperCase()}</span></td><td>${new Date(key.expires_at).toLocaleDateString()}</td><td>${key.bound_device_id ? `<strong>${escapeHtml(key.device_label || "Device")}</strong><span class="table-sub">Bound · ${escapeHtml(String(key.bound_device_id).slice(0, 8))}…</span>` : '<span class="muted">Not bound</span>'}</td><td>${Number(key.activeSessions)}</td><td><div class="row-actions"><button type="button" class="small-action" data-key-action="renew" data-id="${escapeHtml(key.id)}">Renew</button><button type="button" class="small-action" data-key-action="reset" data-id="${escapeHtml(key.id)}">Reset device</button><button type="button" class="small-action" data-key-action="replace" data-id="${escapeHtml(key.id)}">Replace key</button>${key.status === "active" ? `<button type="button" class="small-action danger-text" data-key-action="revoke" data-id="${escapeHtml(key.id)}">Revoke</button>` : ""}</div></td></tr>`).join("") || '<tr><td colspan="6" class="empty-table">No keys have been created.</td></tr>'}</tbody></table></div>
    </section>`;
}

function renderFiles(data, keys) {
  const keyOptions = keys.map((key) => `<option value="${escapeHtml(key.id)}">${escapeHtml(key.prefix)} · ••••${escapeHtml(key.key_last4)} (${key.status})</option>`).join("");
  return `${pageTitle("PRIVATE LIBRARY / FILES & CONFIGS", "File management", "Upload private configuration files, assign them to keys, then publish and enable them.")}
    <section class="admin-card"><div class="card-heading"><div><h2>Create a new file</h2><p>Files are stored in a private bucket and served only through an authorized session.</p></div></div>
      <form id="create-file-form" class="file-form">
        <label><span class="field-label">DISPLAY NAME</span><input name="displayName" maxlength="80" placeholder="e.g. Vishal" required></label>
        <label><span class="field-label">CATEGORY</span><select name="category"><option>VISUAL</option><option>CONTROLS</option><option>UTILITIES</option><option>APPEARANCE</option></select></label>
        <label><span class="field-label">SERVER</span><select name="serverRegion"><option value="all">All servers</option><option value="india">India</option><option value="frankfurt">Frankfurt</option><option value="singapore">Singapore</option></select></label>
        <label class="file-picker"><span class="field-label">PRIVATE CONFIG FILE · MAX 10 MB</span><input name="file" type="file" required></label>
        <label class="field-label assignment-label">ASSIGN TO KEYS <select name="keyIds" multiple size="4">${keyOptions}</select><small>Use Ctrl/Cmd to select multiple keys. Unassigned files are not visible to users.</small></label>
        <button class="button button-primary" type="submit">UPLOAD PRIVATE FILE</button>
      </form>
    </section>
    <section class="admin-card table-card"><div class="card-heading"><div><h2>Published library</h2><p>${data.files.length} file entries · ON/OFF is controlled here.</p></div></div>
      <div class="file-management-list">${data.files.map((file) => {
        const assigned = data.assignments.filter((link) => link.file_id === file.id).map((link) => link.key_id);
        const assignedOptions = keys.map((key) => `<option value="${escapeHtml(key.id)}" ${assigned.includes(key.id) ? "selected" : ""}>${escapeHtml(key.prefix)} · ••••${escapeHtml(key.key_last4)} (${key.status})</option>`).join("");
        return `<article class="managed-file"><div class="managed-file-head"><span class="config-icon">${categoryGlyph(file.category)}</span><div class="managed-file-title"><h3>${escapeHtml(file.display_name)}</h3><span>${escapeHtml(file.category)} · ${escapeHtml(regions[file.server_region] ?? "All servers")} · ${assigned.length} assigned · ${file.uploaded ? "Uploaded" : "Upload pending"}</span></div><div class="managed-file-controls"><label class="admin-switch"><input type="checkbox" data-file-state="published" data-id="${escapeHtml(file.id)}" ${file.published ? "checked" : ""} ${file.uploaded ? "" : "disabled"}><span></span> Published</label><label class="admin-switch"><input type="checkbox" data-file-state="enabled" data-id="${escapeHtml(file.id)}" ${file.enabled ? "checked" : ""} ${file.uploaded ? "" : "disabled"}><span></span> ON</label></div></div>
        <div class="managed-file-bottom"><details><summary>Manage assignments</summary><form class="assignment-form" data-file-id="${escapeHtml(file.id)}"><select name="keyIds" multiple size="4">${assignedOptions}</select><button class="button button-outline" type="submit">SAVE ASSIGNMENTS</button></form></details><button class="small-action danger-text" data-delete-file="${escapeHtml(file.id)}" type="button">Delete file</button></div></article>`;
      }).join("") || '<div class="empty-state">No private files created yet.</div>'}</div>
    </section>`;
}

function renderAnalytics(data) {
  return `${pageTitle("ACTIVITY / ANALYTICS", "Analytics", "Recorded portal activity for the last 30 days.")}
    <div class="stats-grid">${[["LOGINS", data.counts.login], ["CONFIG DOWNLOADS", data.counts.config_download], ["SUBSCRIPTION FETCHES", data.counts.subscription_fetch]].map(([label, count]) => `<article class="stat-card"><span class="eyebrow">${label} · 30D</span><strong>${Number(count).toLocaleString()}</strong><span class="stat-note">Verified event records</span></article>`).join("")}</div>
    <section class="admin-card table-card"><div class="card-heading"><div><h2>Recent activity</h2><p>At most 500 recent events are shown.</p></div></div><div class="table-wrap"><table><thead><tr><th>EVENT</th><th>TIME</th><th>KEY ID</th></tr></thead><tbody>${data.events.map((event) => `<tr><td>${escapeHtml(event.event_type.replaceAll("_", " "))}</td><td>${new Date(event.created_at).toLocaleString()}</td><td><code>${escapeHtml(event.key_id ?? "—")}</code></td></tr>`).join("") || '<tr><td colspan="3" class="empty-table">No events recorded yet.</td></tr>'}</tbody></table></div></section>`;
}

function renderSettings(data) {
  const rows = [["Cloudflare Turnstile", data.turnstileConfigured], ["Key hashing secret", data.keyHashConfigured], ["Private storage", data.privateStorageConfigured]];
  return `${pageTitle("SYSTEM / SETTINGS", "Admin settings", "Runtime configuration status. Secrets are managed in Supabase, never in the browser.")}
    <section class="admin-card settings-list">${rows.map(([label, enabled]) => `<div class="settings-row"><div><strong>${label}</strong><span>${enabled ? "Configured on the server" : "Missing server configuration"}</span></div><span class="status-pill ${enabled ? "status-on" : "status-off"}">${enabled ? "READY" : "REQUIRED"}</span></div>`).join("")}<div class="settings-row"><div><strong>Portal session lifetime</strong><span>Fixed server policy</span></div><span class="setting-value">${data.sessionDurationDays} days</span></div><div class="notice notice-info">Update secrets with the Supabase CLI: <code>supabase secrets set NAME=value</code>. Do not paste secrets into this portal.</div></section>`;
}

async function loadAdminSection() {
  if (!admin?.accessToken || admin.expiresAt <= Date.now()) {
    clearAdminSession();
    renderAdminLogin();
    return;
  }
  try {
    let content;
    if (adminSection === "overview") content = renderAdminOverview(await adminRequest("overview"));
    else if (adminSection === "keys") content = renderKeys(await adminRequest("keys"));
    else if (adminSection === "files") {
      const [files, keyData] = await Promise.all([adminRequest("files"), adminRequest("keys")]);
      content = renderFiles(files, keyData.keys);
    } else if (adminSection === "analytics") content = renderAnalytics(await adminRequest("analytics"));
    else content = renderSettings(await adminRequest("settings"));
    renderAdminShell(content);
  } catch (error) {
    if (/authentication|required|token|jwt/i.test(error.message)) {
      clearAdminSession();
      renderAdminLogin("Admin session expired. Sign in again.");
    } else {
      renderAdminShell(`<div class="notice notice-error">${escapeHtml(error.message)}</div><button class="button button-outline" id="retry-admin">Retry</button>`);
    }
  }
}

function saveGeneratedKeys(keys) {
  const target = document.querySelector("#generated-keys");
  if (!target) return;
  target.innerHTML = `<div class="notice notice-success"><strong>Save these keys now.</strong> Full key values are shown once and cannot be recovered later.<div class="generated-key-list">${keys.map((item) => `<code>${escapeHtml(item.key)}</code>`).join("")}</div><button type="button" class="button button-outline" id="copy-generated">COPY ALL KEYS</button> <button type="button" class="button button-outline" id="download-generated">DOWNLOAD KEYS CSV</button></div>`;
  target.dataset.keys = JSON.stringify(keys.map((item) => item.key));
}

function csvEscape(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

async function createPortalUrl() {
  const selected = visibleFiles().find((file) => file.id === selectedFileId && file.enabled);
  if (!selected) throw new Error(text("selectConfig"));
  return subscriptionUrl(selected.id);
}

function bindGlobalHandlers() {
  window.addEventListener("popstate", render);
  root.addEventListener("click", async (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    try {
      if (target.id === "paste-key") {
        const value = await navigator.clipboard.readText();
        const input = document.querySelector("#access-key");
        if (input) input.value = value.trim().toUpperCase();
      } else if (target.id === "clear-key") {
        const input = document.querySelector("#access-key");
        if (input) input.value = "";
      } else if (target.id === "logout-user") {
        try {
          await portalRequest("logout", { method: "POST", body: {} });
        } catch {
          showToast("Signed out locally; the server session will expire automatically.", "error");
        }
        clearPortalSession();
        renderLogin();
      } else if (target.id === "add-happ") {
        const url = await createPortalUrl();
        location.href = `happ://add/${encodeURIComponent(url)}`;
      } else if (target.id === "copy-config") {
        await navigator.clipboard.writeText(await createPortalUrl());
        showToast("Secure config URL copied.", "success");
      } else if (target.id === "download-config") {
        const file = visibleFiles().find((item) => item.id === selectedFileId);
        const downloadWindow = window.open("about:blank", "_blank");
        try {
          const response = await portalRequest("download", { method: "POST", body: { fileId: file.id, server: selectedServer } });
          if (downloadWindow) {
            downloadWindow.opener = null;
            downloadWindow.location = response.url;
          } else {
            location.href = response.url;
          }
        } catch (error) {
          downloadWindow?.close();
          throw error;
        }
      } else if (target.dataset.category) {
        selectedCategory = target.dataset.category;
        selectedFileId = null;
        renderDashboard();
      } else if (target.dataset.selectFile) {
        const file = visibleFiles().find((item) => item.id === target.dataset.selectFile);
        if (file?.enabled) selectedFileId = selectedFileId === file.id ? null : file.id;
        renderDashboard();
      } else if (target.id === "admin-logout") {
        clearAdminSession();
        renderAdminLogin();
      } else if (target.dataset.adminSection) {
        adminSection = target.dataset.adminSection;
        await loadAdminSection();
      } else if (target.id === "export-keys") {
        const data = await adminRequest("keys");
        const rows = [["masked_key", "status", "expires_at", "device_count", "device_name", "active_sessions"], ...data.keys.map((key) => [
          `REZZX-${key.prefix}-****-****${key.key_last4}`, key.status, key.expires_at, key.deviceCount, key.device_label ?? "", key.activeSessions
        ])];
        downloadBlob(rows.map((row) => row.map(csvEscape).join(",")).join("\r\n"), "rezzx-keys.csv", "text/csv");
      } else if (target.dataset.keyAction) {
        const id = target.dataset.id;
        if (target.dataset.keyAction === "revoke" && !confirm("Revoke this key immediately? Active sessions will stop working.")) return;
        if (target.dataset.keyAction === "replace") {
          if (!confirm("Replace this key now? The old key will stop working and assigned files will move to the replacement.")) return;
          const result = await adminRequest("replace_key", { method: "POST", body: { id } });
          await loadAdminSection();
          saveGeneratedKeys(result.keys);
        } else if (target.dataset.keyAction === "renew") {
          const days = Number(prompt("Add how many days to this key?", "30"));
          if (!Number.isInteger(days) || days < 1 || days > 3650) return;
          await adminRequest("renew_key", { method: "POST", body: { id, days } });
        } else if (target.dataset.keyAction === "revoke") {
          await adminRequest("revoke_key", { method: "POST", body: { id } });
        } else {
          if (!confirm("Reset this key's device binding? The next device to sign in will be bound.")) return;
          await adminRequest("reset_device", { method: "POST", body: { id } });
        }
        await loadAdminSection();
      } else if (target.id === "copy-generated") {
        const keys = JSON.parse(document.querySelector("#generated-keys").dataset.keys || "[]");
        await navigator.clipboard.writeText(keys.join("\n"));
        showToast("Keys copied. Store them securely; they cannot be retrieved again.", "success");
      } else if (target.id === "download-generated") {
        const keys = JSON.parse(document.querySelector("#generated-keys").dataset.keys || "[]");
        downloadBlob(["access_key", ...keys].map(csvEscape).join("\r\n"), "rezzx-new-keys.csv", "text/csv");
      } else if (target.id === "retry-admin") {
        await loadAdminSection();
      } else if (target.dataset.deleteFile) {
        if (!confirm("Delete this private file and its assignments? This cannot be undone.")) return;
        await adminRequest("delete_file", { method: "POST", body: { id: target.dataset.deleteFile } });
        await loadAdminSection();
      }
    } catch (error) {
      showToast(error.message || "The action could not be completed.", "error");
    }
  });

  root.addEventListener("change", async (event) => {
    const target = event.target;
    try {
      if (target.id === "language-select") {
        currentLanguage = target.value;
        localStorage.setItem("rezzx.language", currentLanguage);
        renderDashboard();
      } else if (target.id === "server-select") {
        selectedServer = target.value;
        selectedFileId = null;
        renderDashboard();
      } else if (target.dataset.fileState) {
        const row = target.closest(".managed-file");
        const checkboxes = row.querySelectorAll("[data-file-state]");
        const values = Object.fromEntries([...checkboxes].map((checkbox) => [checkbox.dataset.fileState, checkbox.checked]));
        await adminRequest("update_file", { method: "POST", body: { id: target.dataset.id, published: values.published, enabled: values.enabled } });
        showToast("File status updated.", "success");
      }
    } catch (error) {
      if (target.dataset.fileState) target.checked = !target.checked;
      showToast(error.message, "error");
    }
  });

  root.addEventListener("submit", async (event) => {
    const form = event.target;
    event.preventDefault();
    try {
      if (form.id === "login-form") {
        const submit = form.querySelector('[type="submit"]');
        submit.disabled = true;
        const key = new FormData(form).get("key");
        const turnstileToken = document.querySelector("#turnstile-token")?.value;
        const data = await portalRequest("login", {
          method: "POST",
          token: undefined,
          body: { key, turnstileToken, deviceId: deviceId(), deviceLabel: deviceLabel() }
        });
        savePortalSession({ token: data.token, subscriptionToken: data.subscriptionToken });
        selectedFileId = null;
        await loadPortal();
      } else if (form.id === "admin-login-form") {
        const formData = new FormData(form);
        const response = await fetch(`${config.supabaseUrl.replace(/\/$/, "")}/auth/v1/token?grant_type=password`, {
          method: "POST",
          headers: { apikey: config.supabasePublishableKey, "Content-Type": "application/json" },
          body: JSON.stringify({ email: formData.get("email"), password: formData.get("password") })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.msg || data.message || "Admin sign-in failed.");
        admin = { accessToken: data.access_token, expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 };
        sessionStorage.setItem(adminSessionKey, JSON.stringify(admin));
        adminSection = "overview";
        await loadAdminSection();
      } else if (form.id === "create-keys-form") {
        const formData = new FormData(form);
        const result = await adminRequest("create_keys", { method: "POST", body: {
          count: Number(formData.get("count")), prefix: formData.get("prefix"), expiryDays: Number(formData.get("expiryDays"))
        } });
        saveGeneratedKeys(result.keys);
        const data = await adminRequest("keys");
        const target = document.querySelector(".table-card");
        if (target) {
          const tableHtml = renderKeys(data);
          const holder = document.createElement("div");
          holder.innerHTML = tableHtml;
          const newTable = holder.querySelector(".table-card");
          if (newTable) target.replaceWith(newTable);
        }
      } else if (form.id === "create-file-form") {
        const data = new FormData(form);
        const file = data.get("file");
        const created = await adminRequest("create_file", { method: "POST", body: {
          displayName: data.get("displayName"),
          category: data.get("category"),
          serverRegion: data.get("serverRegion")
        } });
        const uploadResponse = await fetch(apiUrl("admin", "upload_file", `&file_id=${encodeURIComponent(created.id)}`), {
          method: "POST",
          headers: { apikey: config.supabasePublishableKey, Authorization: `Bearer ${admin.accessToken}`, "Content-Type": file.type || "application/octet-stream" },
          body: file
        });
        const uploadData = await uploadResponse.json();
        if (!uploadResponse.ok) throw new Error(uploadData.error || "File upload failed.");
        const keyIds = [...form.querySelector('[name="keyIds"]').selectedOptions].map((option) => option.value);
        if (keyIds.length) await adminRequest("assign_file", { method: "POST", body: { id: created.id, keyIds } });
        showToast("Private file uploaded. Publish and enable it when ready.", "success");
        await loadAdminSection();
      } else if (form.matches(".assignment-form")) {
        const keyIds = [...form.querySelector('[name="keyIds"]').selectedOptions].map((option) => option.value);
        await adminRequest("assign_file", { method: "POST", body: { id: form.dataset.fileId, keyIds } });
        showToast("Assignments saved.", "success");
        await loadAdminSection();
      }
    } catch (error) {
      showToast(error.message || "The request could not be completed.", "error");
      const submit = form.querySelector('[type="submit"]');
      if (submit) submit.disabled = false;
      if (form.id === "login-form" && turnstileWidget !== null && window.turnstile) {
        window.turnstile.reset(turnstileWidget);
        const input = document.querySelector("#turnstile-token");
        if (input) input.value = "";
      }
    }
  });
}

function downloadBlob(content, name, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function render() {
  const route = currentRoute();
  if (route === "/admin" || route.startsWith("/admin/")) {
    if (admin?.accessToken) await loadAdminSection();
    else renderAdminLogin();
    return;
  }
  if (portal?.token) await loadPortal();
  else renderLogin();
}

bindGlobalHandlers();
render();
