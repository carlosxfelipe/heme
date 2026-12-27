(function () {
  "use strict";

  var themeBtn = document.getElementById("panel-theme-toggle");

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

  function formatResponseText(res, rawText) {
    var prefix = "HTTP " + res.status + "\n";
    var ct = res.headers.get("content-type") || "";
    if (ct.indexOf("application/json") >= 0) {
      try {
        return prefix + JSON.stringify(JSON.parse(rawText), null, 2);
      } catch (_) {}
    }
    return prefix + rawText;
  }

  function setStatusBadge(el, status) {
    if (!el) return;
    el.textContent = "HTTP " + status;
    el.className =
      "badge " +
      (status >= 200 && status < 300 ? "badge-success" : "badge-danger");
  }

  initThemeToggle();

  var outStream = document.getElementById("stream-out");
  var streamBadge = document.getElementById("stream-badge");

  document
    .getElementById("btn-sse-all")
    .addEventListener("click", async function () {
      var res = await fetch("/events");
      setStatusBadge(streamBadge, res.status);
      outStream.textContent = formatResponseText(res, await res.text());
    });

  document
    .getElementById("btn-sse")
    .addEventListener("click", async function () {
      var res = await fetch("/events", { headers: { "Last-Event-ID": "1" } });
      setStatusBadge(streamBadge, res.status);
      outStream.textContent = formatResponseText(res, await res.text());
    });

  document
    .getElementById("btn-ndjson")
    .addEventListener("click", async function () {
      var res = await fetch("/events.ndjson");
      setStatusBadge(streamBadge, res.status);
      outStream.textContent = formatResponseText(res, await res.text());
    });

  document
    .getElementById("publish-form")
    .addEventListener("submit", async function (e) {
      e.preventDefault();
      var topic = (document.getElementById("id_topic").value || "").trim();
      var payload = (document.getElementById("id_payload").value || "").trim();
      var res = await fetch("/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic, payload: payload }),
      });
      setStatusBadge(streamBadge, res.status);
      outStream.textContent = formatResponseText(res, await res.text());
    });

  var outUpload = document.getElementById("upload-out");
  var uploadBadge = document.getElementById("upload-badge");

  document
    .getElementById("upload-form")
    .addEventListener("submit", async function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var res = await fetch("/upload", { method: "POST", body: fd });
      setStatusBadge(uploadBadge, res.status);
      outUpload.textContent = formatResponseText(res, await res.text());
    });

  var outSess = document.getElementById("sess-out");
  var sessBadge = document.getElementById("sess-badge");

  document
    .getElementById("btn-sess")
    .addEventListener("click", async function () {
      var res = await fetch("/session");
      setStatusBadge(sessBadge, res.status);
      outSess.textContent = formatResponseText(res, await res.text());
    });

  document
    .getElementById("btn-login")
    .addEventListener("click", async function () {
      var nickname =
        (document.getElementById("id_nickname").value || "").trim() || "alice";
      var res = await fetch("/session/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: nickname }),
      });
      setStatusBadge(sessBadge, res.status);
      outSess.textContent = formatResponseText(res, await res.text());
    });

  document
    .getElementById("btn-logout")
    .addEventListener("click", async function () {
      var res = await fetch("/session/logout", { method: "POST" });
      setStatusBadge(sessBadge, res.status);
      outSess.textContent = formatResponseText(res, await res.text());
    });
})();
