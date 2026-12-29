(function () {
  "use strict";

  var PAGE_SIZE = 20;
  var ACCESS_KEY = "heme_panel_access";
  var REFRESH_KEY = "heme_panel_refresh";

  var navEl = document.getElementById("panel-nav");
  var breadcrumbsEl = document.getElementById("panel-breadcrumbs");
  var messagesEl = document.getElementById("panel-messages");
  var contentEl = document.getElementById("panel-content");
  var themeBtn = document.getElementById("panel-theme-toggle");

  var state = {
    currentUser: null,
    forbiddenUser: null,
    flashes: [],
  };

  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function addFlash(level, text) {
    state.flashes.push({ level: level, text: text });
  }

  function renderFlashes() {
    if (!state.flashes.length) {
      messagesEl.hidden = true;
      messagesEl.innerHTML = "";
      return;
    }
    var html = state.flashes
      .map(function (m) {
        return (
          '<li class="message ' + esc(m.level) + '">' + esc(m.text) + "</li>"
        );
      })
      .join("");
    state.flashes = [];
    messagesEl.innerHTML = html;
    messagesEl.hidden = false;
  }

  function setTitle(part) {
    document.title = part ? part + " — Admin Panel" : "Admin Panel";
  }

  function setBreadcrumbs(html) {
    breadcrumbsEl.innerHTML = html || "";
  }

  function getTokens() {
    return {
      access: localStorage.getItem(ACCESS_KEY) || "",
      refresh: localStorage.getItem(REFRESH_KEY) || "",
    };
  }

  function saveTokens(access, refresh) {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  }

  function clearTokens() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    state.currentUser = null;
    state.forbiddenUser = null;
  }

  function initThemeToggle() {
    var labels = { auto: "System", light: "Light", dark: "Dark" };

    function setTheme(mode) {
      if (mode !== "light" && mode !== "dark" && mode !== "auto") {
        mode = "auto";
      }
      document.documentElement.dataset.theme = mode;
      localStorage.setItem("theme", mode);
      if (themeBtn) {
        var text = "Toggle theme (current: " + labels[mode] + ")";
        themeBtn.setAttribute("title", text);
        themeBtn.setAttribute("aria-label", text);
      }
    }

    function cycleTheme() {
      var currentTheme = localStorage.getItem("theme") || "auto";
      var prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      if (prefersDark) {
        if (currentTheme === "auto") setTheme("light");
        else if (currentTheme === "light") setTheme("dark");
        else setTheme("auto");
      } else {
        if (currentTheme === "auto") setTheme("dark");
        else if (currentTheme === "dark") setTheme("light");
        else setTheme("auto");
      }
    }

    setTheme(localStorage.getItem("theme") || "auto");
    if (themeBtn) {
      themeBtn.addEventListener("click", cycleTheme);
    }
  }

  function renderHeaderNav() {
    if (!state.currentUser) {
      navEl.hidden = true;
      navEl.innerHTML = "";
      return;
    }
    navEl.hidden = false;
    navEl.innerHTML =
      '<span class="panel-user-label">Signed in as <strong>' +
      esc(state.currentUser.email) +
      "</strong></span>" +
      '<a href="#/users/">Users</a>' +
      '<a href="/api/v1/docs">API Docs</a>' +
      '<button type="button" id="panel-logout-btn">Log out</button>';

    var logoutBtn = document.getElementById("panel-logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        doLogout();
      });
    }
  }

  async function rawFetch(path, options) {
    var opts = Object.assign({ headers: {} }, options || {});
    var resp = await fetch(path, opts);
    var text = await resp.text();
    var data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = null;
    }
    return { status: resp.status, ok: resp.ok, data: data, text: text };
  }

  async function refreshTokens() {
    var tokens = getTokens();
    if (!tokens.refresh) return false;
    var res = await rawFetch("/api/v1/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: tokens.refresh }),
    });
    if (!res.ok || !res.data || !res.data.access) {
      clearTokens();
      return false;
    }
    saveTokens(res.data.access, res.data.refresh || tokens.refresh);
    return true;
  }

  async function apiFetch(path, options, allowRetry) {
    if (allowRetry === undefined) allowRetry = true;
    var tokens = getTokens();
    var headers = Object.assign({}, (options && options.headers) || {});
    if (tokens.access) {
      headers["Authorization"] = "Bearer " + tokens.access;
    }
    var opts = Object.assign({}, options || {}, { headers: headers });
    var res = await rawFetch(path, opts);
    if (res.status === 401 && allowRetry && tokens.refresh) {
      var refreshed = await refreshTokens();
      if (refreshed) {
        return apiFetch(path, options, false);
      }
    }
    return res;
  }

  async function doLogout() {
    var tokens = getTokens();
    if (tokens.refresh) {
      try {
        await rawFetch("/api/v1/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh: tokens.refresh }),
        });
      } catch (_) {}
    }
    clearTokens();
    renderHeaderNav();
    navigate("#/login/");
  }

  async function ensureAdminSession() {
    var tokens = getTokens();
    if (!tokens.access) {
      state.currentUser = null;
      state.forbiddenUser = null;
      return "unauthenticated";
    }
    var meRes = await apiFetch("/api/v1/auth/me");
    if (meRes.status === 401 || !meRes.ok || !meRes.data) {
      clearTokens();
      return "unauthenticated";
    }
    var adminRes = await apiFetch(
      "/api/v1/admin/users/" + encodeURIComponent(meRes.data.id),
    );
    if (adminRes.status === 403) {
      state.currentUser = null;
      state.forbiddenUser = meRes.data;
      return "forbidden";
    }
    if (adminRes.status === 401) {
      clearTokens();
      return "unauthenticated";
    }
    if (!adminRes.ok || !adminRes.data) {
      state.currentUser = null;
      return "unauthenticated";
    }
    state.forbiddenUser = null;
    state.currentUser = adminRes.data;
    return "ok";
  }

  function formatDateTime(unixSec) {
    if (unixSec == null) return "";
    var d = new Date(Number(unixSec) * 1000);
    if (isNaN(d.getTime())) return "";
    var pad = function (n) {
      return n < 10 ? "0" + n : String(n);
    };
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate()) +
      " " +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes())
    );
  }

  function calculateAge(birthDateStr) {
    if (!birthDateStr) return null;
    var parts = String(birthDateStr).split("-");
    if (parts.length !== 3) return null;
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var day = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(day)) return null;
    var now = new Date();
    var age = now.getFullYear() - y;
    var curMonth = now.getMonth() + 1;
    if (curMonth < m || (curMonth === m && now.getDate() < day)) {
      age -= 1;
    }
    return age < 0 ? 0 : age;
  }

  function extractErrorDetail(res, fallback) {
    if (!res || !res.data) return fallback;
    if (res.data.detail) return String(res.data.detail);
    if (Array.isArray(res.data.errors) && res.data.errors.length) {
      var msgs = res.data.errors[0].messages;
      if (Array.isArray(msgs) && msgs.length) return String(msgs[0]);
    }
    if (res.data.message) return String(res.data.message);
    return fallback;
  }

  function extractFieldErrors(res) {
    var map = {};
    if (res && res.data && Array.isArray(res.data.errors)) {
      res.data.errors.forEach(function (fe) {
        if (
          fe &&
          fe.field &&
          Array.isArray(fe.messages) &&
          fe.messages.length
        ) {
          map[fe.field] = String(fe.messages[0]);
        }
      });
    }
    return map;
  }

  function parseHash() {
    var raw = window.location.hash || "#/users/";
    if (raw.charAt(0) === "#") raw = raw.slice(1);
    if (!raw) raw = "/users/";
    var qIdx = raw.indexOf("?");
    var path = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
    var queryStr = qIdx >= 0 ? raw.slice(qIdx + 1) : "";
    if (path.charAt(0) !== "/") path = "/" + path;
    return { path: path, params: new URLSearchParams(queryStr) };
  }

  function navigate(hashUrl) {
    if (window.location.hash === hashUrl) {
      route();
    } else {
      window.location.hash = hashUrl;
    }
  }

  function renderLogin(nextTarget, prefillEmail, formError) {
    state.currentUser = null;
    renderHeaderNav();
    setTitle("Sign in");
    setBreadcrumbs("");
    renderFlashes();

    contentEl.innerHTML =
      '<div style="max-width: 400px; margin: 48px auto;">' +
      '  <div class="card">' +
      '    <div class="card-header">Admin Sign In</div>' +
      '    <div class="card-body">' +
      (formError
        ? '      <ul class="errorlist" style="margin-bottom: 12px;"><li>' +
          esc(formError) +
          "</li></ul>"
        : "") +
      '      <form id="panel-login-form" novalidate>' +
      '        <div class="field">' +
      '          <label for="id_email">Email</label>' +
      '          <input id="id_email" type="email" name="email" value="' +
      esc(prefillEmail || "") +
      '" placeholder="admin@example.com" autocomplete="email" required />' +
      "        </div>" +
      '        <div class="field">' +
      '          <label for="id_password">Password</label>' +
      '          <input id="id_password" type="password" name="password" autocomplete="current-password" required />' +
      "        </div>" +
      '        <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 6px;">Sign in</button>' +
      "      </form>" +
      "    </div>" +
      "  </div>" +
      "</div>";

    var form = document.getElementById("panel-login-form");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var email = (document.getElementById("id_email").value || "").trim();
      var password = document.getElementById("id_password").value || "";
      if (!email || !password) {
        renderLogin(nextTarget, email, "Invalid email or password.");
        return;
      }
      var res = await rawFetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: password }),
      });
      if (!res.ok || !res.data || !res.data.access) {
        renderLogin(nextTarget, email, "Invalid email or password.");
        return;
      }
      saveTokens(res.data.access, res.data.refresh || "");
      var dest =
        nextTarget &&
        nextTarget.startsWith("#/") &&
        !nextTarget.startsWith("#/login")
          ? nextTarget
          : "#/users/";
      navigate(dest);
    });
  }

  function renderForbidden(user) {
    state.currentUser = null;
    renderHeaderNav();
    setTitle("Access denied");
    setBreadcrumbs("");
    renderFlashes();

    contentEl.innerHTML =
      '<div style="max-width: 520px; margin: 48px auto;">' +
      '  <div class="card">' +
      '    <div class="card-header">Restricted access</div>' +
      '    <div class="card-body">' +
      '      <p style="margin-top: 0;">' +
      "        Your account (<strong>" +
      esc(user ? user.email : "") +
      "</strong>) does not have staff or superuser permissions to access this panel." +
      "      </p>" +
      '      <div class="actions-row">' +
      '        <button type="button" id="forbidden-logout-btn" class="btn btn-primary">Sign out and use another account</button>' +
      '        <a href="/api/v1/docs" class="btn btn-secondary">Go to API Docs</a>' +
      "      </div>" +
      "    </div>" +
      "  </div>" +
      "</div>";

    document
      .getElementById("forbidden-logout-btn")
      .addEventListener("click", function () {
        doLogout();
      });
  }

  function buildListHash(q, isActive, isStaff, isSuperuser, page) {
    var p = new URLSearchParams();
    p.set("q", q || "");
    p.set("is_active", isActive || "");
    p.set("is_staff", isStaff || "");
    p.set("is_superuser", isSuperuser || "");
    p.set("page", String(page || 1));
    return "#/users/?" + p.toString();
  }

  async function renderUserList(params) {
    renderHeaderNav();
    setTitle("Users");
    setBreadcrumbs(
      '<div class="panel-breadcrumbs"><a href="#/users/">Home</a> › Users</div>',
    );
    renderFlashes();

    var q = (params.get("q") || "").trim();
    var isActive = params.get("is_active") || "";
    var isStaff = params.get("is_staff") || "";
    var isSuperuser = params.get("is_superuser") || "";
    var page = parseInt(params.get("page") || "1", 10);
    if (isNaN(page) || page < 1) page = 1;

    var buildQuery = function (pg) {
      var qp = new URLSearchParams();
      if (q) qp.set("q", q);
      if (isActive === "true" || isActive === "false")
        qp.set("is_active", isActive);
      if (isStaff === "true" || isStaff === "false")
        qp.set("is_staff", isStaff);
      if (isSuperuser === "true" || isSuperuser === "false")
        qp.set("is_superuser", isSuperuser);
      qp.set("limit", String(PAGE_SIZE));
      qp.set("offset", String((pg - 1) * PAGE_SIZE));
      return qp.toString();
    };

    var res = await apiFetch("/api/v1/admin/users?" + buildQuery(page));
    if (res.status === 401) {
      navigate("#/login/");
      return;
    }
    if (res.status === 403) {
      renderForbidden(state.currentUser);
      return;
    }
    if (!res.ok || !res.data) {
      contentEl.innerHTML =
        '<div class="card"><div class="card-body">Failed to load users.</div></div>';
      return;
    }

    var total = Number(res.data.total || 0);
    var totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    var items = res.data.items || [];
    if (page > totalPages) {
      page = totalPages;
      res = await apiFetch("/api/v1/admin/users?" + buildQuery(page));
      if (res.ok && res.data) {
        total = Number(res.data.total || 0);
        items = res.data.items || [];
      }
    }

    var rowsHtml = "";
    if (items.length) {
      rowsHtml = items
        .map(function (u) {
          var age = calculateAge(u.birth_date);
          var lastLogin = formatDateTime(u.last_login);
          var activeSessions = Number(u.active_sessions || 0);
          return (
            "<tr>" +
            '<td><a href="#/users/' +
            esc(u.id) +
            '/"><strong>' +
            esc(u.email) +
            "</strong></a></td>" +
            "<td>" +
            esc(u.name) +
            "</td>" +
            "<td>" +
            (age !== null
              ? esc(age) + " yrs"
              : '<span style="color: var(--dj-muted);">—</span>') +
            "</td>" +
            "<td>" +
            (activeSessions > 0
              ? '<span class="badge badge-info">' +
                esc(activeSessions) +
                " active</span>"
              : '<span class="badge badge-muted">0</span>') +
            "</td>" +
            "<td>" +
            (u.is_active
              ? '<span class="badge badge-success">Active</span>'
              : '<span class="badge badge-danger">Inactive</span>') +
            "</td>" +
            "<td>" +
            (u.is_superuser
              ? '<span class="badge badge-warning">Superuser</span>'
              : u.is_staff
                ? '<span class="badge badge-info">Staff</span>'
                : '<span class="badge badge-muted">User</span>') +
            "</td>" +
            "<td>" +
            (lastLogin
              ? esc(lastLogin)
              : '<span style="color: var(--dj-muted);">Never</span>') +
            "</td>" +
            '<td><a href="#/users/' +
            esc(u.id) +
            '/" class="btn btn-secondary btn-sm">Manage</a></td>' +
            "</tr>"
          );
        })
        .join("");
    } else {
      rowsHtml =
        '<tr><td colspan="8" style="text-align: center; padding: 28px; color: var(--dj-muted);">' +
        "No users found matching the current filters." +
        "</td></tr>";
    }

    var paginationHtml = "";
    if (totalPages > 1) {
      paginationHtml =
        '<div class="pagination">' +
        "<span>Page " +
        esc(page) +
        " of " +
        esc(totalPages) +
        "</span>" +
        '<div class="pagination-links">' +
        (page > 1
          ? '<a class="btn btn-secondary btn-sm" href="' +
            esc(buildListHash(q, isActive, isStaff, isSuperuser, page - 1)) +
            '">Previous</a>'
          : "") +
        (page < totalPages
          ? '<a class="btn btn-secondary btn-sm" href="' +
            esc(buildListHash(q, isActive, isStaff, isSuperuser, page + 1)) +
            '">Next</a>'
          : "") +
        "</div>" +
        "</div>";
    }

    contentEl.innerHTML =
      '<div class="page-header">' +
      "  <div>" +
      '    <h1 class="page-title">Users</h1>' +
      '    <p class="page-subtitle">' +
      esc(total) +
      " user(s) found</p>" +
      "  </div>" +
      '  <a href="#/users/new/" class="btn btn-primary">+ New user</a>' +
      "</div>" +
      '<div class="card">' +
      '  <div class="card-header">Search and filters</div>' +
      '  <div class="card-body">' +
      '    <form id="panel-filter-form" class="filter-form">' +
      '      <div class="field" style="margin-bottom: 0;">' +
      '        <label for="id_q">Search (email or name)</label>' +
      '        <input id="id_q" type="text" name="q" value="' +
      esc(q) +
      '" placeholder="e.g. alice@..." />' +
      "      </div>" +
      '      <div class="field" style="margin-bottom: 0;">' +
      '        <label for="id_is_active">Account status</label>' +
      '        <select id="id_is_active" name="is_active">' +
      '          <option value="">All</option>' +
      '          <option value="true"' +
      (isActive === "true" ? " selected" : "") +
      ">Active</option>" +
      '          <option value="false"' +
      (isActive === "false" ? " selected" : "") +
      ">Inactive</option>" +
      "        </select>" +
      "      </div>" +
      '      <div class="field" style="margin-bottom: 0;">' +
      '        <label for="id_is_staff">Staff</label>' +
      '        <select id="id_is_staff" name="is_staff">' +
      '          <option value="">All</option>' +
      '          <option value="true"' +
      (isStaff === "true" ? " selected" : "") +
      ">Yes</option>" +
      '          <option value="false"' +
      (isStaff === "false" ? " selected" : "") +
      ">No</option>" +
      "        </select>" +
      "      </div>" +
      '      <div class="field" style="margin-bottom: 0;">' +
      '        <label for="id_is_superuser">Superuser</label>' +
      '        <select id="id_is_superuser" name="is_superuser">' +
      '          <option value="">All</option>' +
      '          <option value="true"' +
      (isSuperuser === "true" ? " selected" : "") +
      ">Yes</option>" +
      '          <option value="false"' +
      (isSuperuser === "false" ? " selected" : "") +
      ">No</option>" +
      "        </select>" +
      "      </div>" +
      '      <div class="actions-row">' +
      '        <button type="submit" class="btn btn-primary">Filter</button>' +
      '        <a href="#/users/" class="btn btn-secondary">Clear</a>' +
      "      </div>" +
      "    </form>" +
      "  </div>" +
      "</div>" +
      '<div class="card">' +
      '  <div class="table-wrap">' +
      "    <table>" +
      "      <thead>" +
      "        <tr>" +
      "          <th>Email</th><th>Name</th><th>Age</th><th>JWT Sessions</th>" +
      "          <th>Status</th><th>Permissions</th><th>Last login</th><th>Actions</th>" +
      "        </tr>" +
      "      </thead>" +
      "      <tbody>" +
      rowsHtml +
      "</tbody>" +
      "    </table>" +
      "  </div>" +
      paginationHtml +
      "</div>";

    document
      .getElementById("panel-filter-form")
      .addEventListener("submit", function (e) {
        e.preventDefault();
        var nextQ = document.getElementById("id_q").value || "";
        var nextActive = document.getElementById("id_is_active").value || "";
        var nextStaff = document.getElementById("id_is_staff").value || "";
        var nextSuper = document.getElementById("id_is_superuser").value || "";
        navigate(buildListHash(nextQ, nextActive, nextStaff, nextSuper, 1));
      });
  }

  function renderUserCreate(values, errors, formError) {
    values = values || {};
    errors = errors || {};
    renderHeaderNav();
    setTitle("New user");
    setBreadcrumbs(
      '<div class="panel-breadcrumbs"><a href="#/users/">Home</a> › <a href="#/users/">Users</a> › New user</div>',
    );
    renderFlashes();

    var errHtml = function (key) {
      return errors[key]
        ? '<ul class="errorlist"><li>' + esc(errors[key]) + "</li></ul>"
        : "";
    };

    contentEl.innerHTML =
      '<div class="page-header">' +
      "  <div>" +
      '    <h1 class="page-title">New user</h1>' +
      '    <p class="page-subtitle">Create a new account directly from the admin panel</p>' +
      "  </div>" +
      '  <a href="#/users/" class="btn btn-secondary">Back</a>' +
      "</div>" +
      '<div class="card">' +
      '  <div class="card-header">Account details</div>' +
      '  <div class="card-body">' +
      (formError
        ? '    <ul class="errorlist" style="margin-bottom: 12px;"><li>' +
          esc(formError) +
          "</li></ul>"
        : "") +
      '    <form id="panel-create-form" novalidate>' +
      '      <div class="form-grid">' +
      '        <div class="field">' +
      '          <label for="id_email">Email</label>' +
      '          <input id="id_email" type="email" name="email" value="' +
      esc(values.email || "") +
      '" required />' +
      errHtml("email") +
      "        </div>" +
      '        <div class="field">' +
      '          <label for="id_name">Name</label>' +
      '          <input id="id_name" type="text" name="name" value="' +
      esc(values.name || "") +
      '" required />' +
      errHtml("name") +
      "        </div>" +
      '        <div class="field">' +
      '          <label for="id_birth_date">Birth date</label>' +
      '          <input id="id_birth_date" type="date" name="birth_date" value="' +
      esc(values.birth_date || "") +
      '" />' +
      errHtml("birth_date") +
      "        </div>" +
      '        <div class="field">' +
      '          <label for="id_password1">Password</label>' +
      '          <input id="id_password1" type="password" name="password1" autocomplete="new-password" required />' +
      errHtml("password1") +
      '          <span class="helptext">Minimum 6 characters; cannot be entirely numeric or common.</span>' +
      "        </div>" +
      '        <div class="field">' +
      '          <label for="id_password2">Confirm password</label>' +
      '          <input id="id_password2" type="password" name="password2" autocomplete="new-password" required />' +
      errHtml("password2") +
      "        </div>" +
      "      </div>" +
      '      <div class="actions-row" style="margin-top: 8px;">' +
      '        <button type="submit" class="btn btn-primary">Create user</button>' +
      '        <a href="#/users/" class="btn btn-secondary">Cancel</a>' +
      "      </div>" +
      "    </form>" +
      "  </div>" +
      "</div>";

    document
      .getElementById("panel-create-form")
      .addEventListener("submit", async function (e) {
        e.preventDefault();
        var email = (document.getElementById("id_email").value || "").trim();
        var name = (document.getElementById("id_name").value || "").trim();
        var birthDate = (
          document.getElementById("id_birth_date").value || ""
        ).trim();
        var pass1 = document.getElementById("id_password1").value || "";
        var pass2 = document.getElementById("id_password2").value || "";
        var nextVals = { email: email, name: name, birth_date: birthDate };
        var errs = {};

        if (!email || email.indexOf("@") < 1) {
          errs.email = "Provide a valid email address.";
        }
        if (!name || name.length < 2) {
          errs.name = "Name must be at least 2 characters.";
        }
        if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
          errs.birth_date = "Provide a valid date (YYYY-MM-DD).";
        }
        if (!pass1 || pass1.length < 6) {
          errs.password1 =
            "Minimum 6 characters; cannot be entirely numeric or common.";
        }
        if (pass1 !== pass2) {
          errs.password2 = "Passwords do not match.";
        }
        if (Object.keys(errs).length) {
          renderUserCreate(nextVals, errs, "");
          return;
        }

        var payload = { email: email, name: name, password: pass1 };
        if (birthDate) payload.birth_date = birthDate;

        var res = await rawFetch("/api/v1/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          var apiErrs = extractFieldErrors(res);
          var msg = extractErrorDetail(res, "Failed to create user.");
          if (res.status === 409) {
            apiErrs.email = "A user with this email already exists.";
            msg = "";
          } else if (
            (res.data && res.data.code === "WEAK_PASSWORD") ||
            (res.data &&
              res.data.code === "VALIDATION_ERROR" &&
              msg.toLowerCase().indexOf("password") >= 0)
          ) {
            apiErrs.password1 = msg;
            msg = "";
          } else if (
            res.data &&
            res.data.code === "VALIDATION_ERROR" &&
            msg.indexOf("birth_date") >= 0
          ) {
            apiErrs.birth_date = "Provide a valid date (YYYY-MM-DD).";
            msg = "";
          } else if (apiErrs.password) {
            apiErrs.password1 = apiErrs.password;
            delete apiErrs.password;
          }
          renderUserCreate(
            nextVals,
            apiErrs,
            Object.keys(apiErrs).length ? "" : msg,
          );
          return;
        }
        var created = res.data && res.data.user;
        addFlash(
          "success",
          "User " +
            (created ? created.email : email) +
            " created successfully.",
        );
        if (created && created.id) {
          navigate("#/users/" + encodeURIComponent(created.id) + "/");
        } else {
          navigate("#/users/");
        }
      });
  }

  async function renderUserDetail(userId, formOverrides, errs) {
    renderHeaderNav();
    var userRes = await apiFetch(
      "/api/v1/admin/users/" + encodeURIComponent(userId),
    );
    if (userRes.status === 401) {
      navigate("#/login/");
      return;
    }
    if (userRes.status === 403) {
      renderForbidden(state.currentUser);
      return;
    }
    if (userRes.status === 404 || !userRes.ok || !userRes.data) {
      setTitle("User not found");
      setBreadcrumbs(
        '<div class="panel-breadcrumbs"><a href="#/users/">Home</a> › <a href="#/users/">Users</a></div>',
      );
      renderFlashes();
      contentEl.innerHTML =
        '<div class="card"><div class="card-body">User not found.</div></div>';
      return;
    }

    var target = userRes.data;
    var actRes = await apiFetch(
      "/api/v1/admin/users/" + encodeURIComponent(userId) + "/activity",
    );
    var tokens =
      actRes.ok && actRes.data && Array.isArray(actRes.data.tokens)
        ? actRes.data.tokens
        : [];
    var otps =
      actRes.ok && actRes.data && Array.isArray(actRes.data.otps)
        ? actRes.data.otps
        : [];

    var formName = formOverrides ? formOverrides.name : target.name;
    var formBirth = formOverrides
      ? formOverrides.birth_date
      : target.birth_date || "";
    var formActive = formOverrides
      ? formOverrides.is_active
      : Boolean(target.is_active);
    var formStaff = formOverrides
      ? formOverrides.is_staff
      : Boolean(target.is_staff);
    var formSuper = formOverrides
      ? formOverrides.is_superuser
      : Boolean(target.is_superuser);
    errs = errs || {};

    var age = calculateAge(target.birth_date);
    var lastLogin = formatDateTime(target.last_login);
    var isSelf = state.currentUser && state.currentUser.id === target.id;

    setTitle(target.email);
    setBreadcrumbs(
      '<div class="panel-breadcrumbs"><a href="#/users/">Home</a> › <a href="#/users/">Users</a> › ' +
        esc(target.email) +
        "</div>",
    );
    renderFlashes();

    var tokenRowsHtml = tokens.length
      ? tokens
          .map(function (t) {
            var badge = t.is_revoked
              ? '<span class="badge badge-danger">Revoked</span>'
              : t.is_expired
                ? '<span class="badge badge-muted">Expired</span>'
                : '<span class="badge badge-success">Active</span>';
            return (
              "<tr>" +
              "<td><code>" +
              esc(t.jti) +
              "</code></td>" +
              "<td>" +
              esc(formatDateTime(t.created_at)) +
              "</td>" +
              "<td>" +
              esc(formatDateTime(t.expires_at)) +
              "</td>" +
              "<td>" +
              badge +
              "</td>" +
              "</tr>"
            );
          })
          .join("")
      : '<tr><td colspan="4" style="text-align: center; color: var(--dj-muted); padding: 20px;">No JWT sessions recorded for this user.</td></tr>';

    var otpRowsHtml = otps.length
      ? otps
          .map(function (otp) {
            var badge =
              otp.status === "Active"
                ? '<span class="badge badge-success">Active</span>'
                : otp.status === "Used"
                  ? '<span class="badge badge-muted">Used</span>'
                  : otp.status === "Locked"
                    ? '<span class="badge badge-danger">Locked</span>'
                    : '<span class="badge badge-muted">Expired</span>';
            return (
              "<tr>" +
              "<td>" +
              esc(formatDateTime(otp.created_at)) +
              "</td>" +
              "<td>" +
              esc(formatDateTime(otp.expires_at)) +
              "</td>" +
              "<td>" +
              esc(otp.attempts) +
              " / " +
              esc(otp.max_attempts) +
              "</td>" +
              "<td>" +
              badge +
              "</td>" +
              "</tr>"
            );
          })
          .join("")
      : '<tr><td colspan="4" style="text-align: center; color: var(--dj-muted); padding: 20px;">No OTP codes generated for this user.</td></tr>';

    var errHtml = function (key) {
      return errs[key]
        ? '<ul class="errorlist"><li>' + esc(errs[key]) + "</li></ul>"
        : "";
    };

    var dangerBody = isSelf
      ? '<p style="margin: 0; color: var(--dj-muted); font-size: 13px;">You cannot delete or remove privileges from your own signed-in account.</p>'
      : '<p style="margin-top: 0; color: var(--dj-muted); font-size: 13px;">Deleting permanently removes this user account from the database.</p>' +
        '<button type="button" id="detail-delete-btn" class="btn btn-danger" style="width: 100%;">Delete user</button>';

    contentEl.innerHTML =
      '<div class="page-header">' +
      "  <div>" +
      '    <h1 class="page-title">' +
      esc(target.name) +
      "</h1>" +
      '    <p class="page-subtitle">' +
      esc(target.email) +
      " · ID: " +
      esc(target.id) +
      "</p>" +
      "  </div>" +
      '  <a href="#/users/" class="btn btn-secondary">Back to list</a>' +
      "</div>" +
      '<div class="stats-row">' +
      '  <div class="stat-box"><div class="stat-label">Age</div><div class="stat-value">' +
      (age !== null ? esc(age) + " yrs" : "—") +
      "</div></div>" +
      '  <div class="stat-box"><div class="stat-label">Active sessions</div><div class="stat-value">' +
      esc(target.active_sessions || 0) +
      "</div></div>" +
      '  <div class="stat-box"><div class="stat-label">Last login</div><div class="stat-value" style="font-size: 14px; margin-top: 6px;">' +
      (lastLogin ? esc(lastLogin) : "Never") +
      "</div></div>" +
      "</div>" +
      '<div class="detail-layout">' +
      "  <div>" +
      '    <div class="card">' +
      '      <div class="card-header">Profile and permissions</div>' +
      '      <div class="card-body">' +
      '        <form id="detail-update-form" novalidate>' +
      '          <div class="form-grid">' +
      '            <div class="field">' +
      '              <label for="id_name">Name</label>' +
      '              <input id="id_name" type="text" name="name" value="' +
      esc(formName) +
      '" required />' +
      errHtml("name") +
      "            </div>" +
      '            <div class="field">' +
      '              <label for="id_birth_date">Birth date</label>' +
      '              <input id="id_birth_date" type="date" name="birth_date" value="' +
      esc(formBirth) +
      '" />' +
      errHtml("birth_date") +
      "            </div>" +
      "          </div>" +
      '          <div class="field-checkbox">' +
      '            <input id="id_is_active" type="checkbox" name="is_active"' +
      (formActive ? " checked" : "") +
      " />" +
      '            <label for="id_is_active">Active account</label>' +
      "          </div>" +
      '          <div class="field-checkbox">' +
      '            <input id="id_is_staff" type="checkbox" name="is_staff"' +
      (formStaff ? " checked" : "") +
      " />" +
      '            <label for="id_is_staff">Staff access</label>' +
      "          </div>" +
      '          <div class="field-checkbox">' +
      '            <input id="id_is_superuser" type="checkbox" name="is_superuser"' +
      (formSuper ? " checked" : "") +
      " />" +
      '            <label for="id_is_superuser">Superuser</label>' +
      "          </div>" +
      '          <div class="actions-row" style="margin-top: 12px;">' +
      '            <button type="submit" class="btn btn-primary">Save changes</button>' +
      '            <button type="button" id="detail-discard-btn" class="btn btn-secondary">Discard</button>' +
      "          </div>" +
      "        </form>" +
      "      </div>" +
      "    </div>" +
      '    <div class="card">' +
      '      <div class="card-header">' +
      "        <span>JWT Sessions (" +
      esc(tokens.length) +
      ")</span>" +
      '        <button type="button" id="detail-revoke-btn" class="btn btn-secondary btn-sm">Revoke all sessions</button>' +
      "      </div>" +
      '      <div class="table-wrap"><table><thead><tr><th>JTI</th><th>Created at</th><th>Expires at</th><th>Status</th></tr></thead><tbody>' +
      tokenRowsHtml +
      "</tbody></table></div>" +
      "    </div>" +
      '    <div class="card">' +
      '      <div class="card-header">' +
      "        <span>Recovery codes (OTP) (" +
      esc(otps.length) +
      ")</span>" +
      '        <button type="button" id="detail-otp-btn" class="btn btn-secondary btn-sm">Send OTP code</button>' +
      "      </div>" +
      '      <div class="table-wrap"><table><thead><tr><th>Created at</th><th>Expires at</th><th>Attempts</th><th>Status</th></tr></thead><tbody>' +
      otpRowsHtml +
      "</tbody></table></div>" +
      "    </div>" +
      "  </div>" +
      "  <div>" +
      '    <div class="card">' +
      '      <div class="card-header">Reset password</div>' +
      '      <div class="card-body">' +
      '        <form id="detail-reset-form">' +
      '          <div class="field">' +
      '            <label for="id_new_password">New password</label>' +
      '            <input id="id_new_password" type="password" name="new_password" autocomplete="new-password" required />' +
      "          </div>" +
      '          <div class="field-checkbox">' +
      '            <input id="id_revoke_sessions" type="checkbox" name="revoke_sessions" checked />' +
      '            <label for="id_revoke_sessions">Revoke all active JWT sessions</label>' +
      "          </div>" +
      '          <button type="submit" class="btn btn-primary" style="width: 100%;">Reset password</button>' +
      "        </form>" +
      "      </div>" +
      "    </div>" +
      '    <div class="card">' +
      '      <div class="card-header">Danger zone</div>' +
      '      <div class="card-body">' +
      dangerBody +
      "</div>" +
      "    </div>" +
      "  </div>" +
      "</div>";

    document
      .getElementById("detail-discard-btn")
      .addEventListener("click", function () {
        renderUserDetail(userId, null, null);
      });

    document
      .getElementById("detail-update-form")
      .addEventListener("submit", async function (e) {
        e.preventDefault();
        var name = (document.getElementById("id_name").value || "").trim();
        var birthDate = (
          document.getElementById("id_birth_date").value || ""
        ).trim();
        var isActive = document.getElementById("id_is_active").checked;
        var isStaff = document.getElementById("id_is_staff").checked;
        var isSuper = document.getElementById("id_is_superuser").checked;
        var nextOverrides = {
          name: name,
          birth_date: birthDate,
          is_active: isActive,
          is_staff: isStaff,
          is_superuser: isSuper,
        };
        var localErrs = {};
        if (!name || name.length < 2) {
          localErrs.name = "Name must be at least 2 characters.";
        }
        if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
          localErrs.birth_date = "Provide a valid date (YYYY-MM-DD).";
        }
        if (Object.keys(localErrs).length) {
          renderUserDetail(userId, nextOverrides, localErrs);
          return;
        }
        var isActorStaff = Boolean(
          state.currentUser && state.currentUser.is_staff,
        );
        var isActorSuper = Boolean(
          state.currentUser && state.currentUser.is_superuser,
        );
        if (
          isSelf &&
          (!isActive || (isActorStaff && !isStaff) || (isActorSuper && !isSuper))
        ) {
          addFlash("error", "You cannot remove your own admin access.");
          renderUserDetail(userId, null, null);
          return;
        }
        var patchPayload = {
          name: name,
          birth_date: birthDate ? birthDate : null,
          is_active: isActive,
          is_staff: isStaff,
        };
        if (isActorSuper || isSuper !== Boolean(target.is_superuser)) {
          patchPayload.is_superuser = isSuper;
        }
        var res = await apiFetch(
          "/api/v1/admin/users/" + encodeURIComponent(userId),
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patchPayload),
          },
        );
        if (!res.ok) {
          var apiErrs = extractFieldErrors(res);
          var msg = extractErrorDetail(res, "Failed to update user.");
          if (res.data && res.data.code === "SELF_MODIFICATION_NOT_ALLOWED") {
            addFlash("error", "You cannot remove your own admin access.");
            renderUserDetail(userId, null, null);
            return;
          }
          if (
            res.data &&
            res.data.code === "VALIDATION_ERROR" &&
            msg.indexOf("birth_date") >= 0
          ) {
            apiErrs.birth_date = "Provide a valid date (YYYY-MM-DD).";
          }
          if (Object.keys(apiErrs).length) {
            renderUserDetail(userId, nextOverrides, apiErrs);
            return;
          }
          addFlash("error", msg);
          renderUserDetail(userId, null, null);
          return;
        }
        if (!isActive) {
          addFlash(
            "warning",
            "User updated and deactivated (JWT sessions revoked).",
          );
        } else {
          addFlash("success", "User details updated successfully.");
        }
        renderUserDetail(userId, null, null);
      });

    document
      .getElementById("detail-revoke-btn")
      .addEventListener("click", async function () {
        var res = await apiFetch(
          "/api/v1/admin/users/" +
            encodeURIComponent(userId) +
            "/revoke-sessions",
          {
            method: "POST",
          },
        );
        if (!res.ok) {
          addFlash(
            "error",
            extractErrorDetail(res, "Failed to revoke sessions."),
          );
        } else {
          var count =
            res.data && res.data.revoked_count != null
              ? res.data.revoked_count
              : 0;
          addFlash("success", count + " JWT session(s) revoked.");
        }
        renderUserDetail(userId, null, null);
      });

    document
      .getElementById("detail-otp-btn")
      .addEventListener("click", async function () {
        if (!target.is_active) {
          addFlash(
            "error",
            "Inactive users cannot receive a password recovery OTP.",
          );
          renderUserDetail(userId, null, null);
          return;
        }
        var res = await rawFetch("/api/v1/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: target.email }),
        });
        if (!res.ok) {
          addFlash(
            "error",
            extractErrorDetail(res, "Failed to send OTP code."),
          );
        } else {
          addFlash("success", "OTP code sent to " + target.email + ".");
        }
        renderUserDetail(userId, null, null);
      });

    document
      .getElementById("detail-reset-form")
      .addEventListener("submit", async function (e) {
        e.preventDefault();
        var newPass = document.getElementById("id_new_password").value || "";
        var revoke = document.getElementById("id_revoke_sessions").checked;
        if (!newPass || newPass.length < 6) {
          addFlash(
            "error",
            "Minimum 6 characters; cannot be entirely numeric or common.",
          );
          renderUserDetail(userId, null, null);
          return;
        }
        var activeBefore = Number(target.active_sessions || 0);
        var res = await apiFetch(
          "/api/v1/admin/users/" +
            encodeURIComponent(userId) +
            "/reset-password",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              new_password: newPass,
              revoke_sessions: revoke,
            }),
          },
        );
        if (!res.ok) {
          addFlash(
            "error",
            extractErrorDetail(res, "Failed to reset password."),
          );
        } else if (revoke) {
          addFlash(
            "success",
            "Password reset successfully (" +
              activeBefore +
              " session(s) revoked).",
          );
        } else {
          addFlash("success", "Password reset successfully.");
        }
        renderUserDetail(userId, null, null);
      });

    var delBtn = document.getElementById("detail-delete-btn");
    if (delBtn) {
      delBtn.addEventListener("click", async function () {
        if (!window.confirm("Are you sure you want to delete this user?")) {
          return;
        }
        var res = await apiFetch(
          "/api/v1/admin/users/" + encodeURIComponent(userId),
          {
            method: "DELETE",
          },
        );
        if (!res.ok) {
          addFlash("error", extractErrorDetail(res, "Failed to delete user."));
          renderUserDetail(userId, null, null);
          return;
        }
        addFlash("success", "User " + target.email + " deleted successfully.");
        navigate("#/users/");
      });
    }
  }

  async function route() {
    var parsed = parseHash();
    var path = parsed.path;

    if (path === "/login" || path === "/login/") {
      var sessionStatus = await ensureAdminSession();
      if (sessionStatus === "ok") {
        navigate("#/users/");
        return;
      }
      if (sessionStatus === "forbidden") {
        renderForbidden(state.forbiddenUser);
        return;
      }
      renderLogin(parsed.params.get("next") || "", "", "");
      return;
    }

    var authStatus = await ensureAdminSession();
    if (authStatus === "unauthenticated") {
      var nextHash =
        "#" +
        path +
        (parsed.params.toString() ? "?" + parsed.params.toString() : "");
      renderLogin(nextHash, "", "");
      return;
    }
    if (authStatus === "forbidden") {
      renderForbidden(state.forbiddenUser);
      return;
    }

    if (path === "/" || path === "/users" || path === "/users/") {
      await renderUserList(parsed.params);
      return;
    }
    if (path === "/users/new" || path === "/users/new/") {
      renderUserCreate({}, {}, "");
      return;
    }

    var m = path.match(/^\/users\/([^/]+)\/?$/);
    if (m) {
      await renderUserDetail(decodeURIComponent(m[1]), null, null);
      return;
    }

    await renderUserList(parsed.params);
  }

  initThemeToggle();
  window.addEventListener("hashchange", route);
  route();
})();
