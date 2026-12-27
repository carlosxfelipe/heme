(function () {
  "use strict";

  var themeBtn = document.getElementById("panel-theme-toggle");
  var messagesEl = document.getElementById("todos-messages");
  var countEl = document.getElementById("todos-count");
  var tbodyEl = document.getElementById("todos-tbody");
  var createTitleErr = document.getElementById("create-title-err");

  var state = {
    done: "",
    priority: "",
    editingId: null,
  };

  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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

  function showFlash(level, text) {
    if (!text) {
      messagesEl.hidden = true;
      messagesEl.innerHTML = "";
      return;
    }
    messagesEl.innerHTML =
      '<li class="message ' + esc(level) + '">' + esc(text) + "</li>";
    messagesEl.hidden = false;
  }

  function extractError(data, fallback) {
    if (!data) return fallback;
    if (
      Array.isArray(data.errors) &&
      data.errors.length &&
      Array.isArray(data.errors[0].messages) &&
      data.errors[0].messages.length
    ) {
      return String(data.errors[0].messages[0]);
    }
    if (data.detail) return String(data.detail);
    if (data.message) return String(data.message);
    return fallback;
  }

  async function apiJson(path, options) {
    var opts = Object.assign({ headers: {} }, options || {});
    var resp = await fetch(path, opts);
    var text = await resp.text();
    var data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = null;
    }
    return { status: resp.status, ok: resp.ok, data: data };
  }

  function priorityBadge(p) {
    if (p === "High") return '<span class="badge badge-warning">High</span>';
    if (p === "Normal") return '<span class="badge badge-info">Normal</span>';
    return '<span class="badge badge-muted">Low</span>';
  }

  async function loadTodos() {
    var qp = new URLSearchParams();
    if (state.done === "true" || state.done === "false")
      qp.set("done", state.done);
    if (state.priority) qp.set("priority", state.priority);
    var url = "/todos" + (qp.toString() ? "?" + qp.toString() : "");

    var res = await apiJson(url);
    if (!res.ok || !Array.isArray(res.data)) {
      countEl.textContent = "Failed to load todos";
      return;
    }

    var items = res.data;
    countEl.textContent = items.length + " todo(s) found";

    if (!items.length) {
      tbodyEl.innerHTML =
        '<tr><td colspan="5" style="text-align: center; padding: 28px; color: var(--dj-muted);">' +
        "No todos found matching the current filters." +
        "</td></tr>";
      return;
    }

    tbodyEl.innerHTML = items
      .map(function (item) {
        if (state.editingId === item.id) {
          return (
            '<tr data-id="' +
            esc(item.id) +
            '">' +
            "<td><code>#" +
            esc(item.id) +
            "</code></td>" +
            '<td><input type="text" class="edit-title" value="' +
            esc(item.title) +
            '" /></td>' +
            '<td><select class="edit-priority">' +
            '<option value="Low"' +
            (item.priority === "Low" ? " selected" : "") +
            ">Low</option>" +
            '<option value="Normal"' +
            (item.priority === "Normal" ? " selected" : "") +
            ">Normal</option>" +
            '<option value="High"' +
            (item.priority === "High" ? " selected" : "") +
            ">High</option>" +
            "</select></td>" +
            "<td>" +
            (item.done
              ? '<span class="badge badge-success">Done</span>'
              : '<span class="badge badge-muted">Pending</span>') +
            "</td>" +
            '<td><div class="actions-row">' +
            '<button type="button" class="btn btn-primary btn-sm btn-save" data-done="' +
            (item.done ? "true" : "false") +
            '">Save</button>' +
            '<button type="button" class="btn btn-secondary btn-sm btn-cancel">Cancel</button>' +
            "</div></td>" +
            "</tr>"
          );
        }

        return (
          '<tr data-id="' +
          esc(item.id) +
          '">' +
          "<td><code>#" +
          esc(item.id) +
          "</code></td>" +
          '<td><span class="' +
          (item.done ? "todo-done-title" : "") +
          '">' +
          esc(item.title) +
          "</span></td>" +
          "<td>" +
          priorityBadge(item.priority) +
          "</td>" +
          "<td>" +
          (item.done
            ? '<span class="badge badge-success">Done</span>'
            : '<span class="badge badge-muted">Pending</span>') +
          "</td>" +
          '<td><div class="actions-row">' +
          '<button type="button" class="btn btn-secondary btn-sm btn-toggle" data-done="' +
          (item.done ? "true" : "false") +
          '">' +
          (item.done ? "Mark pending" : "Mark done") +
          "</button>" +
          '<button type="button" class="btn btn-secondary btn-sm btn-edit">Edit</button>' +
          '<button type="button" class="btn btn-danger btn-sm btn-delete">Delete</button>' +
          "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  tbodyEl.addEventListener("click", async function (e) {
    var row = e.target.closest("tr[data-id]");
    if (!row) return;
    var id = Number(row.getAttribute("data-id"));

    if (e.target.classList.contains("btn-toggle")) {
      var curDone = e.target.getAttribute("data-done") === "true";
      var res = await apiJson("/todos/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !curDone }),
      });
      if (!res.ok) {
        showFlash("error", extractError(res.data, "Failed to update todo."));
      } else {
        showFlash("success", "Todo #" + id + " updated.");
        await loadTodos();
      }
      return;
    }

    if (e.target.classList.contains("btn-edit")) {
      state.editingId = id;
      await loadTodos();
      return;
    }

    if (e.target.classList.contains("btn-cancel")) {
      state.editingId = null;
      await loadTodos();
      return;
    }

    if (e.target.classList.contains("btn-save")) {
      var title = (row.querySelector(".edit-title").value || "").trim();
      var priority = row.querySelector(".edit-priority").value;
      var done = e.target.getAttribute("data-done") === "true";
      var saveRes = await apiJson("/todos/" + id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title, priority: priority, done: done }),
      });
      if (!saveRes.ok) {
        showFlash("error", extractError(saveRes.data, "Failed to save todo."));
      } else {
        state.editingId = null;
        showFlash("success", "Todo #" + id + " saved.");
        await loadTodos();
      }
      return;
    }

    if (e.target.classList.contains("btn-delete")) {
      var delRes = await apiJson("/todos/" + id, { method: "DELETE" });
      if (!delRes.ok) {
        showFlash("error", extractError(delRes.data, "Failed to delete todo."));
      } else {
        showFlash("success", "Todo #" + id + " deleted.");
        await loadTodos();
      }
    }
  });

  document
    .getElementById("todo-create-form")
    .addEventListener("submit", async function (e) {
      e.preventDefault();
      createTitleErr.hidden = true;
      createTitleErr.innerHTML = "";
      var titleEl = document.getElementById("id_title");
      var title = (titleEl.value || "").trim();
      var priority = document.getElementById("id_priority").value;

      var res = await apiJson("/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title, priority: priority }),
      });
      if (!res.ok) {
        var msg = extractError(res.data, "Failed to create todo.");
        createTitleErr.innerHTML = "<li>" + esc(msg) + "</li>";
        createTitleErr.hidden = false;
        return;
      }
      titleEl.value = "";
      showFlash("success", "Todo #" + res.data.id + " created.");
      await loadTodos();
    });

  document
    .getElementById("todo-filter-form")
    .addEventListener("submit", async function (e) {
      e.preventDefault();
      state.done = document.getElementById("filter_done").value || "";
      state.priority = document.getElementById("filter_priority").value || "";
      await loadTodos();
    });

  document
    .getElementById("filter-clear-btn")
    .addEventListener("click", async function () {
      document.getElementById("filter_done").value = "";
      document.getElementById("filter_priority").value = "";
      state.done = "";
      state.priority = "";
      await loadTodos();
    });

  initThemeToggle();
  loadTodos();
})();
