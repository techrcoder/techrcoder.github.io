# Design System — "Zurich"

International Style, promoted from the theme lab in December 2026. It signals both sides of
Rohan's profile at once: the **finance track** (Capstone, Bank of Ireland LAF, TVP, TIS) and the
**AI/builder track** (AI for Business, Assisty, Read-Rack, LLM tooling), with as little decoration
as possible so a banker skimming on a phone reads the facts first.

The look: near-black or near-white paper, black (or off-white) type, one red accent, a grotesque
for headlines, square corners, flat surfaces and hairline rules. Monospace data labels stay.
The palette follows the visitor's device setting through `prefers-color-scheme`.

The previous system, **Signal & Ledger** (warm ink and paper, market green and gold, Fraunces
serif, rounded corners, a faint chart grid), is kept in the theme lab as
`styles/themes/signal-ledger.css`, along with the old structure every other lab theme was drawn on.

---

## Goals (unchanged from previous iterations)

1. Signal professional credibility to finance recruiters (clean, substantive, easy to reach Experience)
2. Show the full picture — projects, photography, journal, personality

---

## Core Tokens (`styles/tokens.css` is the single source of truth)

The token names predate Zurich and were kept so no module had to change: `--green` now holds
the ink color and `--gold` the red.

| Role | Token | Value | Notes |
|---|---|---|---|
| Canvas | `--ink-0` | `#121212` | page background, no grid (`--canvas-grid` is transparent) |
| Band | `--ink-1` | `#181818` | ticker, footer, alternate sections |
| Surface | `--ink-2` | `#1c1c1c` | cards |
| Elevated | `--ink-3` | `#262626` | card hover |
| Text | `--paper` | `#f5f5f2` | off-white, never pure white |
| Muted | `--paper-dim` | `#c2c2bf` | body text |
| Faint | `--paper-faint` | `#a3a3a0` | mono micro-labels |
| Ink | `--green` | `#f5f5f2` | links, live states, CURRENT chips (ink on paper) |
| Red | `--gold` / `--red` | `#ff5a52` | the one accent: `<em>`, hover, live points in the 3D figures |
| Desks | `--desk-fin` / `-build` / `-paris` / `-notes` | `#3ccf8e` / `#7aa2ff` / `#ff5a52` / `#e0b040` | one color per kind of work, each with `-soft` (9%) and `-border` (35%) variants |
| Page accent | `--accent` | `var(--red)` | red on Home and Experience, set per page by `body[data-page]`; see Desks |
| Hairlines | `--hairline` / `--hairline-strong` | 12% / 50% | all borders |
| Shape | `--radius-*`, `--shadow-*` | `0`, `none` | square corners, flat surfaces |

The table shows the dark palette. The light palette keeps the same roles on near-white paper
(canvas `#fafaf8`, surface `#fdfdfb`, text and ink `#111111`, red `#d0021b`; desks `#00754a` /
`#0047bb` / `#d0021b` / `#8a5a00`). Photo caption colors are shared across both modes. Every text
token and desk color is at least 4.5:1 on canvas and surface in both modes; check with
`python3 .claude/scripts/contrast.py` after touching `tokens.css`, and
`python3 .claude/scripts/theme_contrast.py` for the lab themes on top of it.

**Typography**
- Display: **Inter Tight**, bold (700) and tight (-0.03em) — all h1/h2/h3, footer name, stat values
- Body/UI: **Inter** — also the long-form reading column on detail views and articles
- Data: **IBM Plex Mono** — every label, date, tag, nav link, ticker item, status chip (uppercase + `--tracking-mono`)
- No italics anywhere. `<em>` is emphasis by color: upright, in the red. Use on 1–2 words max.

**Fonts:** Inter loads from `style.css` (rsms @import); Inter Tight and IBM Plex Mono load from
`_includes/head.html` (one Google Fonts link, with preconnects).

---

## Signature Components (`styles/components.css`)

- **Ticker** — thin marquee strip at the very top of every page; mono uppercase "positions"
  (`.ticker > .ticker-track > .ticker-item`, ▲ in `.up`). JS duplicates the track for a seamless loop;
  paused on hover; disabled under `prefers-reduced-motion`. Same items on every page.
- **Section head** — `.section-head`: mono index in the page accent (`01 /`), grotesque title,
  right-aligned mono note, and a solid 2px rule in the text color underneath. Section names carry the motif: Current Positions / Track Record / The Lab / Field Notes / The Ledger.
- **Cards** — `.card`: ink-2 surface, hairline border, square corners, no shadow; hover lift + corner crop-marks + `.card-arrow` ↗.
- **Status chips** — `.now-card-meta .status` (CURRENT) and similar mono chips (IN PROGRESS, SHIPPED, BETA LIVE).
- **Stat row** — `.stat-row`/`.stat`: serif figures + mono keys with hairline separators.
- **Pull quote** — `.pull-quote`: red left rule, upright display face, mono cite.
- **Footer** — display-face name, mono links with ↗ (the contacts, then Playground), colophon, and the `· · · END OF TAPE · · ·` line.
- **Reveal** — `.reveal` (+ `.reveal-delay-1/2/3`) scroll-in via `assets/js/site.js`. Elements already
  in view at load show at once with no fade; the rest fade in (400ms, 8px rise) as they scroll into
  view, and a 1.2s timer reveals anything still hidden. Detail-view heads and bodies are not
  revealed. No-JS and reduced-motion safe (content always visible without JS).

## 3D scenes (`assets/js/figure.js`, `assets/js/globe.js`, `styles/figure.css`, `styles/globe.css`)

A figure is one object made of a few thousand dots that holds one form at a time and morphs
between forms with real spring physics. It is there to augment a section, never to be the
page: large, beside the content, arriving and leaving with the scroll, absent everywhere else.

**Where figures are allowed**

| Place | What |
|---|---|
| Home tour | below the hero and Current Positions: figures beside the chapters of the tour, and the real globe in two places: Cities (the Three cities globe) and Photography's Trip Rolls stop (the photo trips globe, pinned layout only). The figure dissolves into a globe and back. |
| Photography head | the camera, in the space to the right of the page head text |
| Journal | one figure that follows the entry in focus (`form:` on the entry) |
| Playground | every form at full size, and the globe (`/playground.html`, linked from the footer, not in the nav) |

**Never**: a figure on Experience, on Projects, detail views or articles, as a floating panel,
chip or popover, or following the reader on every page.

Experience has no figure. On a desktop window it has its own 3D landscape
(`assets/js/xp-landscape.js`, see "Experience: the landscape" below), which loads `figure.js`
only to build its small dot models with `Figure.build` (no `scenes:`, `data-figure` or
`data-form`); everywhere else the timeline band, a 2D chart with its own script
(`assets/js/band.js`).

**Rules for every scene**

- The page works without it. With no JavaScript, under `prefers-reduced-motion: reduce` or with
  `html[data-reduce-motion]`, the page is a normal static layout: a still frame at most, no
  scroll-driven motion, no snapping, nothing hidden.
- Phones (640px and under): a figure never covers text. Either a compact figure in the flow,
  above or between content, or none. Vertical swipes on a canvas scroll the page.
- Whatever a figure says is also real text on the page. Every canvas has an `aria-label`.
- Tokens only. The engine reads its colors from the tokens and re-reads them when the theme
  or mode changes, so every lab theme applies.

**Loading.** Only pages that list it in front matter get any of it:

```yaml
scenes: ["figure"]            # styles/figure.css + assets/js/figure.js (window.Figure) + assets/js/forms/*.js
scenes: ["figure", "globe"]   # also styles/globe.css + assets/js/globe.js (window.Globe)
scripts: ["/assets/js/my-scene.js?v=20261211a"]   # the page's own scene script, loaded after them
```

`_includes/head.html` adds the stylesheets and `_includes/scripts.html` the scripts, all with
`defer`. Nothing is built until a stage comes within half a screen of the viewport, and
nothing animates unless its canvas is on screen in a visible tab. Device pixel ratio is capped
at 2; phones and coarse pointers get fewer points.

**Figure markup and API.** A canvas sized by the page's CSS inside a `.figure-stage`
(`styles/figure.css` hides the canvas until the script has mounted it):

```html
<div class="figure-stage">
  <canvas class="figure-canvas" data-figure="camera" aria-label="Camera, a 3D figure of dots"></canvas>
</div>
```

A `canvas[data-figure]` mounts itself (`data-figure-static` for no drag, `data-figure-manual`
when a scene script mounts it, `data-figure-points`, `data-figure-look`, `data-figure-gather`).
A scene script drives it through the controller:

```js
var fig = Figure.mount(canvas, { form: "phone", scroll: false });   // or Figure.get(canvas)
fig.setForm("mountain");              // morph, with one full turn; { instant: true } to switch at once
fig.setYaw(progress * Math.PI);       // scroll-driven turn, an offset from the resting view
fig.burst(0.6);                       // 0..1: loosen the cloud and hold it; burst(0) gathers it
fig.setView({ scale: 0.5, x: 0.3 });  // size and place inside the canvas, eased
fig.setInteractive(false);            // drag, throw and pointer push off
fig.stop(); fig.start(); fig.destroy();
```

The full list of options, methods (`getForm`, `setPitch`, `turnBy`, `spin`, `puff`, `scatter`,
`setPoints`, `measure`, `isRunning`, `isReduced`) and events (`figure:form`, `figure:run`) is at
the top of `assets/js/figure.js`. Resize, pixel ratio, theme colors, reduced motion and
pausing offscreen are the engine's job, not the scene's. Several figures can share a page.

**Forms** (`_data/forms.yml`, same order as the library in `figure.js`): candlestick chart,
capital structure, risk distribution, buildings, phone, assistant chat, bookshelf, beamline,
bike dynamo, type grid, camera, Eiffel Tower, globe of three cities, notebook, mountain camp,
Pacific Crest Trail, photo trips globe, and three more registered by `assets/js/forms/*.js`
(one file each, listed after the library): the Eldridge Acre building site (`eap-site`),
a Trojan rider on a horse (`usc-horse`) and California in raised relief (`pct-west`, which reads
`assets/data/pct-elev.js`, NOAA ETOPO1, on Home and the Playground).
Each has a little life of its own: particle bunches, a turning page, a writing pen, falling
draws, a cascade of cash, a hiker on a switchback trail and a flickering campfire. A Journal
entry, Now card or Previously entry names its form with `form: <slug>`; templates render it as
`data-form` for a scene to read. A new form is a builder in `figure.js`, an entry at the end
of its library, and an entry at the end of `_data/forms.yml` (which adds it to the Playground).

**How a figure turns.** One rule for every form but the globes: a turntable. The form stands
on its own ground (its builder's +y is up; `bake` only orients it) and the camera orbits it.
A horizontal drag, a throw or the arrow keys turn it about that up axis, without limit. A
vertical drag raises or lowers the camera inside the form's elevation range, `view: { rest,
min, max }` in degrees above the ground, never below it, and it eases back to rest when let
go. The angle follows the scale of the thing: low for the rider and horse (15) and the Eiffel
Tower (12), about 20 to 25 for objects and data forms, 35 for the city blocks, 45 for the maps.
The globes (`turntable: false`) tilt freely as before. Pointer push (dots giving way under the
pointer) is per form, `push` 0..1: off for the true-to-life models (rider, buildings, maps,
mountain, camera, phone, notebook, books), a little for the abstract data forms, more for the
globes. A form with `occluders` (boxes in its own coordinates) is drawn solid: the dots and
lines behind them are hidden and their faces filled in a shade of the background, as the
Eldridge site and the buildings are.

**Globe.** The spinnable Three cities globe: `{% include globe-stage.html %}` inside a root with
`data-globe` renders the stage and one button per city from `_data/cities.yml`; it mounts
itself. `Globe.mount(root, { onSelect: function (slug, city) {} })` returns a controller with
`selectCity(slug)`, `getCity()`, `spin()`, `setInteractive()`, `start()`, `stop()`, `destroy()`;
the root also fires `globe:select`. Elements with class `tc-stop` and `data-city` (inside the
root, or passed as `stops`) drive it by scroll. The include takes another list of places
(`places=site.data.trips` for the photo trips globe), and `Globe.mount` takes `arcs: false`,
`clocks: false` and a fixed `view: { lat, lon }`; a place can hide or move its label. Details
at the top of `assets/js/globe.js`.

## Experience: the landscape (`assets/js/xp-landscape.js`, `styles/xp-landscape.css`)

The desktop view of the track record: one full-bleed 3D landscape of every dated entry that the
page's scroll moves through, Present first, back to the oldest entry. It replaces the band and
the list only where there is room for it; the band and the list (next section) are the compact
view and the page's content for everyone else.

- **When.** Window 1100 x 680 and up, a fine pointer, motion allowed (no
  `prefers-reduced-motion`, no `html[data-reduce-motion]`), no forced colors, and the reader has
  not chosen "List view" this session (`aria-pressed`, sessionStorage `xp-view`). Phones,
  tablets, narrower or shorter windows, reduced motion, no JavaScript and print get exactly the
  band and the list. The script keeps checking as the window or the settings change, and puts
  the reader on the same entry when the view switches.
- **Markup.** `<template id="xl-template">` (`_includes/xp-landscape.html`, at the end of
  `experience.html`) holds the stage, a JSON block of each entry's numbers (dates from `band`,
  looks from `scene`) and one `<article class="xl-entry">` card per entry with `band` (roles,
  leadership, education, the dated projects), rendered from the page's own data. The script
  clones the stage into `.xl-slot` and sets `html.xl-on`, which hides the band, the roles,
  Leadership and Education (they stay in the page) and renumbers Skills to 02
  (`data-xl-index`). An inline script sets `html.xl-pre` before first paint so the slot holds
  its room and nothing jumps; it gives the page back by itself if the script never runs.
- **The scene.** One canvas (pixel ratio capped at 2), drawn in perspective: time runs
  diagonally, the past to the upper left, Present to the lower right. Four lanes across: Work,
  Clubs · Leadership, Projects, Education (a hairline). Every entry is one matte block on its
  lane, its footprint its true duration, its height its kind; overlapping entries in a lane get
  side-by-side tracks. Colour comes from `scene.field`: finance cobalt, tech mint, AI rose,
  school and personal saffron (`--xl-*` in `tokens.css`, a light and a dark set); an entry
  in two fields wears the first with an edge of the second along its top. Red is only the
  readhead. Approximate months (`soft_start`, `soft_end`) taper: the block slopes down and fades.
  Months still ahead of the readhead are glass (a tint and its edges), for the coming year and
  a half only. A phase inside an entry (`scene.phases`, the Eagle Scout rank) has its own label
  and model, and `rank: true` raises the block from that month.
- **Text in the fabric.** Each name is printed on the top of its block (on the front face when
  the camera is low), so it turns and hides with the block; the entry in focus also shows its
  dates there. A block too short for its name has it painted on the ground of its own track,
  just past its end or before its start. Dates are never more precise than the entry's own date
  line on the page: months where it names months, years otherwise, and "Present" for an open
  end. Present is painted on the ground and the lane names ride just ahead of the readhead. One
  floating tag only, for the block under the pointer, which also gets a thin outline.
- **Focus.** The entry in focus (the one clicked, else the main entry under the readhead: Work
  first, a leadership position before its lane) is in full colour, grows taller from the ground and is outlined; its
  span is lit on its lane with its start and end printed there, and marked on the year line.
  Everything else steps back to a muted tone. Hovering changes nothing but the outline and the
  tag.
- **The card's model.** The home page's own renderer: `Figure.mount` on the card's canvas, at
  3200 points, with drag and throw to turn, the pointer moving the dots and each form's own
  moving points. A new entry morphs the model with one turn, as the home page's figure changes
  form; so does a phase (the fleur-de-lis becomes the Eagle Scout medal). `scene.form` is a form
  from `figure.js` or `assets/js/forms/` (`usc-horse` from the home page; `sparkle`, `fleur`,
  `eagle` and `cern` in `xp-forms.js`; `brain` in `brain.js`; and one form per redesigned
  entry in `xp-models.js`, each with its own slug `xp-<entry>` so editing one changes only its
  card: `xp-ecole` (the Eiffel Tower rising from a pop-up book), `xp-aritho`, `xp-tfa`,
  `xp-altheros`, `xp-boi-2023`, `xp-boi-2025`, `xp-tvp`, `xp-tis`, `xp-maia`, `xp-notchy`,
  `xp-texty`, `xp-tracky`, `xp-call-agent`, `xp-lintera`, `xp-macy`). Motion in a form is a
  loop: travelling highlights and groups of moving points (a press lowering, a needle sweeping,
  a card unfolding). Its accent is `--gold` set on the canvas to the entry's
  field colour (`retheme()` re-reads it).
- **Stacks.** Entries that share `scene.stack` (the Mac apps) stand in one track as one block of
  slices, newest at the bottom, adding up to a Work block's height; hovering names a slice and a
  click opens that app. Its card lists them with their icons, one expanded at a time, in a list
  that scrolls within the space above the year line; the model sits small beside the header.
- **The card.** Top right, no panel, on a soft fade: the model, the field, lane and place, the
  title (a phase's label for an entry with phases), the org with its logo (roles) or the
  subtitle, the status (not "Current") and a "Lead" mark, the span on the year line's scale
  with the entry's own date line under it, the print figure or stats, the description and a
  link (Details for a detail view, Projects for a project without one). When it would run into
  the year line the stats go and the description is clamped; the link always stays.
- **Scroll.** The stage is pinned for the whole journey. The page scroll is a track: a long
  rest at Present, then a slope of `PXM_MONTH` px a month, with a rest of `PXM_REST` px at
  every month the page states as a start or an end (and at a rank), where time holds still.
  The month shown follows the scroll with a light damping (about 70ms, no speed cap) so it
  never trails it; stopping near a rest eases onto it. The readhead stands for the whole month
  it is in. Past either end the page scrolls on.
- **Input.** Click a block: travel to its last month (Present if it is ongoing), and its lane
  comes toward the middle and stays there until the next click or "Reset view". Drag to look
  around; Alt- or Ctrl-wheel (and pinch) to dolly; double-click or "Reset view" to return.
  Shift-drag or the year line scrubs time; a click on the year line goes to the nearest stop.
  With the stage focused: arrows by month, Page Up and Page Down by stop, Home and End, Enter
  to step through the entries at the readhead. "Show as a list" and "Skip timeline" appear on
  focus. A `#hash` of an entry opens on it, without the entrance.
- **Calm.** Nothing moves unless the reader moves it: hover only outlines, the camera never
  leans, cranes or pans by itself, the card's model holds its angle, the hint goes once the
  reader has started. An `aria-live` line names the month and the entry in focus once the
  readhead rests.
- **Cost.** One rAF loop that runs only while something moves and the stage is on screen;
  nothing runs while the stage is off. Colours and fonts come from the tokens and are read again
  when the theme or mode changes.
- **Words.** New strings: "List view", "Timeline", the lane and field names, "Lead", "Starts",
  "Ends", "Since", "Expected", "Present", "Details", "Projects", "Drag to turn", "Reset view",
  "Show as a list", "Skip timeline" and the hint. Everything on the cards and blocks is existing
  data; a phase `label` is the only new data shown, so it must come from Rohan or existing copy.
- **Data.** `scene` on each dated entry (fields at the top of `_data/experience.yml`); projects
  and the AI & automation parts take `band` and `scene` too (`_data/projects.yml`), with
  `band.scene_only: true` for those kept off the 2D band. Field colours are `--xl-*` in
  `styles/tokens.css`: a fill and an ink per field, the ink darker in light mode for text.

## Experience timeline band (`_includes/xp-band.html`, `styles/band.css`, `assets/js/band.js`)

The compact view of the track record (phones, tablets, narrow or short windows, reduced motion,
no JavaScript, print, and "List view" on a desktop), and not a figure: a chart between the page
head and the roles. Time runs left to right from `band.origin` in `_data/experience.yml` (January
2022) to the month of the build. Every dated entry is one bar in one of three lanes. The bars
are meant to read as solid shapes from across the room, not as a faint strip.

| Lane | Look (desktop bar height) | What goes there |
|---|---|---|
| Finance | solid red, 20px | roles whose first desk tag is `fin` |
| Tech | solid ink, 16px, two rows | roles whose first desk tag is `build`, and dated projects |
| Leadership · Education | thin grey (`--paper-dim`), 8px, four rows | every leadership and education entry, and anything with `lanes: ["other"]` |

Lanes differ by position, name and weight, never by colour alone. Red is only ever a finance
role: nothing else is drawn on the Finance lane. A finance role that also has a tech tag
(Bank of Ireland 2025, Eldridge Acre) gets an echo on the Tech lane: a hollow, lighter box over
exactly the same months, which lights with its role. Months whose source is not exact are drawn
lighter (`soft_start`, `soft_end`): the same bar at about a third of its ink, never hatched or
broken up. A bar that runs to the present has no end cap and three ticks in the gutter.

- **Data.** Each entry carries one machine line, `band: {start, end, slot, ...}`, under its
  visible date in `_data/experience.yml` or `_data/projects.yml` (fields at the top of
  `experience.yml`). `label` is the only field that prints: the start of the role's `org`.
  An entry without `band` is not drawn. Two bars in one lane and `slot` must not overlap.
- **Static first.** The band is server-rendered links (`xp-band-calc.html` works out the two
  integers, `xp-band-span.html` one bar, `xp-strip.html` the small strip on a row). Without
  JavaScript every bar jumps to its row or card, which gets an outline (`:target`), and
  projects link out. No `.reveal` on the band. Change a bar height in `band.css` and the
  static band and the canvas both follow: the canvas reads the rendered boxes.
- **Rest.** With nothing hovered the current role (the role with `status: Current`) is the
  lit one: `is-rest` on its bar and echo, its months marked through all lanes, its name in
  the readout. This is in the markup, so it holds without JavaScript.
- **Linking.** `data-ref` on a bar joins `data-band` on a row or card. Hover, focus, a touch
  pick or the role crossing the middle of the window lights one entry, and three things then
  agree: the bar (and its echo), the wash over its months with a foot in the lane's colour,
  and its row or card in the same wash. Arrow keys, Home and End move between bars.
- **Readout.** The caption of the lit bar, one size up from the labels at 1100px and wider.
  It starts under the bar's first month, or ends under its last where that fits better
  (`data-align`); a name too long for either runs full width on a second line, which is
  always kept free so the band never changes height.
- **Canvas.** Above 640px with motion allowed, `band.js` draws the bars as dots on a 4px
  pitch, each on a spring in y only (x is a date). Round for Finance and the third lane,
  square for Tech, a hollow ring for an echo. At most 6,000 dots, pixel ratio capped at 2.
  - Entrance, once, when the band is first on screen: the baselines run out, then the bars
    rise from them left to right through time, lane after lane, in about 900ms. An inline
    script in `xp-band.html` hides the static bars for that moment (`.is-waiting`) so they
    do not flash first; they come back by themselves if `band.js` never runs.
  - The lit bar rises 6px (`--xb-lift`; the resting current role 4px, `--xb-rest`) and
    leaves a faint row of dots where it stood. Bars near it ripple once.
  - Dots near the pointer rise toward it, up to 6px.
  - Nothing with text is tilted, scaled or blurred. The label above a lit bar moves up with
    it by the same whole pixels; that is the only transform on text.
  - It sleeps when nothing moves and stops off screen. No canvas under
    `prefers-reduced-motion`, `html[data-reduce-motion]`, forced colors or print: the static
    band with instant linking is the whole thing there.
- **Sizes.** 900px and wider: lane names in a column as wide as the rows' date column (144px),
  so the plot's left edge lines up with the rule beside the dates below; labels by the bars,
  6px above them or 3px under the baseline. The band is about 300px tall and the first role
  still starts on the first screen at 1280x800. Below 900px a compact band with a key row and
  no labels (bars 14, 10 and 6px); on phones (640px and under) each row and card repeats the
  axis on its top edge with its own months marked, and the readout has room for three lines
  (four at 380px and under) so its text is never cut. Print gets the compact band in outline.
- **Page head.** From 1000px the lead sits beside the title (rules at the end of `band.css`),
  so the band and the first role both start on the first screen of a laptop.
- **Loading.** Front matter on `experience.html` only: `styles` lists `band.css` and
  `xp-landscape.css`, `scripts` lists `band.js`, `figure.js` and `xp-landscape.js`. Tokens only; colours are re-read when the
  theme or mode changes.
- **Words.** The band adds no copy. Its only strings are existing data, the `label` values and
  "Finance", "Tech", "Leadership · Education", "Timeline", "Skip timeline", "Also Tech.".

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
- **Page accent**: `<body data-page>` comes from the page's `nav`. `--accent` is red on home and
  experience, build blue on projects, paris red on photography, notes gold on journal. It colors only
  section index numbers, the active nav link and underline, card crop-marks, the page-head label and
  the feed hover title. CURRENT chips (solid ink fill), the ▲ tick and live states use `--green`, the ink.
- **Result column** (Experience): an optional `print: {value, key}` on a role in `_data/experience.yml`
  adds a figure in the desk color. At 900px and wider it is a third grid column; below that it is an inline
  chip under the role title. Use only numbers already in the role's description.

## Page Modules

One CSS file per page area, imported by `style.css`:
`hero.css` `now.css` `links.css` (home) · `experience.css` · `projects.css` · `photography.css` ·
`feed.css` (journal) · `detail-views.css` (dossier template shared by detail views + journal articles).
Loaded by one page through front matter `styles` instead: the scene sheets, `band.css` (the
Experience timeline band), `xp-landscape.css` (the Experience landscape) and the `os-*.css` sheets
(RohanOS on Projects). `os-music.css` is the one RohanOS app that stays dark in both color schemes. The RohanOS dock rests at 36px icons, swells near the pointer, and tucks to a pill at the bottom edge
while any window is open; resting the pointer low on the desktop brings it back.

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
- Hover affordance on link-cards = lift + ↗. Active nav = page accent + underline.
- Headlines in Inter Tight; detail-view/article body and everything else in Inter. No italics.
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
- Experience: recruiter-facing track record (the 3D timeline on desktop, the band and list elsewhere), education, skills
- Projects: featured Assisty + project grid with status chips
- Photography: jigsaw gallery ("Field Notes")
- Journal: dated ledger rows, most recent first
- Detail views (`_details/`, served at `/detail-views/`) + journal articles (`_journal/`, served at `/journal-articles/`) share the dossier template

See `AGENT_RULES.md` for how agents should apply content updates.
