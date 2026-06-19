// search.js
// The regex search. compileRegex never throws on a half-typed pattern, and highlight
// wraps matches in <mark> while keeping the output safe to drop into innerHTML.

// Turn the user's text into a RegExp, or null if it's empty / not valid (yet).
export function compileRegex(input, flags = "i") {
  if (!input) return null;
  try {
    return new RegExp(input, flags);
  } catch {
    return null;
  }
}

// escape HTML so a record's text (or a "<" the user searched for) can't inject markup
function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]
  ));
}

// Highlight every match of `re` inside `text`. Always escapes first, so the result is
// safe HTML. Returns the escaped text untouched when there's no pattern.
export function highlight(text, re) {
  const safe = escapeHtml(text ?? "");
  if (!re) return safe;
  // make sure we replace every match, not just the first
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  return safe.replace(g, (m) => (m.length ? `<mark>${m}</mark>` : m));
}

// Does a record match the pattern? We test against the fields a user would search.
export function recordMatches(rec, re) {
  if (!re) return true;
  const hay = `${rec.description} ${rec.category} ${Number(rec.amount).toFixed(2)} ${rec.date}`;
  re.lastIndex = 0;   // reset in case the regex is global
  return re.test(hay);
}
