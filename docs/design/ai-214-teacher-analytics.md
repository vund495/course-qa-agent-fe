# UI Design — Teacher Analytics (AI-214)

> **Ticket:** AI-214 (parent AI-23) · **Status:** Design
> **Backend contract:** `course-qa-agent-be/docs/design/ai-214-teacher-analytics.md`

This document is the design spec and hand-over reference for the teacher-facing
analytics surface: two charts in a single card, fed by one backend endpoint. It
covers the UI only; the aggregates are specified in the backend doc.

## 1. Purpose and user

The trainer of a class (primary or co-trainer) needs to answer two questions
about their class without reading a transcript:

1. **Are students using the assistant?** — volume over time.
2. **Are the answers good?** — like/dislike distribution.

Both answers sit in one card so the teacher reads volume and quality together
instead of scrolling between two screens. Students never see this surface: the
backend returns `403` for anyone who is not an admin or a trainer of the class,
and the section only renders on the teacher home page.

> **Scope change (2026-11-23).** The original design had three charts plus an
> action-suggestion list. The topic chart and the suggestion list were removed
> at the product owner's request, in both the UI and the backend contract, so
> AC-01 and AC-03 are no longer met. The surface was also moved from its own
> class tab to the teacher home page. See §2 and §11.

## 2. Route and navigation

> **Location change (2026-11-23).** This surface started as its own tab inside a
> class (`/teacher/class/[id]/analytics`). At the product owner's request it was
> moved out to the teacher home page, so a teacher sees Q&A activity across the
> whole workspace without opening a class first. The class tab and the route were
> both deleted; the old URL now returns `404`.

- **No route of its own.** The card renders inside `/teacher/home`, as a section
  titled "Analytics" placed **above** the existing "Content gap" section.
- `app/(shell)/teacher/class/[id]/layout.tsx` no longer registers an `analytics`
  tab — the entry was removed from the `tabs` array.
- `app/(shell)/teacher/class/[id]/analytics/page.tsx` was deleted along with its
  directory. Nothing else in the repo linked to it (`grep "/analytics"` → 0), so
  no redirect is needed and no dead link remains.
- The student class layout has no analytics destination.

## 3. Layout

The home page, top to bottom:

```
┌──────────────────────────────────────────────────────────────┐
│ Welcome back                                                 │
│ ┌── Classes 12 ── Pending requests 3 ──────────────────────┐ │
│ └──────────────────────────────────────────────────────────┘ │
│ Waiting for your approval                                    │
│ ┌──────────────────────────────────────────────────────────┐ │
│ └──────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────┤
│ Analytics                       [ Intro to CS (CS101)   ▾ ]  │
│ Aggregated from this class' Q&A activity.   [7d][30d][90d]   │
│ ┌── Questions over time ────────────────────────────────────┐ │
│ │ ┌────────────────────────────┬──────────────────────────┐ │ │
│ │ │        ╱╲      ╱╲          │ Questions          34    │ │ │
│ │ │   ╱╲  ╱  ╲    ╱  ╲___      │ Answers            34    │ │ │
│ │ │ ──╱  ╲╱    ╲__╱           │ Students          1/1    │ │ │
│ │ │                            │ Web fallback        8    │ │ │
│ │ │ 24/10  01/11  08/11  15/11 │ ──────────────────────── │ │ │
│ │ │ ── Questions  -- Answers   │   ╭─────╮                │ │ │
│ │ │                            │  │ 38%  │                │ │ │
│ │ │                            │   ╰─────╯                │ │ │
│ │ │                            │ ● Helpful        5       │ │ │
│ │ │                            │ ● Not helpful    8       │ │ │
│ │ │                            │ ● No rating     21       │ │ │
│ │ └────────────────────────────┴──────────────────────────┘ │ │
│ └──────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────┤
│ Content gap                                                  │
│ ┌── Explore student learning needs ...   Materials: [ ▾ ] ─┐ │
│ └──────────────────────────────────────────────────────────┘ │
│ ┌── Content Issues Inquiries ──────────────────────────────┐ │
│ └──────────────────────────────────────────────────────────┘ │
│ ┌── Content Issues & Learning Needs ───────────────────────┐ │
│ └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

- **One class picker for both sections.** The dropdown that used to live in the
  Content gap header moved up into the Analytics header and now drives **both**
  cards. Selecting a class re-fetches the analytics aggregate and the content-gap
  dashboard for that class. Content gap no longer has a picker of its own.
- The window selector is a three-button segmented control (`7d / 30d / 90d`)
  inside the card, right-aligned. Default `30d`. It is local to the analytics
  card — the content-gap dashboard has its own backend window and is not affected.
- **One card.** The line chart takes two thirds of the width; the right third is
  a vertical stats column: four headline counters, then the answer-quality
  donut. Below the `lg` breakpoint the two halves stack.
- All copy is English, matching every other teacher page in the app.

## 4. Component scope and file changes

| File | Kind | Responsibility |
|---|---|---|
| `lib/analytics-api.ts` | new | Types mirroring the backend schema + `analyticsApi.getClassAnalytics(classId, days)` |
| `lib/analytics-transform.ts` | new | Pure helpers: `bucketSeries`, `niceScale`, `buildSmoothPath`, `buildAreaPath`, `xPercent`, `yPercent` |
| `lib/analytics-api.test.ts` | new | URL building, `401` → `sessionExpiredError`, `403` → `Error` with `detail` |
| `lib/analytics-transform.test.ts` | new | Bucketing, scale ticks, monotone-cubic overshoot guards |
| `components/teacher/analytics/ClassAnalyticsCard.tsx` | new | The card: fetch state, window selector, chart + stats column. Takes `classId` as a prop |
| `components/teacher/analytics/LineChart.tsx` | new | Hand-rolled SVG line chart (questions + answers), Y axis, hover tooltip, gradient fill, data dots |
| `components/teacher/analytics/DonutChart.tsx` | new | SVG donut for answer quality, with leader-line percentage callouts |
| `app/(shell)/teacher/home/page.tsx` | edit | Adds the Analytics section above Content gap; one `activeClassId` state drives both sections |
| `app/(shell)/teacher/class/[id]/layout.tsx` | edit (removal) | The `analytics` tab entry is gone |
| `app/(shell)/teacher/class/[id]/analytics/page.tsx` | **deleted** | The surface moved to the home page |

**Content gap card, touched for the first time.** Moving the picker up made three
things in `components/teacher/content-gap-overview-card.tsx` redundant or wrong,
so they were removed in the same change:

| Removed | Why |
|---|---|
| `<h1>Content Gap</h1>` and the "Course:" badge | The home page already renders a "Content gap" heading and the picker shows the class. Keeping both duplicated the title twice on one screen |
| The `Time` select | The `timeRange` state was only ever set and displayed — it filtered nothing. Sitting next to the analytics `7d/30d/90d` control it implied a link that did not exist |
| The `lab` and `policies` options in `Materials` | Every record is hardcoded to `materialSet: "lecture"`, so both options always produced an empty table |

Also fixed: the enrichment regex contained 20 literal backspace characters
(`\x08`) where `\b` was intended, so `\bpython\b` could never match. Replaced with
real word boundaries.

## 5. Data and API flow

```
ClassAnalyticsCard (classId prop)
  └─ analyticsApi.getClassAnalytics(classId, days)      lib/analytics-api.ts
       └─ GET /api/classes/{id}/analytics?days=N   (FastAPI)
            └─ ClassAnalytics JSON
  └─ bucketSeries(data.questions_over_time.points) lib/analytics-transform.ts
  └─ <LineChart points={bucketed} />
  └─ <DonutChart quality={data.answer_quality} />
```

- **Every displayed number comes from the response.** The card never sums
  `points` to show a total. This is AC-02: the client must not re-derive an
  aggregate the backend already computed.
- The API client mirrors `lib/content-gap-api.ts`: token from `AUTH_TOKEN_KEY`,
  `sessionExpiredError()` on `401`, `Error(detail)` on any other non-2xx.
- `bucketSeries` exists because a 90-day window would otherwise draw 90 points
  into a ~600 px chart. It downsamples to at most 30 buckets and **preserves the
  sum**, so the chart shape changes but no data is lost.
- Because the card takes `classId` as a prop instead of reading `useParams()`, it
  is not tied to a URL. That is what let it move from a class route to the home
  page without changing any of its internals.

## 6. States and edge cases

| State | Trigger | Rendering |
|---|---|---|
| `loading` | initial fetch, or window/class change | One skeleton card (`animate-pulse`), the window selector stays interactive |
| `loaded` | `200` with `is_empty === false` | The single card: line chart + stats column with the donut |
| `empty` | `200` with `is_empty === true` | Empty card: "No activity in this class in the last N days." + the window selector stays visible so the teacher can widen it. **Not** an error screen (AC-04) |
| `error` | network failure, `403`, `404`, `5xx` | Error card with the message and a `Retry` button, mirroring `student/class/[id]/syllabus/page.tsx` |

Edge cases:

- **Zero ratings.** `answer_quality.helpful + not_helpful === 0`. The donut
  shows "No ratings yet." instead of a `0%` that would read as "everyone hates
  it".
- **All-zero series.** `niceScale([0, 0, 0])` still returns whole-number ticks, so
  the line chart draws a flat line on the baseline rather than `NaN` coordinates.
- **Window change while a request is in flight.** The `useEffect` carries a
  `cancelled` flag; a stale response never overwrites a newer one.
- **Class change while a request is in flight.** The card is keyed on
  `activeClass.id` by the home page, so switching classes remounts it and the
  in-flight response for the previous class is discarded.
- **`403`.** The card must not render any data. It shows the error card with the
  backend `detail`, which is the same behaviour as every other teacher route.
- **No classes at all.** The home page renders neither section; there is nothing
  to pick and no empty card to explain.

## 7. Why hand-rolled SVG, not a chart library

The repo has no chart dependency today. Adding one for a single card costs
bundle size, a new upgrade surface and a new source of theme bugs, for two
charts that are each under 320 lines of SVG:

- **Line chart** — one `<path>` per series inside a `viewBox="0 0 100 100"` with
  `preserveAspectRatio="none"`. Responsive without measuring the container, so no
  `useEffect`, no `ResizeObserver`, no layout shift. The Y axis labels and hover
  markers are HTML positioned by percentage, **not** SVG shapes: a non-uniform
  viewBox stretch would render an SVG `<circle>` as an ellipse.
- **Donut** — explicit `<path>` arcs, not `stroke-dasharray` on a `<circle>`. The
  real circumference (`2π × 15.9155 = 99.9997`) never equals the nominal 100 the
  dash values derive from, and that sub-pixel mismatch leaves a visible notch at
  the seam.

**Limits we accept:** no zoom, no animation beyond CSS transitions. The card is a
report, not an exploration tool. Hover is the one interaction, because reading an
exact daily count off a line — or telling three arcs apart at 10% — is otherwise
guesswork.

**Donut hover.** Pointing at an arc (or its legend row) lifts it: the stroke
thickens from 6 to 8 viewBox units, the colour brightens within the same hue, the
arc is repainted last so its extra thickness is not clipped by a neighbour, and
the other two fade to `opacity: 0.3`. The dimming is what actually creates the
"in front" impression — brightness alone would not, because the grey "No rating"
arc is already the lightest of the three. The leader line and its percentage
follow the same state (thicker line, larger text), and `pointerEvents="none"` on
the callout group keeps the thin line from stealing the hover from the arc it
points at.

Hover is a mouse-only enhancement: the `role="img"` label and the `sr-only` table
still carry the full data, so nothing is lost for keyboard or screen-reader users.

**Smooth curves.** The line is a monotone cubic (Fritsch–Carlson), not a plain
Catmull–Rom spline. A plain spline overshoots between a low day and a spike and
would draw a negative question count, which violates AC-02's "the chart shows
what the backend computed". The clamp (`m[i] = 0` at a local extremum) and the
`magnitude > 9` rescale are both required; removing either reintroduces the
overshoot, and both are covered by unit tests.

## 8. Colour

The donut colours are **semantic, not decorative**, and deliberately hardcoded
rather than taken from `--chart-1..3`:

| Use | Colour | Why this value |
|---|---|---|
| Helpful | `#137A4B` | The same green the app already uses for a resolved ticket and a passed quiz |
| Not helpful | `#C4644C` | `--destructive`, the app's existing "bad" colour |
| No rating | `#A0A0A0` | `--ink-muted`; an absence of signal, not a verdict |

The previous version derived all three from `--chart-1..3`, which is a grey ramp
— three shades of grey for "good / bad / unknown" carries no meaning. The shared
token was left untouched because it is used app-wide.

The line chart uses `--foreground` for the questions series and
`--muted-foreground` for answers, so it follows the active theme. Card chrome
uses the same neutral palette as the rest of the app (`#111111` text, `#5A5A5A`
secondary, `#DADADA` border, `#EDEDED` divider). Gridlines are `#DADADA` at 1px
with a `#CFCFCF` baseline — darker than the original 0.3px `--border`, which was
invisible on a projector.

**Verification:** toggle the `dark` class on `<html>` in DevTools and confirm the
line chart is still readable. The donut keeps its semantic colours in both themes
on purpose; the app is effectively light-only today, so a dark-specific palette
would be untested guesswork.

## 9. Accessibility

- Each chart root carries `role="img"` and a descriptive `aria-label`, e.g.
  `"Questions over time in the last 30 days"`.
- Each chart also renders a visually hidden `<table>` with the underlying
  numbers, so a screen reader can read the data instead of a picture. The table
  uses Tailwind's `sr-only` utility.
- The window selector is a real `<button>` group with `aria-pressed` on the
  active option, not styled `<div>`s.
- The class picker is the shared `AppSelect`, which already exposes a labelled
  combobox; its `aria-label` reads "Select class for analytics and content gap"
  so the scope of the control is explicit.
- Focus rings come from the existing Tailwind defaults; no custom outline is
  removed.

## 10. Test plan

**Unit (vitest, no DOM):**

| File | Cases |
|---|---|
| `lib/analytics-api.test.ts` | URL contains `days=7` / `days=90`; `401` throws `sessionExpiredError`; `403` throws `Error` carrying `detail`; class id is URL-encoded |
| `lib/analytics-transform.test.ts` | `bucketSeries` 90 → ≤30 buckets with the same total; `bucketSeries` 5 → same reference; `niceScale` returns whole-number ticks with step ≥ 1; monotone-cubic overshoot guards (`[0,30,31,32]`, `[0,50,51,52,53]` must not dip below 0); area baseline; `xPercent` padding |

**Build:** `npm run build` must pass with no new warnings.

**Manual (`npm run dev`):**

1. Open `/teacher/home` → the Analytics section renders above Content gap.
2. Change the class picker → **both** the analytics card and the content-gap
   card switch to the chosen class.
3. Switch `7d → 30d → 90d` → numbers and the number of line-chart points change.
4. Pick a class with no chat → empty state, not an error screen.
5. Kill the network and press Retry → error card, no crash.
6. Hover the line chart → tooltip shows the date and both counts.
7. Hover each donut arc → it thickens and brightens, the other two fade, and its
   percentage callout grows. Hovering a legend row highlights the matching arc.
8. Open `/teacher/class/{id}/analytics` directly → `404` (route removed).
9. Confirm the class tab bar no longer shows an "Analytics" tab.
10. Toggle `.dark` on `<html>` → the line chart remains readable.
11. Zoom to 200% → layout does not break.

## 11. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| The card shows only volume and quality; topic breakdown and action suggestions were removed on 2026-11-23 | **AC-01 and AC-03 are no longer met at the UI layer**; the backend no longer returns `top_topics` or `suggestions` either | Scope change requested by the product owner; needs mentor re-approval before merge |
| The surface moved from a class tab to the home page on 2026-11-23 | **AC-01 says "the analytics page"**; it is now a section on `/teacher/home` | Same scope change; needs mentor re-approval of the deliverable location |
| Two design languages now sit on one screen | The analytics card uses `rounded-lg` / `#DADADA` / `#111111`; the content-gap card uses `rounded-2xl` / `#E5E7EB` / `#0F172A`. They read as two different apps | Accepted for now; unifying them is a separate styling ticket |
| The home page now makes one extra request per class change | Analytics (~110 ms p95 at 30 d) plus the content-gap dashboard, which is the heavier of the two | Content gap is cached server-side for 30 minutes; the skeleton state covers the first paint |
| The home page is long once both sections render | Content gap alone is a 20-row table, so the teacher scrolls past the analytics card to reach it | Accepted; the analytics section was placed first because it is the shorter summary |
| `days` window semantics | A teacher may expect "last 30 days" to include today | The backend calendar-aligns the window and returns `window.from` / `window.to` |
| Hand-rolled SVG | No zoom | Accepted (§7); revisit only if a ticket asks for interactive charts |
| Donut hover is mouse-only | Keyboard users cannot trigger the highlight | The `role="img"` label and the `sr-only` table carry the full data, so the highlight is decoration, not information |
| A very small arc is hard to hit | At 10% the "Not helpful" arc is ~10 px wide on screen | The stroke thickens to 8 units on hover, and the legend row is an equally valid hover target |
| 90-day window is the slowest request (~400 ms p95) | Slight delay on first load | Skeleton state covers it; the backend benchmark is recorded in the API design doc §8 |

## 12. Branch and merge-request convention

- Design doc: `features/Design_TeacherAnalytics` (one commit).
- Implementation: `features/Implementation_TeacherAnalytics` (one commit).
- Both target `main` via GitLab merge request; GitHub is synced from GitLab,
  never pushed to directly.
