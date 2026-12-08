# techrcoder.github.io — Rohan Patel

Personal website: portfolio, photography, experience, and journal.
Design system: **"Signal & Ledger"** — a market-terminal × editorial aesthetic (dark ink canvas,
Fraunces serif display, IBM Plex Mono data accents, market-green + gold highlights).

The site is a Jekyll site built by GitHub Pages (classic Pages build, no Actions): push and it publishes.

## Key Documents

- [`DESIGN.md`](DESIGN.md) — The visual design system: tokens, signature components, page modules, and rules to preserve
- [`AGENT_RULES.md`](AGENT_RULES.md) — Rules for AI agents maintaining this site: where each kind of content lives, how to add entries, how to classify content, and how to preserve system integrity

## Where Content Lives

| What | Where |
|---|---|
| Pages (Home, Experience, Projects, Photography, Journal) | `index.html`, `experience.html`, `projects.html`, `photography.html`, `journal.html` |
| Repeated content (Now cards, Previously, experience, projects, photos, stats, ticker, contact) | `_data/*.yml` |
| Journal articles | `_journal/*.md` (one file per entry; list and homepage preview update themselves) |
| Journal cards without an article page | `_journal_cards/*.md` |
| Detail views | `_details/*.md` |
| Page shell, nav, footer, article/detail templates | `_layouts/`, `_includes/` |
| Site settings | `_config.yml` |

Public URLs are unchanged: `/journal-articles/<name>.html` and `/detail-views/<name>.html`.

## Styles & Behavior

All styles live in `styles/` and are imported via `style.css` at the root — `tokens.css` is the
single source of truth, `base.css` + `components.css` + `nav-bar.css` are shared, and each page
area has its own module (`hero.css`, `now.css`, `feed.css`, etc.). Shared JS (ticker loop,
scroll reveals) lives in `assets/js/site.js`; the site works fully without JavaScript.

## Local Preview

```
bundle config set --local path vendor/bundle   # first time only
bundle install                                 # first time only
bundle exec jekyll serve --port 4173 --livereload
```

Then open http://localhost:4173.
