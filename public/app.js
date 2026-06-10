let editingTaskId = null;
let editingStatus = null;
function parseTags(str) { return str.split(",").map(t => t.trim().toLowerCase()).filter(t => t.length > 0); }
async function api(method, path, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  if (!res.ok) { const err = await res.json().catch(() => ({ error: "Request failed" })); throw new Error(err.error || "Request failed"); }
  return res.json();
}
async function loadTasks() {
  const params = new URLSearchParams();
  const status = document.getElementById("filterStatus").value;
  const priority = document.getElementById("filterPriority").value;
  const tag = document.getElementById("filterTag").value;
  const search = document.getElementById("searchInput").value;
  const sort = document.getElementById("sortBy").value;
  const order = document.getElementById("sortOrder").value;
  if (status) params.set("status", status);
  if (priority) params.set("priority", priority);
  if (tag) params.set("tag", tag);
  if (search) params.set("search", search);
  if (sort) params.set("sort", sort);
  if (order) params.set("order", order);
  try { const tasks = await api("GET", "/api/tasks?" + params.toString()); renderTasks(tasks); }
  catch (err) { setStatus("ERROR: " + err.message); }
}
function renderTasks(tasks) {
  const container = document.getElementById("taskList");
  const countEl = document.getElementById("taskCount");
  countEl.textContent = "TASKS (" + tasks.length + ")";
  if (tasks.length === 0) { container.innerHTML = "<div class=\"empty-state\">NO TASKS FOUND.</div>"; return; }
  container.innerHTML = tasks.map(task => {
    const isCompleted = task.status === "completed";
    const titleClass = isCompleted ? "task-card-title completed" : "task-card-title";
    const statusLabel = { "pending": "PENDING", "in_progress": "IN PROGRESS", "completed": "COMPLETED" }[task.status] || task.status;
    const tagsHtml = (task.tags && task.tags.length) ? task.tags.map(t => "<span class=\"badge badge-tag\">#" + t + "</span>").join("") : "";
    const dueHtml = task.due_date ? "<span class=\"badge\">DUE: " + task.due_date + "</span>" : "";
    return "<div class=\"task-card\" data-id=\"" + task.id + "\">" +
      "<div class=\"task-card-header\">" +
        "<span class=\"" + titleClass + "\">" + escapeHtml(task.title) + "</span>" +
        "<div class=\"task-card-actions\">" +
          "<button class=\"crt-btn\" onclick=\"editTask(" + task.id + ")\">EDIT</button>" +
          "<button class=\"crt-btn\" onclick=\"deleteTask(" + task.id + ")\">DEL</button>" +
        "</div>" +
      "</div>" +
      (task.description ? "<div class=\"task-card-desc\">" + escapeHtml(task.description) + "</div>" : "") +
      "<div class=\"task-card-meta\">" +
        "<span class=\"badge badge-status-" + task.status + "\">" + statusLabel + "</span>" +
        "<span class=\"badge badge-priority-" + task.priority + "\">" + task.priority.toUpperCase() + "</span>" +
        dueHtml + tagsHtml +
      "</div></div>";
  }).join("");
}
function escapeHtml(str) { var div = document.createElement("div"); div.textContent = str; return div.innerHTML; }
async function handleTaskSubmit(e) {
  e.preventDefault();
  var title = document.getElementById("taskTitle").value.trim();
  if (!title) { setStatus("ERROR: Title is required"); return; }
  var body = { title, description: document.getElementById("taskDesc").value.trim(), due_date: document.getElementById("taskDue").value || null, priority: document.getElementById("taskPriority").value, status: document.getElementById("taskStatus").value, tags: parseTags(document.getElementById("taskTags").value) };
  try {
    if (editingTaskId) {
      await api("PUT", "/api/tasks/" + editingTaskId, body);
      setStatus("UPDATED: Task #" + editingTaskId);
      editingTaskId = null;
      editingStatus = null;
      document.getElementById("cancelEdit").style.display = "none";
      document.querySelector("#taskForm button[type=submit]").textContent = "ADD TASK";
    } else {
      await api("POST", "/api/tasks", body);
      setStatus("CREATED: \"" + title + "\"");
    }
    document.getElementById("taskForm").reset();
    await loadTasks(); await loadTagFilter();
  } catch (err) { setStatus("ERROR: " + err.message); }
}
async function editTask(id) {
  try {
    var task = await api("GET", "/api/tasks/" + id);
    document.getElementById("taskTitle").value = task.title;
    document.getElementById("taskDesc").value = task.description;
    document.getElementById("taskDue").value = task.due_date || "";
    document.getElementById("taskPriority").value = task.priority;
    document.getElementById("taskStatus").value = task.status;
    document.getElementById("taskTags").value = (task.tags || []).join(", ");
    editingTaskId = id;
    editingStatus = task.status;
    document.getElementById("cancelEdit").style.display = "inline-block";
    document.querySelector("#taskForm button[type=submit]").textContent = "UPDATE";
    document.getElementById("taskTitle").focus();
    setStatus("EDITING: Task #" + id);
  } catch (err) { setStatus("ERROR: " + err.message); }
}
function cancelEdit() {
  editingTaskId = null; editingStatus = null; document.getElementById("taskForm").reset();
  document.getElementById("cancelEdit").style.display = "none";
  document.querySelector("#taskForm button[type=submit]").textContent = "ADD TASK";
  setStatus("CANCELLED");
}
async function deleteTask(id) {
  if (!confirm("Delete task #" + id + "?")) return;
  try { await api("DELETE", "/api/tasks/" + id); setStatus("DELETED: Task #" + id); await loadTasks(); await loadTagFilter(); }
  catch (err) { setStatus("ERROR: " + err.message); }
}
async function loadTagFilter() {
  try {
    var tags = await api("GET", "/api/tags");
    var select = document.getElementById("filterTag"); var current = select.value;
    select.innerHTML = "<option value=\"\">All</option>";
    tags.forEach(function(tag) { var opt = document.createElement("option"); opt.value = tag; opt.textContent = tag; if (tag === current) opt.selected = true; select.appendChild(opt); });
  } catch (err) { console.error("Failed to load tags:", err); }
}
async function exportTasks() {
  try {
    var tasks = await api("GET", "/api/export");
    var blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a"); a.href = url; a.download = "vintage-todo-export-" + new Date().toISOString().slice(0, 10) + ".json"; a.click();
    URL.revokeObjectURL(url);
    setStatus("EXPORTED: " + tasks.length + " tasks");
  } catch (err) { setStatus("ERROR: " + err.message); }
}
function importTasks() { document.getElementById("importFileInput").click(); }
async function handleImportFile(e) {
  var file = e.target.files[0]; if (!file) return;
  try {
    var text = await file.text(); var tasks = JSON.parse(text);
    if (!Array.isArray(tasks)) throw new Error("File must contain an array of tasks");
    var result = await api("POST", "/api/import", tasks);
    setStatus("IMPORTED: " + result.count + " tasks");
    await loadTasks(); await loadTagFilter();
  } catch (err) { setStatus("ERROR: " + err.message); }
  e.target.value = "";
}
function setStatus(msg) { document.getElementById("footerStatus").textContent = msg; }
function updateClock() {
  var now = new Date();
  document.getElementById("headerTime").textContent =
    String(now.getHours()).padStart(2, "0") + ":" +
    String(now.getMinutes()).padStart(2, "0") + ":" +
    String(now.getSeconds()).padStart(2, "0");
}

function applyTheme(themeName) {
  var root = document.getElementById("appRoot");
  root.className = root.className.replace(/theme-\w+/g, "").trim();
  root.classList.add("crt", "theme-" + themeName);
  var options = document.querySelectorAll(".theme-option");
  for (var i = 0; i < options.length; i++) {
    var opt = options[i];
    if (opt.getAttribute("data-theme") === themeName) {
      opt.classList.add("active");
      opt.querySelector("input[type=radio]").checked = true;
    } else { opt.classList.remove("active"); }
  }
  try { localStorage.setItem("vintage-todo-theme", themeName); } catch (e) {}
  setStatus("THEME: " + themeName.toUpperCase());
}

function loadSavedTheme() {
  try { var saved = localStorage.getItem("vintage-todo-theme"); if (saved) applyTheme(saved); } catch (e) {}
}

function openSettings() { document.getElementById("settingsModal").classList.add("open"); }
function closeSettings() { document.getElementById("settingsModal").classList.remove("open"); }

document.addEventListener("DOMContentLoaded", function() {
  document.getElementById("taskForm").addEventListener("submit", handleTaskSubmit);
  document.getElementById("cancelEdit").addEventListener("click", cancelEdit);
  document.getElementById("filterStatus").addEventListener("change", loadTasks);
  document.getElementById("filterPriority").addEventListener("change", loadTasks);
  document.getElementById("filterTag").addEventListener("change", loadTasks);
  document.getElementById("sortBy").addEventListener("change", loadTasks);
  document.getElementById("sortOrder").addEventListener("change", loadTasks);
  var searchDebounce;
  document.getElementById("searchInput").addEventListener("input", function() { clearTimeout(searchDebounce); searchDebounce = setTimeout(loadTasks, 300); });
  document.getElementById("exportBtn").addEventListener("click", exportTasks);
  document.getElementById("importBtn").addEventListener("click", importTasks);
  document.getElementById("importFileInput").addEventListener("change", handleImportFile);
  loadSavedTheme();
  document.getElementById("settingsBtn").addEventListener("click", openSettings);
  document.getElementById("settingsClose").addEventListener("click", closeSettings);
  document.getElementById("settingsModal").addEventListener("click", function(e) { if (e.target === this) closeSettings(); });
  var themeRadios = document.querySelectorAll(".theme-option input[type=radio]");
  for (var i = 0; i < themeRadios.length; i++) {
    themeRadios[i].addEventListener("change", function() { if (this.checked) applyTheme(this.value); });
  }
  var themeOptions = document.querySelectorAll(".theme-option");
  for (var j = 0; j < themeOptions.length; j++) {
    (function(opt) {
      opt.addEventListener("click", function(e) {
        if (e.target.tagName !== "INPUT") { var radio = opt.querySelector("input[type=radio]"); radio.checked = true; applyTheme(radio.value); }
      });
    })(themeOptions[j]);
  }
  updateClock(); setInterval(updateClock, 1000);
  loadTasks(); loadTagFilter();
  setStatus("READY -- " + new Date().toLocaleString());
});

