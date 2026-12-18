(() => {
  "use strict";
  let token = "";
  let identity = null;
  let apiBase = sessionStorage.getItem("hooklab_api_base") || "";
  const $ = (id) => document.getElementById(id);
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const setStatus = (message, good = false) => {
    const node = $("apiStatus");
    if (node) { node.textContent = message; node.style.color = good ? "#8be9d8" : "#f4d18a"; }
  };
  const base = () => {
    const value = $("apiBase").value.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(value)) throw new Error("API URL must start with https:// (or http:// for local development).");
    return value;
  };
  async function request(path, options = {}) {
    const root = base();
    const response = await fetch(root + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || ("Request failed (" + response.status + ")"));
    return data;
  }
  function renderIdentity(data) {
    identity = data;
    const name = data.user?.name || "HookLab member";
    const role = String(data.role || "").toUpperCase();
    $("apiIdentity").textContent = name + (role ? " · " + role : "");
    setStatus("Connected to HookLab API", true);
    $("apiEmail").hidden = true;
    $("apiPassword").hidden = true;
    $("apiConnect").hidden = true;
    $("apiLogout").hidden = false;
    document.querySelector(".demo").style.borderColor = "#71e3d688";
    document.querySelector(".demo").style.background = "#14332f";
    $("apiIdentity").textContent = name + (role ? " · " + role : "");
  }
  function renderData(title, rows, emptyText) {
    let panel = $("liveApiPanel");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "liveApiPanel";
      panel.className = "panel";
      panel.style.marginTop = "16px";
      $("pageContent").appendChild(panel);
    }
    panel.innerHTML = '<h2>' + escapeHtml(title) + '</h2>' +
      (rows.length ? rows.join("") : '<div class="empty">' + escapeHtml(emptyText) + '</div>');
  }
  async function loadProjects() {
    const data = await request("/api/projects");
    const projects = Array.isArray(data.projects) ? data.projects : [];
    renderData("Live projects · " + projects.length, projects.map(p =>
      '<div class="item"><div><b>' + escapeHtml(p.name) + '</b><small>' + escapeHtml(p.description || "No description") + '</small></div><span class="pill">' + escapeHtml(p.status) + '</span></div>'
    ), "No projects found in this workspace yet.");
  }
  async function loadCreator() {
    const data = await request("/api/creators/me");
    const p = data.profile;
    renderData("Your live creator profile", p ? [
      '<div class="item"><div><b>' + escapeHtml(p.bio || "Creator profile") + '</b><small>' + escapeHtml((p.skills || []).join(" · ") || "No skills added") + '</small></div><span class="pill">' + (p.isPublic ? "Public" : "Private") + '</span></div>',
      '<div class="item"><div><b>Location</b><small>' + escapeHtml(p.city || "Not set") + '</small></div></div>',
      '<div class="item"><div><b>Portfolio</b><small>' + escapeHtml(p.portfolioUrl || "Not set") + '</small></div></div>'
    ] : [], "Your creator profile has not been created yet. Profile editing will be added in the next dashboard step.");
  }
  async function refreshLiveData() {
    if (!token || !identity) return;
    try {
      if (identity.role === "CREATOR") await loadCreator();
      else if ($("pageContent") && document.querySelector('[data-page="projects"].active')) await loadProjects();
      else await loadProjects();
    } catch (error) { setStatus(error.message); }
  }
  async function connect() {
    try {
      apiBase = base();
      sessionStorage.setItem("hooklab_api_base", apiBase);
      setStatus("Checking API...");
      const health = await request("/api/health", { headers: {} });
      if (health.status !== "ok") throw new Error("API health check did not return ok.");
      const email = $("apiEmail").value.trim();
      const password = $("apiPassword").value;
      if (!email || !password) throw new Error("Enter your email and password to sign in.");
      setStatus("Signing in...");
      const result = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }), headers: {} });
      if (!result.token) throw new Error("The API did not return an access token.");
      token = result.token;
      const me = await request("/api/auth/me");
      renderIdentity({ ...me, user: me.user || result.user, role: me.role || result.role });
      $("apiPassword").value = "";
      await refreshLiveData();
    } catch (error) {
      token = "";
      identity = null;
      setStatus(error.message || "Could not connect.");
    }
  }
  function disconnect() {
    token = "";
    identity = null;
    $("apiEmail").hidden = false;
    $("apiPassword").hidden = false;
    $("apiConnect").hidden = false;
    $("apiLogout").hidden = true;
    $("apiPassword").value = "";
    $("apiIdentity").textContent = "";
    setStatus("Signed out. No access token is stored in the browser.");
    const banner = document.querySelector(".demo");
    banner.style.borderColor = "";
    banner.style.background = "";
    banner.innerHTML = '<b>Workspace preview:</b> Sign in to load real projects and your creator profile from the HookLab API. Sample preview data remains illustrative. Do not enter real customer information until production hosting and security checks are complete.';
    $("liveApiPanel")?.remove();
  }
  function mount() {
    const banner = document.querySelector(".demo");
    banner.innerHTML = '<b>Workspace preview:</b> Connect to a deployed HookLab API to load live workspace data. No API is deployed yet; local development is supported. <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:9px;margin-top:12px"><input id="apiBase" aria-label="API base URL" placeholder="https://your-api-domain.com" style="min-width:0;background:#0c1220;color:#fff;border:1px solid #ffffff30;border-radius:8px;padding:11px" /><input id="apiEmail" type="email" autocomplete="username" aria-label="Account email" placeholder="Account email" style="min-width:0;background:#0c1220;color:#fff;border:1px solid #ffffff30;border-radius:8px;padding:11px" /><input id="apiPassword" type="password" autocomplete="current-password" aria-label="Password" placeholder="Password" style="min-width:0;background:#0c1220;color:#fff;border:1px solid #ffffff30;border-radius:8px;padding:11px" /><button class="btn" id="apiConnect" type="button">Connect & sign in</button><button class="btn secondary" id="apiLogout" type="button" hidden>Sign out</button></div><small id="apiStatus" role="status" aria-live="polite" style="display:block;margin-top:9px;color:#f4d18a">Not connected · access token is memory-only and is cleared on refresh.</small><small id="apiIdentity" style="display:block;margin-top:4px"></small>';
    $("apiBase").value = apiBase;
    $("apiConnect").addEventListener("click", connect);
    $("apiLogout").addEventListener("click", disconnect);
    document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => {
      if (button.dataset.page === "projects" && token) {
        (identity?.role === "CREATOR" ? loadCreator() : loadProjects()).catch(e => setStatus(e.message));
      }
    }));
    document.querySelectorAll("[data-role]").forEach(button => button.addEventListener("click", () => {
      if (token) refreshLiveData();
    }));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();