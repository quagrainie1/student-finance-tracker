// validators.js
// All the form validation lives here. Each rule is a regex from the spec's catalogue,
// wrapped in a small function that returns { valid, message } so the UI can show why
// something was rejected. Keeping the patterns in one object also lets tests.html check
// them directly.

export const patterns = {
  // no leading or trailing whitespace (internal spaces are fine and get collapsed on save)
  description: /^\S(?:.*\S)?$/,
  // a positive money amount, optionally 1-2 decimals, no leading zeros like 007
  amount: /^(0|[1-9]\d*)(\.\d{1,2})?$/,
  // YYYY-MM-DD shape — the real-calendar check happens in validateDate below
  date: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  // letters, with single spaces or hyphens between words ("Eating Out", "Day-to-Day")
  category: /^[A-Za-z]+(?:[ -][A-Za-z]+)*$/,
  // advanced: back-reference that catches a repeated word, e.g. "lunch lunch"
  duplicateWord: /\b(\w+)\s+\1\b/i,
};

// collapse runs of whitespace down to a single space (used right before we save)
export function collapseSpaces(value) {
  return String(value).replace(/\s{2,}/g, " ");
}

export function validateDescription(value) {
  const v = String(value ?? "");
  if (v.length === 0) return { valid: false, message: "Description is required." };
  if (!patterns.description.test(v)) {
    return { valid: false, message: "No leading or trailing spaces." };
  }
  if (v.length > 80) return { valid: false, message: "Keep it under 80 characters." };
  return { valid: true, message: "" };
}

// soft warning, not a hard fail — "Coffee coffee" is allowed but flagged
export function duplicateWordWarning(value) {
  return patterns.duplicateWord.test(String(value ?? ""))
    ? "Heads up: looks like a word is repeated."
    : "";
}

export function validateAmount(value) {
  const v = String(value ?? "").trim();
  if (v.length === 0) return { valid: false, message: "Amount is required." };
  if (!patterns.amount.test(v)) {
    return { valid: false, message: "Use a number like 12 or 12.50 (max 2 decimals)." };
  }
  if (Number(v) <= 0) return { valid: false, message: "Amount must be greater than zero." };
  return { valid: true, message: "" };
}

export function validateDate(value) {
  const v = String(value ?? "").trim();
  if (v.length === 0) return { valid: false, message: "Date is required." };
  if (!patterns.date.test(v)) {
    return { valid: false, message: "Use the format YYYY-MM-DD." };
  }
  // the regex lets through things like 2025-02-30, so check it's a real day
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const real = dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  if (!real) return { valid: false, message: "That date doesn't exist on the calendar." };
  return { valid: true, message: "" };
}

export function validateCategory(value) {
  const v = String(value ?? "").trim();
  if (v.length === 0) return { valid: false, message: "Category is required." };
  if (!patterns.category.test(v)) {
    return { valid: false, message: "Letters only, single spaces or hyphens between words." };
  }
  return { valid: true, message: "" };
}

// validate a whole record at once; returns the per-field errors so the form can show them all.
export function validateRecord(rec) {
  const checks = {
    description: validateDescription(rec.description),
    amount: validateAmount(rec.amount),
    date: validateDate(rec.date),
    category: validateCategory(rec.category),
  };
  const errors = {};
  for (const [field, result] of Object.entries(checks)) {
    if (!result.valid) errors[field] = result.message;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
