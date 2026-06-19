// stats.js
// The numbers behind the dashboard: totals, the busiest category, the last-7-days
// breakdown, and where you stand against the monthly cap. All pure functions so the
// "today" argument can be fixed in tests.

function isoDate(d) {
  // local YYYY-MM-DD (toISOString would shift by timezone)
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function summary(records) {
  const count = records.length;
  const total = records.reduce((sum, r) => sum + Number(r.amount), 0);
  return { count, total, topCategory: topCategory(records) };
}

// the category with the most money spent against it (not just the most rows)
export function topCategory(records) {
  if (records.length === 0) return null;
  const totals = {};
  for (const r of records) totals[r.category] = (totals[r.category] || 0) + Number(r.amount);
  let best = null, bestVal = -Infinity;
  for (const [cat, val] of Object.entries(totals)) {
    if (val > bestVal) { best = cat; bestVal = val; }
  }
  return best;
}

// seven buckets, oldest first, ending on `today`
export function lastNDays(records, n = 7, today = new Date()) {
  const buckets = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    buckets.push({ date: isoDate(d), label: WEEKDAYS[d.getDay()], total: 0 });
  }
  const byDate = new Map(buckets.map((b) => [b.date, b]));
  for (const r of records) {
    const bucket = byDate.get(r.date);
    if (bucket) bucket.total += Number(r.amount);
  }
  return buckets;
}

// total spent in the same calendar month as `today`
export function monthTotal(records, today = new Date()) {
  const prefix = isoDate(today).slice(0, 7); // YYYY-MM
  return records
    .filter((r) => String(r.date).slice(0, 7) === prefix)
    .reduce((sum, r) => sum + Number(r.amount), 0);
}

// Compare this month's spend to the cap. The `urgent` flag drives whether the dashboard
// announces the message politely or assertively.
export function capStatus(spent, cap) {
  if (!cap || cap <= 0) {
    return { state: "none", urgent: false, message: "No monthly cap set." };
  }
  const remaining = cap - spent;
  if (remaining >= 0) {
    return {
      state: "under", urgent: false, remaining,
      message: `Spent ${spent.toFixed(2)} of ${cap.toFixed(2)} this month — ${remaining.toFixed(2)} left.`,
    };
  }
  const over = Math.abs(remaining);
  return {
    state: "over", urgent: true, overage: over,
    message: `Over budget: spent ${spent.toFixed(2)} of ${cap.toFixed(2)}, that's ${over.toFixed(2)} over.`,
  };
}
