// state.js
// The single source of truth for records and settings while the app is open.
// Every mutation saves straight back to localStorage so a refresh never loses data.

import {
  loadRecords, saveRecords, loadSettings, saveSettings,
} from "./storage.js";

let records = [];
let settings = {};

export function init() {
  records = loadRecords();
  settings = loadSettings();
}

// hand back copies so callers can't mutate our arrays by accident
export function getRecords() { return records.map((r) => ({ ...r })); }
export function getSettings() { return { ...settings, rates: { ...settings.rates }, categories: [...settings.categories] }; }

function nowIso() { return new Date().toISOString(); }

// next id is one past the highest existing numeric suffix, zero-padded to 4
function nextId() {
  let max = 0;
  for (const r of records) {
    const n = parseInt(String(r.id).replace(/\D/g, ""), 10);
    if (!isNaN(n) && n > max) max = n;
  }
  return "txn_" + String(max + 1).padStart(4, "0");
}

export function addRecord({ description, amount, category, date }) {
  const stamp = nowIso();
  const rec = {
    id: nextId(),
    description,
    amount: Number(amount),
    category,
    date,
    createdAt: stamp,
    updatedAt: stamp,
  };
  records.push(rec);
  saveRecords(records);
  return rec;
}

export function updateRecord(id, { description, amount, category, date }) {
  const rec = records.find((r) => r.id === id);
  if (!rec) return null;
  rec.description = description;
  rec.amount = Number(amount);
  rec.category = category;
  rec.date = date;
  rec.updatedAt = nowIso();
  saveRecords(records);
  return rec;
}

export function getRecord(id) {
  const rec = records.find((r) => r.id === id);
  return rec ? { ...rec } : null;
}

export function deleteRecord(id) {
  const before = records.length;
  records = records.filter((r) => r.id !== id);
  if (records.length !== before) saveRecords(records);
  return records.length !== before;
}

// used by the seed loader and JSON import — replaces everything at once
export function replaceAll(newRecords) {
  records = newRecords.map((r) => ({ ...r }));
  saveRecords(records);
}

export function clearAll() {
  records = [];
  saveRecords(records);
}

export function updateSettings(patch) {
  settings = { ...settings, ...patch };
  saveSettings(settings);
  return getSettings();
}
