# M1 — Spec, Wireframes & Accessibility Plan

Student Finance Tracker. A small app for keeping track of where my money goes during the
semester. Add transactions, see a few stats, search through them, set a spending cap. Everything
lives in the browser (localStorage), no backend.

This document is the M1 deliverable: what I'm building, rough sketches per screen size, the data
model, and how I'm going to keep it accessible.

## Purpose

I wanted something I'd actually use as a student. Log a transaction (lunch, bus pass, a
textbook), tag it with a category, and then look back at the month. The cap feature is the part
I care about most — tell me when I've gone over budget, and announce it loud enough that a screen
reader user hears it too.

Contact:
- GitHub: https://github.com/quagrainie1
- Email: f.michael@alustudent.com

## Pages / Sections

It's a single page. The nav switches which `<section>` is visible — no full page reloads, and
the URL hash tracks the active view so back/forward and refresh behave.

1. **About** — what the app does + my contact links.
2. **Dashboard** — total records, total spent, top category, a last-7-days bar chart, cap status.
3. **Records** — the list of transactions. Table on wider screens, cards on phones. Sort + search.
4. **Add / Edit** — the form. Same form does both; editing just pre-fills it.
5. **Settings** — categories, currency + manual rates, monthly cap, theme, import/export, reset.

`tests.html` is a separate page that runs assertions on the validators and the search compiler.

## Wireframes

Text sketches. Mobile-first, so the 360px layout is the "real" one and the others are how it
opens up.

### ~360px (phone) — single column, cards

```
+------------------------------------+
| [skip to content]                  |
| ☰  Finance Tracker                 |  <- header
+------------------------------------+
| About Dashboard Records Add Set..  |  <- nav, scrolls sideways if tight
+------------------------------------+
| Records                            |  <- h2 of active section
| [ search pattern...........] [Aa]  |  <- regex search + case toggle
| Sort: (Date v)                     |
|                                    |
|  +------------------------------+  |
|  | Lunch at cafeteria           |  |  <- one record = one card
|  | $12.50   Food   2025-09-25   |  |
|  | [Edit] [Delete]              |  |
|  +------------------------------+  |
|  +------------------------------+  |
|  | Bus pass ...                 |  |
|  +------------------------------+  |
+------------------------------------+
| (c) 2026  ·  About  ·  GitHub      |  <- footer
+------------------------------------+
```

### ~768px (tablet) — table appears, nav sits in a row

```
+----------------------------------------------------------+
| Finance Tracker                          [skip to content]|
| About | Dashboard | Records | Add/Edit | Settings         |
+----------------------------------------------------------+
| Records                                                   |
| [ search.................. ] [x] case-insensitive   12 hits|
| +-------------------------------------------------------+ |
| | Description ^v | Amount ^v | Category | Date ^v | ... | |
| |---------------------------------------------------------|
| | Lunch at cafeteria | $12.50 | Food | 2025-09-25 |Edit | |
| | Bus pass           | $45.00 | Trans | 2025-09-20 |Edit | |
| +-------------------------------------------------------+ |
+----------------------------------------------------------+
```

### ~1024px (desktop) — dashboard and records can share width

```
+---------------------------------------------------------------+
| Finance Tracker                                                |
| About | Dashboard | Records | Add/Edit | Settings              |
+---------------------------------------------------------------+
| Dashboard                                                      |
| +-----------+ +-----------+ +-----------+  cap: $400/mo        |
| | Records   | | Spent     | | Top cat   |  Spent $312 — $88    |
| |    24     | | $312.40   | | Food      |  left  (live region) |
| +-----------+ +-----------+ +-----------+                      |
| Last 7 days                                                    |
|   ▁ ▃ ▅ ██ ▂ ▆ ▁    <- CSS bar chart                          |
+---------------------------------------------------------------+
```

## Data Model

Each record:

```js
{
  id: "txn_0001",          // unique, zero-padded sequence
  description: "Lunch at cafeteria",
  amount: 12.50,           // stored in the BASE currency
  category: "Food",
  date: "2025-09-29",      // YYYY-MM-DD, the day it happened
  createdAt: "2026-06-19T21:02:00.000Z",   // ISO, set once
  updatedAt: "2026-06-19T21:02:00.000Z"    // ISO, bumped on every edit
}
```

Settings object (also persisted):

```js
{
  baseCurrency: "USD",
  rates: { USD: 1, EUR: 0.92, GHS: 11.8 },   // relative to base
  categories: ["Food","Books","Transport","Entertainment","Fees","Other"],
  monthlyCap: 400,
  theme: "light"
}
```

Storage: localStorage keys `sft:records` (array) and `sft:settings` (object). Saved on every
change. Amounts are always kept in the base currency so converting to EUR/GHS is purely a display
thing — switch the base back and the numbers are unchanged.

JSON import/export ships the records array. On import I validate the shape before touching state
so a bad file can't wipe good data.

## Regex Catalog

Four validation rules plus one advanced pattern (back-reference).

| # | Field | Pattern | What it does |
|---|-------|---------|--------------|
| 1 | Description | `^\S(?:.*\S)?$` | no leading/trailing spaces (doubles get collapsed on save) |
| 2 | Amount | `^(0\|[1-9]\d*)(\.\d{1,2})?$` | money, up to 2 dp, no leading zeros |
| 3 | Date | `^\d{4}-(0[1-9]\|1[0-2])-(0[1-9]\|[12]\d\|3[01])$` | YYYY-MM-DD shape (+ real-date check) |
| 4 | Category | `^[A-Za-z]+(?:[ -][A-Za-z]+)*$` | letters, single spaces/hyphens between words |
| 5 | **Duplicate word (advanced)** | `\b(\w+)\s+\1\b` | back-reference, warns on "lunch lunch" |

Search uses a safe compiler — whatever the user types is fed to `new RegExp` inside try/catch, so
a half-typed pattern like `(` doesn't throw. Case-insensitive is a toggle. Example searches I'll
document: `\.\d{2}\b` (has cents), `(coffee|tea)` (beverages), `\b(\w+)\s+\1\b` (repeated word).

## Accessibility Plan

This is graded heavily and it's the right thing to do, so it's planned from the start rather than
bolted on at M7.

- **Landmarks & headings.** One `<header>`, `<nav>`, `<main>`, `<footer>`. Each view is a
  `<section>` with its own `<h2>` under the single page `<h1>`. No skipped heading levels.
- **Skip link.** First thing in tab order: "Skip to main content" jumping to `<main>`.
- **Section switching.** Activating a nav item shows that section, sets `aria-current="page"` on
  the link, and moves focus to the new section's heading so keyboard users land in the right place.
- **Forms.** Every input has a real `<label>`. Errors are tied to inputs with `aria-describedby`
  and announced through `role="alert"`. Invalid inputs get `aria-invalid="true"`.
- **Live regions.** Search result count = polite. Save / import status = polite. Cap status =
  polite while under budget, assertive once it's exceeded (so it interrupts).
- **Focus visible.** Clear focus ring on every interactive element — never `outline: none` with
  nothing to replace it.
- **Contrast.** Warm palette (ambers/creams) with black text and black accents. Black on cream is
  well past WCAG AA; I'll check the amber shades against both black and white.
- **Keyboard only.** Whole flow works without a mouse: navigate, add, edit, sort (Enter/Space on
  the header buttons), search, delete (with a confirm), import/export.

## Breakpoints

Mobile-first base styles, then `min-width` media queries at roughly **360px**, **768px**, and
**1024px**. The big structural change is records: stacked cards on small screens, a real `<table>`
from the tablet breakpoint up.
