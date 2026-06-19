// storage.js
// Talks to localStorage and validates anything coming in from a JSON import.
// Nothing else in the app touches localStorage directly — it all goes through here.

import { patterns } from "./validators.js";

const RECORDS_KEY = "sft:records";
const SETTINGS_KEY = "sft:settings";

export const DEFAULT_SETTINGS = {
  baseCurrency: "USD",
  displayCurrency: "USD",
  rates: { USD: 1, EUR: 0.92, GHS: 11.8 },
  categories: ["Food", "Books", "Transport", "Entertainment", "Fees", "Other"],
  monthlyCap: 0,
  theme: "light",
};

export function loadRecords() {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];   // corrupt storage shouldn't crash the app, just start empty
  }
}

export function saveRecords(records) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    // merge over the defaults so a missing key never breaks anything
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// check one record from an imported file is the right shape
function recordProblems(rec, index) {
  const where = `record #${index + 1}`;
  if (typeof rec !== "object" || rec === null) return `${where}: not an object`;
  if (typeof rec.description !== "string" || rec.description.trim() === "")
    return `${where}: missing description`;
  if (typeof rec.amount !== "number" || !isFinite(rec.amount) || rec.amount < 0)
    return `${where}: amount must be a positive number`;
  if (typeof rec.category !== "string" || !patterns.category.test(rec.category))
    return `${where}: invalid category "${rec.category}"`;
  if (typeof rec.date !== "string" || !patterns.date.test(rec.date))
    return `${where}: invalid date "${rec.date}"`;
  return null;
}

// Validate an imported payload before it's allowed near the real data.
// Accepts either a bare array of records or an object with a "records" array.
export function validateImport(parsed) {
  const list = Array.isArray(parsed) ? parsed
    : (parsed && Array.isArray(parsed.records)) ? parsed.records
    : null;

  if (!list) return { valid: false, errors: ["File must be a JSON array of records, or an object with a \"records\" array."], records: [] };
  if (list.length === 0) return { valid: false, errors: ["The file has no records."], records: [] };

  const errors = [];
  list.forEach((rec, i) => {
    const problem = recordProblems(rec, i);
    if (problem) errors.push(problem);
  });

  if (errors.length) return { valid: false, errors, records: [] };
  return { valid: true, errors: [], records: list };
}
