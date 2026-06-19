// app.js
// The controller. Wires navigation, the add/edit form, and the records table together,
// and pulls data through the state module. Search + sorting live here too.

import {
  validateRecord, validateDescription, validateAmount, validateDate, validateCategory,
  duplicateWordWarning, collapseSpaces, patterns,
} from "./validators.js";
import * as state from "./state.js";
import * as stats from "./stats.js";
import * as currency from "./currency.js";
import { compileRegex, highlight, recordMatches } from "./search.js";
import { validateImport } from "./storage.js";

/* ------------------------------------------------------------------ navigation */

const VIEWS = ["about", "dashboard", "records", "add", "settings"];

function showView(id, focusHeading = true) {
  if (!VIEWS.includes(id)) id = "dashboard";
  document.querySelectorAll(".view").forEach((s) => { s.hidden = s.id !== id; });
  document.querySelectorAll(".main-nav a[data-view]").forEach((link) => {
    if (link.dataset.view === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const heading = document.getElementById(`${id}-h`);
  // move focus to the new heading when navigating, but not on the first page load
  if (heading && focusHeading) { heading.setAttribute("tabindex", "-1"); heading.focus(); }
}

function setNav(open) {
  const right = document.querySelector("[data-header-right]");
  const btn = document.querySelector("[data-nav-toggle]");
  if (!right || !btn) return;
  right.classList.toggle("open", open);
  btn.setAttribute("aria-expanded", open ? "true" : "false");
}

function navIsOpen() {
  return document.querySelector("[data-header-right]")?.classList.contains("open");
}

function initNav() {
  document.querySelectorAll("a[data-view]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      history.replaceState(null, "", `#${link.dataset.view}`);
      showView(link.dataset.view);
      setNav(false);   // collapse the mobile menu after picking a section
    });
  });

  // hamburger
  document.querySelector("[data-nav-toggle]")?.addEventListener("click", () => {
    setNav(!navIsOpen());
  });

  // Escape closes the menu and puts focus back on the button
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navIsOpen()) {
      setNav(false);
      document.querySelector("[data-nav-toggle]")?.focus();
    }
  });

  // tapping outside the open menu closes it
  document.addEventListener("click", (e) => {
    if (navIsOpen() && !e.target.closest(".site-header")) setNav(false);
  });

  const startId = location.hash.replace("#", "");
  showView(VIEWS.includes(startId) ? startId : "dashboard", false);
}

/* ------------------------------------------------------------------ money helper */

function formatMoney(amount) {
  return currency.formatFromBase(amount, state.getSettings());
}

/* ------------------------------------------------------------------ search + sort state */

const sort = { key: "date", dir: "desc" };

function compareRecords(a, b) {
  let cmp;
  if (sort.key === "amount") cmp = Number(a.amount) - Number(b.amount);
  else if (sort.key === "description") cmp = a.description.localeCompare(b.description);
  else cmp = a.date.localeCompare(b.date);   // ISO dates sort fine as strings
  return sort.dir === "asc" ? cmp : -cmp;
}

function currentRegex() {
  const input = document.getElementById("search");
  const ci = document.getElementById("search-ci");
  const flags = ci && ci.checked ? "i" : "";
  return compileRegex(input ? input.value.trim() : "", flags);
}

/* ------------------------------------------------------------------ render records */

function ariaSortFor(key) {
  if (sort.key !== key) return "none";
  return sort.dir === "asc" ? "ascending" : "descending";
}

function renderRecords() {
  const container = document.querySelector("[data-records]");
  const emptyEl = document.querySelector("[data-empty]");
  const countEl = document.querySelector("[data-result-count]");
  const searchError = document.getElementById("search-error");
  if (!container) return;

  const all = state.getRecords();
  const searchText = (document.getElementById("search")?.value || "").trim();

  // a non-empty search box that won't compile = invalid pattern -> tell the user, show nothing new
  let re = null;
  if (searchText) {
    re = currentRegex();
    if (searchError) searchError.textContent = re ? "" : "That isn't a valid regular expression yet.";
  } else if (searchError) {
    searchError.textContent = "";
  }

  const rows = all.filter((r) => recordMatches(r, re)).sort(compareRecords);

  // keep the dashboard / count messaging honest
  if (countEl) {
    if (all.length === 0) countEl.textContent = "";
    else if (searchText) countEl.textContent = `${rows.length} of ${all.length} match.`;
    else countEl.textContent = `${all.length} record${all.length === 1 ? "" : "s"}.`;
  }

  if (all.length === 0) {
    container.innerHTML = "";
    if (emptyEl) emptyEl.hidden = false;
    return;
  }
  if (emptyEl) emptyEl.hidden = true;

  const sortableTh = (key, label) =>
    `<th scope="col" aria-sort="${ariaSortFor(key)}">
       <button type="button" class="th-sort" data-sort="${key}">
         ${label} <span aria-hidden="true">${sort.key === key ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}</span>
       </button>
     </th>`;

  // header order has to line up with the cell order below
  const head =
    sortableTh("description", "Description") +
    sortableTh("amount", "Amount") +
    `<th scope="col">Category</th>` +
    sortableTh("date", "Date") +
    `<th scope="col">Actions</th>`;

  const body = rows.map((r) => `
    <tr>
      <td data-label="Description">${highlight(r.description, re)}</td>
      <td data-label="Amount" class="num">${formatMoney(r.amount)}</td>
      <td data-label="Category">${highlight(r.category, re)}</td>
      <td data-label="Date">${r.date}</td>
      <td data-label="Actions" class="row-actions">
        <button type="button" class="secondary" data-edit="${r.id}">Edit</button>
        <button type="button" class="danger" data-delete="${r.id}">Delete</button>
      </td>
    </tr>`).join("");

  container.innerHTML = `
    <table class="records-table">
      <caption class="sr-only">Transactions, sortable by description, amount and date</caption>
      <thead><tr>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table>`;
}

/* ------------------------------------------------------------------ dashboard */

function refreshDashboard() {
  const records = state.getRecords();
  const { count, total, topCategory } = stats.summary(records);

  const set = (key, value) => {
    const el = document.querySelector(`[data-stat="${key}"]`);
    if (el) el.textContent = value;
  };
  set("count", String(count));
  set("total", count ? formatMoney(total) : "—");
  set("top", topCategory || "—");

  renderChart(records);
  refreshCap(records);
}

function renderChart(records) {
  const chart = document.querySelector("[data-chart]");
  const caption = document.querySelector("[data-chart-caption]");
  const table = document.querySelector("[data-chart-table]");
  if (!chart) return;

  const days = stats.lastNDays(records);
  const weekTotal = days.reduce((s, d) => s + d.total, 0);
  const max = Math.max(1, ...days.map((d) => d.total));

  chart.innerHTML = days.map((d) => {
    const pct = Math.round((d.total / max) * 100);
    return `<div class="bar-col">
      <div class="bar" style="--h:${pct}%" title="${d.label}: ${formatMoney(d.total)}"></div>
      <span class="bar-label">${d.label[0]}</span>
    </div>`;
  }).join("");

  // screen-reader equivalent of the bar chart
  if (table) {
    table.innerHTML = days.map((d) => `<li>${d.label} ${d.date}: ${formatMoney(d.total)}</li>`).join("");
  }
  if (caption) {
    caption.textContent = weekTotal > 0
      ? `Spent ${formatMoney(weekTotal)} over the last 7 days.`
      : "No spending recorded in the last 7 days.";
  }
}

function refreshCap(records) {
  const { monthlyCap } = state.getSettings();
  const spent = stats.monthTotal(records);
  const status = stats.capStatus(spent, monthlyCap);
  const el = document.querySelector("[data-cap-status]");
  if (!el) return;
  el.textContent = status.message;
  el.classList.toggle("over", status.state === "over");
  // polite while under budget, assertive once it's been exceeded so it interrupts
  if (status.urgent) {
    el.setAttribute("role", "alert");
    el.setAttribute("aria-live", "assertive");
  } else {
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
  }
}

function initDashboard() {
  const form = document.querySelector("[data-cap-form]");
  if (!form) return;

  // prefill with any saved cap
  const { monthlyCap } = state.getSettings();
  if (monthlyCap > 0) document.getElementById("cap-input").value = monthlyCap;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("cap-input");
    const errorEl = document.getElementById("cap-error");
    const value = input.value.trim();
    // cap may be 0 (clears it), so we can't reuse validateAmount which needs > 0
    if (!patterns.amount.test(value)) {
      errorEl.textContent = "Use a number like 0 or 400.";
      input.setAttribute("aria-invalid", "true");
      return;
    }
    errorEl.textContent = "";
    input.removeAttribute("aria-invalid");
    state.updateSettings({ monthlyCap: Number(value) });
    refreshCap(state.getRecords());
  });
}

/* ------------------------------------------------------------------ form (add / edit) */

const FIELDS = ["description", "amount", "date", "category"];
const fieldValidators = {
  description: validateDescription, amount: validateAmount,
  date: validateDate, category: validateCategory,
};

function setFieldError(name, message) {
  const input = document.getElementById(`f-${name}`);
  const errorEl = document.getElementById(`f-${name}-error`);
  if (!input || !errorEl) return;
  errorEl.textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function validateFieldLive(name) {
  const input = document.getElementById(`f-${name}`);
  if (!input) return;
  const result = fieldValidators[name](input.value);
  setFieldError(name, result.message);
  if (name === "description") {
    const warnEl = document.querySelector("[data-warn-description]");
    if (warnEl) warnEl.textContent = result.valid ? duplicateWordWarning(input.value) : "";
  }
}

function readForm(form) {
  const data = new FormData(form);
  return {
    id: data.get("id") || "",
    description: collapseSpaces(String(data.get("description") || "").trim()),
    amount: String(data.get("amount") || "").trim(),
    category: String(data.get("category") || "").trim(),
    date: String(data.get("date") || "").trim(),
  };
}

function resetForm(form) {
  form.reset();
  form.querySelector("[data-edit-id]").value = "";
  FIELDS.forEach((n) => setFieldError(n, ""));
  const warnEl = document.querySelector("[data-warn-description]");
  if (warnEl) warnEl.textContent = "";
  const mode = document.querySelector("[data-form-mode]");
  if (mode) mode.textContent = "Adding a new transaction.";
}

function startEdit(id) {
  const rec = state.getRecord(id);
  if (!rec) return;
  const form = document.getElementById("txn-form");
  form.querySelector("[data-edit-id]").value = rec.id;
  document.getElementById("f-description").value = rec.description;
  document.getElementById("f-amount").value = rec.amount;
  document.getElementById("f-category").value = rec.category;
  document.getElementById("f-date").value = rec.date;
  const mode = document.querySelector("[data-form-mode]");
  if (mode) mode.textContent = `Editing "${rec.description}".`;
  showView("add");
  history.replaceState(null, "", "#add");
}

function initForm() {
  const form = document.getElementById("txn-form");
  if (!form) return;

  FIELDS.forEach((name) => {
    document.getElementById(`f-${name}`)?.addEventListener("blur", () => validateFieldLive(name));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const record = readForm(form);
    const { valid, errors } = validateRecord(record);
    FIELDS.forEach((name) => setFieldError(name, errors[name] || ""));
    const warnEl = document.querySelector("[data-warn-description]");
    if (warnEl) warnEl.textContent = duplicateWordWarning(record.description);

    const status = document.querySelector("[data-form-status]");
    if (!valid) {
      const firstBad = Object.keys(errors)[0];
      document.getElementById(`f-${firstBad}`)?.focus();
      if (status) status.textContent = "Please fix the highlighted fields.";
      return;
    }

    if (record.id) {
      state.updateRecord(record.id, record);
      if (status) status.textContent = "Transaction updated.";
    } else {
      const rec = state.addRecord(record);
      if (status) status.textContent = `Added "${rec.description}".`;
    }
    resetForm(form);
    renderRecords();
    refreshDashboard();
  });

  form.querySelector("[data-form-reset]")?.addEventListener("click", () => {
    resetForm(form);
    const status = document.querySelector("[data-form-status]");
    if (status) status.textContent = "Form cleared.";
  });
}

/* ------------------------------------------------------------------ records interactions */

function announceRow(message) {
  const el = document.querySelector("[data-row-status]");
  if (el) el.textContent = message;
}

function initRecords() {
  // delegate edit / delete clicks
  document.querySelector("[data-records]")?.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit]");
    const delBtn = e.target.closest("[data-delete]");
    if (editBtn) { startEdit(editBtn.dataset.edit); return; }
    if (delBtn) {
      const rec = state.getRecord(delBtn.dataset.delete);
      if (rec && confirm(`Delete "${rec.description}"? This can't be undone.`)) {
        state.deleteRecord(rec.id);
        renderRecords();
        refreshDashboard();
        announceRow(`Deleted "${rec.description}".`);
      }
    }
  });

  // sortable column headers
  document.querySelector("[data-records]")?.addEventListener("click", (e) => {
    const sortBtn = e.target.closest("[data-sort]");
    if (!sortBtn) return;
    setSort(sortBtn.dataset.sort);
  });

  // toolbar controls
  document.getElementById("search")?.addEventListener("input", renderRecords);
  document.getElementById("search-ci")?.addEventListener("change", renderRecords);
  document.getElementById("sort-by")?.addEventListener("change", (e) => {
    sort.key = e.target.value;
    renderRecords();
  });
  document.querySelector("[data-sort-dir]")?.addEventListener("click", () => {
    sort.dir = sort.dir === "asc" ? "desc" : "asc";
    syncSortControls();
    renderRecords();
  });

  // load the bundled sample data
  document.querySelector("[data-load-seed]")?.addEventListener("click", loadSeed);
}

function setSort(key) {
  if (sort.key === key) sort.dir = sort.dir === "asc" ? "desc" : "asc";
  else { sort.key = key; sort.dir = key === "description" ? "asc" : "desc"; }
  syncSortControls();
  renderRecords();
}

function syncSortControls() {
  const select = document.getElementById("sort-by");
  if (select) select.value = sort.key;
  const dirBtn = document.querySelector("[data-sort-dir]");
  if (dirBtn) {
    dirBtn.textContent = sort.dir === "asc" ? "↑" : "↓";
    dirBtn.setAttribute("aria-label", `Sort direction: ${sort.dir === "asc" ? "ascending" : "descending"}`);
  }
}

async function loadSeed() {
  const status = document.querySelector("[data-row-status]");
  try {
    const res = await fetch("seed.json");
    if (!res.ok) throw new Error("could not load seed.json");
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.records || [];
    if (state.getRecords().length && !confirm("Replace the current records with the sample data?")) return;
    state.replaceAll(list);
    renderRecords();
    refreshDashboard();
    announceRow(`Loaded ${list.length} sample records.`);
  } catch (err) {
    if (status) status.textContent = "Sorry, the sample data couldn't be loaded.";
  }
}

/* ------------------------------------------------------------------ settings */

function settingsStatus(message) {
  const el = document.querySelector("[data-settings-status]");
  if (el) el.textContent = message;
}

// the form's datalist of category suggestions, kept in sync with the saved categories
function renderCategoryDatalist() {
  const list = document.querySelector("[data-category-options]");
  if (!list) return;
  list.innerHTML = state.getSettings().categories
    .map((c) => `<option value="${c}"></option>`).join("");
}

function renderCategoryChips() {
  const wrap = document.querySelector("[data-category-list]");
  if (!wrap) return;
  const categories = state.getSettings().categories;
  wrap.innerHTML = categories.map((c) => `
    <li class="chip">
      <span>${c}</span>
      <button type="button" class="chip-remove" data-remove-category="${c}"
              aria-label="Remove category ${c}">&times;</button>
    </li>`).join("");
}

function renderCurrencyForm() {
  const s = state.getSettings();
  const codes = Object.keys(s.rates);
  const others = codes.filter((c) => c !== s.baseCurrency);

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal("base-currency", s.baseCurrency);
  setVal("cur2-code", others[0] || "");
  setVal("cur2-rate", others[0] ? s.rates[others[0]] : "");
  setVal("cur3-code", others[1] || "");
  setVal("cur3-rate", others[1] ? s.rates[others[1]] : "");

  const select = document.getElementById("display-currency");
  if (select) {
    select.innerHTML = codes.map((c) =>
      `<option value="${c}"${c === s.displayCurrency ? " selected" : ""}>${c}</option>`).join("");
  }
}

function refreshSettingsViews() {
  renderCategoryDatalist();
  renderCategoryChips();
  renderCurrencyForm();
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toCsv(records) {
  const cols = ["id", "description", "amount", "category", "date", "createdAt", "updatedAt"];
  const escape = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(",")];
  for (const r of records) lines.push(cols.map((c) => escape(r[c])).join(","));
  return lines.join("\n");
}

function initSettings() {
  // add a category
  document.querySelector("[data-add-category]")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("new-category");
    const errorEl = document.getElementById("new-category-error");
    const value = input.value.trim();
    const result = validateCategory(value);
    const existing = state.getSettings().categories;
    if (!result.valid) { errorEl.textContent = result.message; return; }
    if (existing.some((c) => c.toLowerCase() === value.toLowerCase())) {
      errorEl.textContent = "That category already exists.";
      return;
    }
    errorEl.textContent = "";
    state.updateSettings({ categories: [...existing, value] });
    input.value = "";
    refreshSettingsViews();
    settingsStatus(`Added category "${value}".`);
  });

  // remove a category (delegated)
  document.querySelector("[data-category-list]")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-category]");
    if (!btn) return;
    const name = btn.dataset.removeCategory;
    const left = state.getSettings().categories.filter((c) => c !== name);
    if (left.length === 0) { settingsStatus("Keep at least one category."); return; }
    state.updateSettings({ categories: left });
    refreshSettingsViews();
    settingsStatus(`Removed category "${name}".`);
  });

  // currency settings
  document.querySelector("[data-currency-form]")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("currency-error");
    const base = document.getElementById("base-currency").value.trim().toUpperCase();
    const code2 = document.getElementById("cur2-code").value.trim().toUpperCase();
    const rate2 = document.getElementById("cur2-rate").value.trim();
    const code3 = document.getElementById("cur3-code").value.trim().toUpperCase();
    const rate3 = document.getElementById("cur3-rate").value.trim();

    const codeOk = (c) => /^[A-Za-z]{2,3}$/.test(c);
    if (!codeOk(base) || !codeOk(code2) || !codeOk(code3)) {
      errorEl.textContent = "Currency codes are 2–3 letters (e.g. USD).";
      return;
    }
    if (new Set([base, code2, code3]).size !== 3) {
      errorEl.textContent = "Use three different currency codes.";
      return;
    }
    if (!patterns.amount.test(rate2) || !patterns.amount.test(rate3) ||
        Number(rate2) <= 0 || Number(rate3) <= 0) {
      errorEl.textContent = "Rates must be positive numbers.";
      return;
    }
    errorEl.textContent = "";
    const rates = { [base]: 1, [code2]: Number(rate2), [code3]: Number(rate3) };
    const display = document.getElementById("display-currency").value;
    state.updateSettings({
      baseCurrency: base,
      displayCurrency: rates[display] ? display : base,
      rates,
    });
    refreshSettingsViews();
    renderRecords();
    refreshDashboard();
    settingsStatus("Currency settings saved.");
  });

  // export JSON
  document.querySelector("[data-export-json]")?.addEventListener("click", () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      records: state.getRecords(),
    };
    downloadFile(JSON.stringify(payload, null, 2), "finance-tracker.json", "application/json");
    settingsStatus("Exported records to JSON.");
  });

  // export CSV (stretch)
  document.querySelector("[data-export-csv]")?.addEventListener("click", () => {
    downloadFile(toCsv(state.getRecords()), "finance-tracker.csv", "text/csv");
    settingsStatus("Exported records to CSV.");
  });

  // import JSON
  document.querySelector("[data-import-file]")?.addEventListener("change", async (e) => {
    const report = document.querySelector("[data-import-report]");
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { valid, errors, records } = validateImport(parsed);
      if (!valid) {
        report.textContent = "Import failed: " + errors.slice(0, 3).join("; ") +
          (errors.length > 3 ? ` (+${errors.length - 3} more)` : "");
        return;
      }
      if (state.getRecords().length &&
          !confirm(`Replace your current records with ${records.length} imported ones?`)) {
        return;
      }
      state.replaceAll(records);
      renderRecords();
      refreshDashboard();
      report.textContent = `Imported ${records.length} records.`;
    } catch {
      report.textContent = "Import failed: that file isn't valid JSON.";
    } finally {
      e.target.value = "";   // let the same file be re-imported if needed
    }
  });

  // delete everything
  document.querySelector("[data-clear-all]")?.addEventListener("click", () => {
    if (!state.getRecords().length) { settingsStatus("There's nothing to delete."); return; }
    if (!confirm("Delete all records? This can't be undone.")) return;
    state.clearAll();
    renderRecords();
    refreshDashboard();
    settingsStatus("All records deleted.");
  });
}

/* ------------------------------------------------------------------ theme */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = document.querySelector("[data-theme-toggle]");
  const label = document.querySelector("[data-theme-label]");
  if (btn) btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
  if (label) label.textContent = theme === "dark" ? "Light" : "Dark";
}

function initTheme() {
  applyTheme(state.getSettings().theme || "light");
  document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
    const next = (state.getSettings().theme === "dark") ? "light" : "dark";
    state.updateSettings({ theme: next });
    applyTheme(next);
  });
}

/* ------------------------------------------------------------------ boot */

function init() {
  state.init();
  initTheme();
  initNav();
  initForm();
  initRecords();
  initDashboard();
  initSettings();
  refreshSettingsViews();
  syncSortControls();
  renderRecords();
  refreshDashboard();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
