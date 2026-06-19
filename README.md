# Student Finance Tracker

A small web app for keeping track of student spending. You add transactions, tag them, and the
dashboard tells you the totals and whether you've gone over your monthly cap. No backend, no
account — everything is saved in the browser with localStorage.

Built with plain HTML, CSS and JavaScript (ES modules). No frameworks.

**Live site:** https://quagrainie1.github.io/student-finance-tracker/

**Chosen theme:** Student Finance Tracker (Theme 1).

## Features

- Add, edit and delete transactions. Each one has a description, amount, category and date,
  plus an id and created/updated timestamps.
- Records show as a sortable table on tablets and desktops, and stack into cards on phones.
- Sort by date, description (A–Z) or amount, ascending or descending.
- Live regex search with a case-insensitive toggle. Matches are highlighted with `<mark>`, and
  a broken pattern never crashes the page — it just tells you it isn't valid yet.
- Dashboard stats: number of records, total spent, the category you've spent the most on, and a
  last-7-days bar chart drawn with CSS.
- Monthly spending cap. While you're under it the status is announced politely; once you go over,
  it's announced assertively so a screen reader interrupts.
- Base currency plus two others with manual exchange rates you set yourself. Pick which currency
  the amounts are shown in.
- Editable categories.
- Everything autosaves to localStorage, so a refresh keeps your data.
- Export to JSON (and CSV), and import JSON back with validation so a bad file can't wipe good data.
- Light and dark theme, remembered between visits.

## Running it

Because it uses ES modules, you need to serve the files over HTTP — opening `index.html` straight
from the file system won't load the modules. From the project folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/ in a browser. Any static server works (the VS Code Live Server
extension is fine too).

To get some data in quickly, go to **Records** and click **Load sample data**, or import
`seed.json` from **Settings → Data → Import JSON**.

## Running the tests

The assertions live in `tests.html`. With the server running, open:

```
http://localhost:8000/tests.html
```

Each check shows up as a green PASS or red FAIL row, with a count at the top. They cover the
validators, the duplicate-word back-reference, the safe search compiler and highlighter, the
stats calculations, the cap logic, the currency conversion and the import validation.

## Regex catalogue

All the validation patterns live in `scripts/validators.js`; the search compiler is in
`scripts/search.js`.

| Field / use | Pattern | Matches | Doesn't match |
|---|---|---|---|
| Description | `^\S(?:.*\S)?$` | `Lunch at cafeteria` | `" leading"`, `"trailing "` |
| Amount | `^(0\|[1-9]\d*)(\.\d{1,2})?$` | `12`, `12.50`, `0.99` | `12.345`, `007`, `-5` |
| Date | `^\d{4}-(0[1-9]\|1[0-2])-(0[1-9]\|[12]\d\|3[01])$` | `2025-09-29` | `2025-13-01`, `2025-9-9` |
| Category | `^[A-Za-z]+(?:[ -][A-Za-z]+)*$` | `Food`, `Day-to-Day` | `Food123`, `Food  Court` |
| **Duplicate word (advanced, back-reference)** | `\b(\w+)\s+\1\b` | `lunch lunch` | `lunch at cafe` |

The date regex on its own would accept impossible days like `2025-02-30`, so `validateDate` also
checks the date is real with a `Date` round-trip.

Search examples you can try in the Records search box (sample data loaded):

- `\.\d{2}\b` — transactions where the amount has cents.
- `(coffee|tea)` — beverages.
- `\b(\w+)\s+\1\b` — descriptions with a repeated word (the seed has "New year brunch brunch").
- `café` with the case-insensitive toggle on — finds the accented entry.

## Keyboard map

The whole app works without a mouse.

| Key | What it does |
|---|---|
| `Tab` / `Shift+Tab` | Move between links, buttons and fields |
| `Enter` (on the skip link) | Jump straight to the main content |
| `Enter` / `Space` | Activate a button, nav link, or sortable column header |
| `Enter` (in the form) | Submit / save the transaction |
| Arrow keys | Move within the sort dropdown and the display-currency dropdown |
| `Enter` on **Edit** | Load that row into the form |
| `Enter` on **Delete** | Ask to confirm, then remove the row |

The first thing in the tab order is the "Skip to main content" link. When you switch sections
with the nav, focus moves to that section's heading.

## Accessibility notes

- Semantic landmarks throughout: `header`, `nav`, `main`, `footer`, and each view is a `section`
  with its own heading under the single page `h1`.
- Every input has a real `<label>`. Errors are linked with `aria-describedby` and announced with
  `role="alert"`, and invalid inputs get `aria-invalid`.
- Status messages (search result count, save/import status, cap status) use `aria-live` regions.
  The cap status switches to `assertive` only when you're over budget.
- The bar chart is decorative (`aria-hidden`); there's a visually hidden list with the same
  numbers for screen readers.
- Visible focus outline on everything interactive. Nothing removes the outline without replacing it.
- Colours are black/cream in light mode and cream/charcoal in dark mode, both above WCAG AA.
- Respects `prefers-reduced-motion` — animations are cut down to nothing when that's set.

## Project structure

```
index.html        # the single-page app
tests.html        # the test report
seed.json         # 12 sample records with edge cases
styles/
  base.css        # tokens, palette, typography, dark theme
  layout.css      # landmarks, nav, responsive grid + breakpoints
  components.css   # cards, table, forms, chart, search highlight
scripts/
  app.js          # controller — nav, form, rendering, events
  state.js        # in-memory records + settings, CRUD
  storage.js      # localStorage + import validation
  validators.js   # the regex catalogue
  search.js       # safe regex compiler + highlighter
  stats.js        # dashboard maths + cap status
  currency.js     # base→display conversion and formatting
docs/
  M1-spec.md      # wireframes, data model, accessibility plan
```

## Data and persistence

Records and settings are saved under the localStorage keys `sft:records` and `sft:settings`, and
written on every change. Amounts are stored in the base currency; showing them in another
currency is just a display conversion using the manual rates.

`seed.json` has 12 records on purpose-built edge cases: a four-figure amount, a sub-dollar amount,
whole numbers and amounts with cents, a leap-day date (2024-02-29), the first and last day of a
year, an accented description, and one with a repeated word.

## Milestones

The commit history follows the seven milestones from the brief (M1 spec → M7 polish), one commit
per milestone.
