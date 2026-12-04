# UI Design — Skills You Will Gain on the Syllabus Page (AI-209)

> **Ticket:** AI-209 · **Status:** Design (UI)
> **Backend story:** AI-209 (*Show the skills a course delivers on the syllabus page*)
> **Companion API design:** `course-qa-agent-be/docs/design/ai-209-skills-on-syllabus.md`
> **Endpoint contract:** `GET /api/skills/me/classes` (shipped by AI-205, unchanged)

This document specifies the frontend design for a new **"Skills you will gain"** block on
the student syllabus page. It is a read-only display of the skills the trainer has
assigned to the class.

---

## 1. Purpose and users

- **Student:** opens the syllabus page and, after reading the roadmap and the approved
  materials, sees which competencies the course prepares them to demonstrate.
- **No other role:** the endpoint is student-only (`_require_student`). A trainer or admin
  who reaches the page gets a `403` from the API and the block shows its error state.

The block answers a question the page does not answer today:

| Existing block | Question it answers |
|---|---|
| `SyllabusRoadmap` | *Which chapters does this course cover?* |
| `Materials` | *Which documents are approved?* |
| **Skills you will gain** (new) | ***What will I be able to do when I finish?*** |

---

## 2. Routes and touchpoints

| Route | Touchpoint | Role | Description |
|---|---|---|---|
| `/student/class/[id]/syllabus` | **Last section** | Student | Renders `<SkillsYouWillGain classId={id} />` **after** the Materials section |
| `components/skills/skills-you-will-gain.tsx` | New component | Student | Fetches, filters to the mounted class, groups by skill group, renders cards |
| `lib/skill-profile-api.ts` | Type + client | — | `StudentClassSkill` gains `description`; `skillProfileApi.myClasses()` already exists |

### Placement — end of page

The block is the **last element** of the page. The order is:

```
SyllabusRoadmap
Materials
SkillsYouWillGain     ← new, end of page
```

Rationale: the student reads the roadmap (what is taught), then the materials (what to
study), and finally the outcome (what they will be able to do). Putting the outcome last
reads as a conclusion rather than an interruption.

The component owns its own top margin (`mt-8`) because it is the final block and must not
rely on the page wrapper for spacing.

---

## 3. Layout and behaviour

### Section header

```
┌──────────────────────────────────────────────────────────────┐
│ Skills you will gain                          3 skills       │
│ Core competencies this course prepares you to demonstrate.   │
└──────────────────────────────────────────────────────────────┘
```

- `h3` heading, `aria-labelledby` on the wrapping `<section>`.
- Count badge on the right: `1 skill` / `N skills`.
- One-line subtitle explaining what the block is.

### Grouped card grid

Skills are **grouped by `group_name`** with one heading per group. Within a group, cards
sit in a two-column grid on `md` and above, one column below.

```
C/C++ & LOW-LEVEL SYSTEMS PROGRAMMING
┌────────────────────────────┐ ┌────────────────────────────┐
│ CMake (C++ Build Tool)     │ │ Object-Oriented Systems    │
│ CMake is an open-source,   │ │ Object-Oriented Systems    │
│ cross-platform family of…  │ │ Design in C++ addresses…   │
└────────────────────────────┘ └────────────────────────────┘
```

**Why group into headings instead of a pill on every card.** The real data for class
`8f4d1566` has all three assigned skills in the *same* group. A per-card group pill would
repeat the same long string three times — visual noise that the eye has to skip. One
heading carries the same information once and reads better. This also keeps the card
itself to two lines of content.

**Description is clamped to two lines.** Real `skill.description` values run to roughly
250 characters (measured on `CPP_CMAKE`). AC-02 asks for a *short* description. Use
`line-clamp-2`, which truncates at a line boundary and stays responsive — never
`slice()`, which cuts mid-word.

**A skill with no description** renders its card with the name only. No placeholder text,
no empty paragraph.

### Design tokens

All values come from the existing project palette, matching the Materials card directly
above.

| Element | Classes |
|---|---|
| Section wrapper | `mt-8 space-y-3` |
| Header card | `rounded-lg border border-[#DADADA] bg-white px-4 py-3.5` |
| Heading | `text-[14px] font-bold text-[#111111]` |
| Subtitle | `text-[13px] text-[#5A5A5A] mt-0.5` |
| Count badge | `text-[12.5px] text-[#5A5A5A]` |
| Group heading | `text-[11px] font-bold uppercase tracking-wide text-[#6F6F6F]` |
| Skill card | `rounded-lg border border-[#DADADA] bg-white p-4` |
| Skill name | `text-[13.5px] font-semibold text-[#111111]` |
| Skill description | `text-[12.5px] leading-relaxed text-[#5A5A5A] line-clamp-2` |
| Grid | `grid grid-cols-1 gap-3 md:grid-cols-2` |

> **Do not use** `var(--link)`, `var(--success)`, `var(--content)`, or
> `var(--placeholder)`. None of these exist in this repository (verified by grepping every
> `*.css` file). A prototype that used them renders with missing colours.

---

## 4. States

The component distinguishes **five** states. Three of them are easy to conflate; keeping
them separate is the main correctness requirement of this component.

| State | Condition | UI |
|---|---|---|
| **Loading** | first fetch in flight | Muted line: `Loading skills.` (no skeleton — avoids layout shift) |
| **Error** | fetch threw | Red-accented box with the message and a `Retry` button |
| **Not enrolled** | `classes.find(...)` returned `undefined` | Light notice (same as empty) — **not** an error |
| **Empty** | class found, `skills.length === 0` | Light notice: `No skills have been assigned to this class yet.` |
| **Populated** | at least one skill | Grouped card grid |

### Why "not enrolled" is not an error

`GET /api/skills/me/classes` returns **every class the caller is enrolled in**. If the
student is not enrolled in the class whose syllabus they opened, that class is simply
absent from the array. That is a normal `200` response, not a failure — so it must render
the same light notice as an empty class, never the red error box.

### Empty notice (AC-05)

```tsx
<p className="rounded-lg border border-dashed border-[#DADADA] bg-white px-4 py-6 text-center text-[13px] text-[#5A5A5A]">
  No skills have been assigned to this class yet.
</p>
```

Dashed border, muted text, no icon, no colour. This is the "light notice" AC-05 asks for.

### Error state

Reuses the pattern already in `app/(shell)/student/class/[id]/syllabus/page.tsx`:

```tsx
<div className="rounded-lg border border-[#DFB2A6] bg-[#F7F7F7] p-6 text-center text-[13px]">
  <p className="text-[#9D4C38]">{message}</p>
  <button onClick={retry} className="mt-2 font-semibold text-[#111111] hover:underline">
    Retry
  </button>
</div>
```

---

## 5. Data and API flow

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant Page as Syllabus Page
    participant Block as SkillsYouWillGain
    participant API as skillProfileApi.myClasses
    participant BE as GET /api/skills/me/classes

    S->>Page: open /student/class/{id}/syllabus
    Page->>Block: mount with classId
    Block->>API: myClasses()
    API->>BE: GET with Bearer token
    BE-->>API: 200 { classes: [...] }
    API-->>Block: StudentClassSkillClasses
    Block->>Block: classes.find(c => c.class_id === classId)
    alt class found with skills
        Block-->>S: grouped card grid
    else class found, no skills
        Block-->>S: light notice (AC-05)
    else class absent (not enrolled)
        Block-->>S: light notice
    end

    opt request fails
        BE-->>API: 401 / 403 / network error
        API-->>Block: throws
        Block-->>S: error box + Retry
    end
```

### TypeScript data contract

`lib/skill-profile-api.ts` — one field added to an existing type:

```typescript
export type StudentClassSkill = {
  skill_id: string;
  code: string;
  name: string;
  group_name: string | null;
  description: string | null;   // ← added by AI-209
  assessed: boolean;
  status: AttainmentStatus;
  level: SkillLevel | null;
  attained_at: string | null;
};
```

The client method already exists and is unchanged:

```typescript
myClasses: () => apiFetch<StudentClassSkillClasses>("/api/skills/me/classes"),
```

### Why filtering happens on the client

The endpoint returns every enrolled class because the profile page needs all of them.
The syllabus page needs exactly one. Narrowing the endpoint would change AI-205's
contract and risk conflicting with its owner, so the component filters:

```ts
const mine = payload.classes.find((c) => c.class_id === classId);
```

One line, no downside at this scale — a student takes a handful of classes.

---

## 6. Component structure

`components/skills/skills-you-will-gain.tsx`

```tsx
"use client";

interface SkillsYouWillGainProps {
  classId: string;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; skills: StudentClassSkill[] };

export function SkillsYouWillGain({ classId }: SkillsYouWillGainProps) { ... }
```

### State machine

A single `LoadState` union plus an `attempt` counter for Retry. Deriving the whole UI from
one state object keeps the five states mutually exclusive by construction.

```tsx
const [state, setState] = React.useState<LoadState>({ kind: "loading" });
const [attempt, setAttempt] = React.useState(0);

React.useEffect(() => {
  let cancelled = false;
  void (async () => {
    try {
      const payload = await skillProfileApi.myClasses();
      if (cancelled) return;
      const mine = payload.classes.find((c) => c.class_id === classId);
      setState({ kind: "ready", skills: mine?.skills ?? [] });
    } catch (err) {
      if (cancelled) return;
      setState({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to load skills.",
      });
    }
  })();
  return () => {
    cancelled = true;
  };
}, [classId, attempt]);
```

> **ESLint constraint.** The repo enables `react-hooks/set-state-in-effect`, which forbids
> a synchronous `setState` at the top of an effect. Every `setState` above sits **after**
> an `await`, so the rule is satisfied. Do not add a synchronous reset before the fetch.

### Grouping

```tsx
const grouped = React.useMemo(() => {
  if (state.kind !== "ready") return [];
  const map = new Map<string, StudentClassSkill[]>();
  for (const skill of state.skills) {
    const key = skill.group_name ?? "Other";
    const bucket = map.get(key);
    if (bucket) bucket.push(skill);
    else map.set(key, [skill]);
  }
  return [...map.entries()];
}, [state]);
```

Skills with `group_name === null` fall into an `"Other"` bucket so they are never dropped.

---

## 7. Accessibility

- The wrapping `<section>` carries `aria-labelledby` pointing at the `h3`'s `id`.
- The count badge is plain text, so a screen reader announces it as part of the heading
  region.
- Group headings are real `<h4>` elements, giving the block a navigable heading outline:
  `h3` (block) → `h4` (group) → card name as text.
- No interactive elements inside the cards, so no focus management is needed.
- Colour contrast: `#111111` on white and `#5A5A5A` on white both exceed WCAG AA for
  their sizes.

---

## 8. Test plan

`components/skills/skills-you-will-gain.test.tsx`, following the existing pattern in
`features/profile/student-skills-section.test.tsx` (jsdom + `createRoot` + `act`).

| # | Test | Asserts |
|---|---|---|
| 1 | `renders skills grouped by group name` | Two group headings, three cards |
| 2 | `shows the skill description` | Description text present in the DOM |
| 3 | `renders the light notice when the class has no skills` | `No skills have been assigned…` |
| 4 | `filters to the mounted class only` | A skill from another class does **not** appear |
| 5 | `renders the empty notice when the student is not enrolled` | Light notice, not the error box |
| 6 | `shows an error with a retry button when the request fails` | Retry button present |
| 7 | `handles a null description without breaking` | Card renders with name only |

---

## 9. Risks

| Risk | Mitigation |
|---|---|
| Endpoint returns every class → wrong class shown | Explicit `find(c => c.class_id === classId)`; test #4 guards it |
| `description` is `null` for some skills | Optional render; test #7 guards it |
| Long descriptions blow up card height | `line-clamp-2` |
| Student not enrolled shows an error instead of a notice | Separate `ready` state with `skills: []`; test #5 guards it |
| `setState` in effect trips ESLint | All `setState` calls sit after `await` |
| Prototype colours do not exist in the repo | Token table in §3 lists only verified classes |

---

## 10. Acceptance Criteria Mapping

| Jira AC | Implementation | Status |
|---|---|:---:|
| **AC-01** | Syllabus page has a "Skills you will gain" block | **This doc** — component + placement |
| **AC-02** | Each skill shows name, group and a short description | **This doc** — group heading + `line-clamp-2`; backend field from companion doc |
| **AC-03** | Unit shown alongside a skill | **Out of scope** — no `skill ↔ unit` link exists |
| **AC-04** | Students see the block on their own syllabus page | **This doc** — client filters to `classId` |
| **AC-05** | A class with no skills shows a light notice | **This doc** — dashed-border notice |
| **AC-06** | Existing syllabus sections unchanged | **This doc** — page diff is +2 lines, 0 removed |
| **AC-07** | Screenshot attached | **Out of scope** — by decision of the implementer |
| **AC-08** | `npm run build` and `npm test` stay green | Phase 10–11 |
