// app.js
// The controller. It wires the page together: navigation between sections and the
// add/edit form. State, rendering and search get plugged in over the next milestones.

import {
  validateDescription, validateAmount, validateDate, validateCategory,
  duplicateWordWarning, validateRecord, collapseSpaces,
} from "./validators.js";

/* ------------------------------------------------------------------ navigation */

const VIEWS = ["about", "dashboard", "records", "add", "settings"];

function showView(id) {
  if (!VIEWS.includes(id)) id = "dashboard";

  document.querySelectorAll(".view").forEach((section) => {
    section.hidden = section.id !== id;
  });

  // mark the matching nav link as current
  document.querySelectorAll(".main-nav a[data-view]").forEach((link) => {
    if (link.dataset.view === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  // move focus to the heading so keyboard / screen-reader users land in the new section
  const heading = document.getElementById(`${id}-h`);
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus();
  }
}

function initNav() {
  // any link with data-view (nav + footer) switches the section
  document.querySelectorAll("a[data-view]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const id = link.dataset.view;
      history.replaceState(null, "", `#${id}`);
      showView(id);
    });
  });

  const startId = location.hash.replace("#", "");
  showView(VIEWS.includes(startId) ? startId : "dashboard");
}

/* ------------------------------------------------------------------ the form */

// show or clear the error message for one field, and set aria-invalid on the input
function setFieldError(name, message) {
  const input = document.getElementById(`f-${name}`);
  const errorEl = document.getElementById(`f-${name}-error`);
  if (!input || !errorEl) return;
  errorEl.textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

const fieldValidators = {
  description: validateDescription,
  amount: validateAmount,
  date: validateDate,
  category: validateCategory,
};

function validateField(name) {
  const input = document.getElementById(`f-${name}`);
  if (!input) return true;
  const result = fieldValidators[name](input.value);
  setFieldError(name, result.message);

  // description also gets the soft duplicate-word warning
  if (name === "description") {
    const warnEl = document.querySelector("[data-warn-description]");
    if (warnEl) warnEl.textContent = result.valid ? duplicateWordWarning(input.value) : "";
  }
  return result.valid;
}

// where a validated record goes. Milestone 3 just confirms it; M4 saves + renders it.
let onValidRecord = (record) => {
  const status = document.querySelector("[data-form-status]");
  if (status) status.textContent = `"${record.description}" looks valid.`;
};

// let later milestones swap in the real save handler without touching the form code
export function setRecordHandler(fn) { onValidRecord = fn; }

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
  ["description", "amount", "date", "category"].forEach((n) => setFieldError(n, ""));
  const warnEl = document.querySelector("[data-warn-description]");
  if (warnEl) warnEl.textContent = "";
  const mode = document.querySelector("[data-form-mode]");
  if (mode) mode.textContent = "Adding a new transaction.";
}

function initForm() {
  const form = document.getElementById("txn-form");
  if (!form) return;

  // validate each field as the user leaves it
  ["description", "amount", "date", "category"].forEach((name) => {
    const input = document.getElementById(`f-${name}`);
    if (input) input.addEventListener("blur", () => validateField(name));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const record = readForm(form);
    const { valid, errors } = validateRecord(record);

    // paint every field's state (clear the good ones, show the bad ones)
    ["description", "amount", "date", "category"].forEach((name) => {
      setFieldError(name, errors[name] || "");
    });
    const warnEl = document.querySelector("[data-warn-description]");
    if (warnEl) warnEl.textContent = duplicateWordWarning(record.description);

    if (!valid) {
      const firstBad = Object.keys(errors)[0];
      document.getElementById(`f-${firstBad}`)?.focus();
      const status = document.querySelector("[data-form-status]");
      if (status) status.textContent = "Please fix the highlighted fields.";
      return;
    }

    onValidRecord(record);
    resetForm(form);
  });

  form.querySelector("[data-form-reset]")?.addEventListener("click", () => {
    resetForm(form);
    const status = document.querySelector("[data-form-status]");
    if (status) status.textContent = "Form cleared.";
  });
}

/* ------------------------------------------------------------------ boot */

function init() {
  initNav();
  initForm();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
