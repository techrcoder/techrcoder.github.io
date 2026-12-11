# Design System — "Signal & Ledger"

A market-terminal × editorial visual system. It signals both sides of Rohan's profile at once:
the **finance track** (hedge fund / VC / PE / IB exposure — Capstone, Bank of Ireland LAF, TVP, TIS)
and the **AI/builder track** (AI for Business, Assisty, Read-Rack, LLM tooling).

The metaphor: a premium financial publication typeset on a trading terminal.
Editorial serif headlines and monospace market-data accents on an ink-dark or warm paper canvas.
The palette follows the visitor's device setting through `prefers-color-scheme`.

---

## Goals (unchanged from previous iterations)

1. Signal professional credibility to finance recruiters (clean, substantive, easy to reach Experience)
2. Show the full picture — projects, photography, journal, personality

---

## Core Tokens (`styles/tokens.css` is the single source of truth)

| Role | Token | Value | Notes |
|---|---|---|---|
| Canvas | `--ink-0` | `#080b0c` | page background + faint chart-grid texture |
| Band | `--ink-1` | `#0d1214` | ticker, footer, alternate sections |
| Surface | `--ink-2` | `#11171b` | cards |
| Elevated | `--ink-3` | `#19212a` | card hover |
| Text | `--paper` | `#ede6d8` | warm ivory — never pure white |
| Muted | `--paper-dim` | `#b1ac9f` | body text |
| Faint | `--paper-faint` | `#969184` | mono micro-labels |
| Accent | `--green` | `#34d399` | market green: up-ticks, links, live states, active nav |
| Accent 2 | `--gold` | `#d9a441` | editorial gold: `<em>` serif italics, pull-quote rule |
| Desks | `--desk-fin` / `-build` / `-paris` / `-notes` | `#3fd39a` / `#86a9f5` / `#f0906d` / `#e2b24f` | one color per kind of work, each with `-soft` (9%) and `-border` (35%) variants |
| Page accent | `--accent` | `var(--green)` | set per page by `body[data-page]`; see Desks |
| Hairlines | `--hairline` / `--hairline-strong` | 10% / 24% ivory | all borders |

The table shows the dark palette. The light palette keeps the same token roles on warm paper
(canvas `#f6f2e8`, surface `#fffcf5`, text `#17211f`, green `#00664a`; desks `#00664a` / `#1e4f9c` /
`#a3401f` / `#7d5408`). Photo caption colors are shared across both modes. Every text token and
desk color is at least 4.5:1 on canvas and surface in both modes; check with
`python3 .claude/scripts/contrast.py` after touching `tokens.css`.

**Typography**
- Display: **Fraunces** (variable, optical sizing) — all h1/h2/h3, footer name, stat values, detail-view body prose
- Body/UI: **Inter**
- Data: **IBM Plex Mono** — every label, date, tag, nav link, ticker item, status chip (uppercase + `--tracking-mono`)
- `<em>` renders as gold Fraunces italic — the signature emphasis. Use on 1–2 words max per headline.

**Fonts load via `style.css` @imports** (rsms Inter + Google Fonts Fraunces/IBM Plex Mono).

---

## Signature Components (`styles/components.css`)

- **Ticker** — thin marquee strip at the very top of every page; mono uppercase "positions"
  (`.ticker > .ticker-track > .ticker-item`, ▲ in `.up`). JS duplicates the track for a seamless loop;
  paused on hover; disabled under `prefers-reduced-motion`. Same items on every page.
- **Section head** — `.section-head`: mono green index (`01 —`), serif title, right-aligned mono note,
  hairline rule. Section names carry the motif: Current Positions / Track Record / The Lab / Field Notes / The Ledger.
- **Cards** — `.card`: ink-2 surface, hairline border, hover lift + green corner crop-marks + `.card-arrow` ↗.
- **Status chips** — `.now-card-meta .status` (CURRENT) and similar mono chips (IN PROGRESS, SHIPPED, BETA LIVE).
- **Stat row** — `.stat-row`/`.stat`: serif figures + mono keys with hairline separators.
- **Pull quote** — `.pull-quote`: gold left rule, italic Fraunces, mono cite.
- **Footer** — italic serif name, mono links with ↗, colophon, and the `· · · END OF TAPE · · ·` line.
- **Reveal** — `.reveal` (+ `.reveal-delay-1/2/3`) scroll-in via `assets/js/site.js`. Elements already
  in view at load show at once with no fade; the rest fade in (400ms, 8px rise) as they scroll into
  view, and a 1.2s timer reveals anything still hidden. Detail-view heads and bodies are not
  revealed. No-JS and reduced-motion safe (content always visible without JS).

## Desks

Each kind of work has a color, so a tag, a row and a page all read at a glance.

| Desk | Tags (slugified, in `_data/desks.yml`) |
|---|---|
| `fin` | finance, investing, private-equity, real-estate, strategy, internship |
| `build` | ai-ml, ai, coding, projects, ios, vibe-coded, jekyll, design-system, python, raspberry-pi, physics, team-lead, swiftui, core-data |
| `paris` | photography, paris, media |
| `notes` | school, personal, education, reading |

A tag not in the table has no desk and renders neutral. `_includes/tags.html` puts `data-desk` on each
chip and fills the first chip of a list; `green: true` still works for a chip with no desk.
Anywhere `data-desk` is set, `--desk`, `--desk-soft` and `--desk-border` are available (`tokens.css`).

- **Experience rows** take the desk of their first tag: 3px left rule and the company mark.
- **Journal** rows (`.feed-article`) get the same left rule and a desk-colored date; the homepage
  Journal preview and Previously rows get a 6px dot before the date (Previously uses `desk:` in
  `_data/timeline.yml`).
- **Page accent**: `<body data-page>` comes from the page's `nav`. `--accent` is green on home and
  experience, build blue on projects, paris coral on photography, notes gold on journal. It colors only
  section index numbers, the active nav link and underline, card crop-marks, the page-head label and
  the feed hover title. CURRENT chips (solid green fill), the ▲ tick and live states always stay green.
- **Result column** (Experience): an optional `print: {value, key}` on a role in `_data/experience.yml`
  adds a figure in the desk color. At 900px and wider it is a third grid column; below that it is an inline
  chip under the role title. Use only numbers already in the role's description.

## Page Modules

One CSS file per page area, imported by `style.css`:
`hero.css` `now.css` `links.css` (home) · `experience.css` · `projects.css` · `photography.css` ·
`feed.css` (journal) · `detail-views.css` (dossier template shared by detail views + journal articles).

The **homepage** uses a solid canvas and a slightly rotated portrait card. Its Journal section
links to existing entries using the same dates and titles as the Journal index.

The **Thanksgiving Paris roll** uses responsive gallery thumbnails and opens uncropped photos in
a native dialog with swipe and keyboard navigation. Each thumbnail also links directly to its
larger image for browsers without the dialog.

---

## Content Voice Rules (as important as the visual rules)

Rohan's direction, July 2026 — these override any visual instinct:

1. **No em dashes anywhere user-facing.** Prose uses commas/colons/periods; mono data labels
   use `·` or `/`; date ranges use en dashes (`Jun–Aug 2026`). Docs like this one are exempt.
2. **Show, don't tell.** State roles, firms, cities, dates and let the reader conclude the
   identity. Never self-label ("The Analyst") or run slogan headlines ("Fluent in markets &
   machines"). The homepage H1 is his name, nothing else.
3. **Recruiter scan first.** Name → degree/year → current role → resume within one screen.
   Evidence (past roles) beats aspiration (thesis quotes) on the homepage.
4. **Wit stays micro.** Small mono corners only: `END OF TAPE`, status chips, ticker up-ticks.
   Never in headlines or leads. (Post-council, July 2026: "OUTLOOK: LONG" was retired as too
   self-narrated for the HF/IB/PE reader; keep the dial at or below the current level.)
5. **No AI-tell patterns** in copy: no "not just X, it's Y", no rhetorical triplets, no empty
   intensifiers (deeply/truly/seamlessly), no LLM verbs (leverage/delve/foster/harness).
   Journal articles are Rohan's own writing: punctuation fixes only, never reword.

## Rules to Preserve

- Both palettes share the same typography and layout. Use tokens for colors in page modules.
- Mono labels are always uppercase with `--tracking-mono`; dates in mono.
- Hover affordance on link-cards = lift + green ↗. Active nav = page accent + underline.
- Detail-view/article body text is serif (Fraunces); everything else Inter.
- No emoji in page content. No pure white, no pure black.
- Finance motifs stay *tasteful*: chips, indices, ticks — never gimmicky charts for their own sake.
- Every page carries ticker + nav + footer identically (shared Jekyll includes in `_includes/`; asset paths are root-absolute).
- Accessibility: single h1/page, `aria-label` on nav, alt text everywhere, reduced-motion coverage
  for every infinite animation, `:focus-visible` outlines.

---

## Content Architecture (unchanged)

> **If it's a state → Now section ("Current Positions").**
> **If it's an event or reflection → Journal ("The Ledger").**

- Home: hero + max-3 Current Positions + "Previously" track-record strip + connect
- Experience: recruiter-facing track record (timeline), education, skills
- Projects: featured Assisty + project grid with status chips
- Photography: jigsaw gallery ("Field Notes")
- Journal: dated ledger rows, most recent first
- Detail views (`_details/`, served at `/detail-views/`) + journal articles (`_journal/`, served at `/journal-articles/`) share the dossier template

See `AGENT_RULES.md` for how agents should apply content updates.
