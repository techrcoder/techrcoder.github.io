---
# Notes for whoever adds a tour. Not published (Jekyll skips this file).
published: false
---
# Interface tours

A tour is a stack of 1440x900 pages (a cover, then one page per screen) that RohanOS opens in its
mock Browser. It is static HTML: no script, no external fonts, only same-origin images and CSS,
so it runs under the Browser iframe's CSP. It also prints one page per sheet from Chrome.

Pieces: `_layouts/os-tour.html` (markup), `assets/os/web/tour/tour.css` (shared styles),
`_data/os_tours/<id>.yml` (content). The Statisty tour (`assets/os/web/statisty/`) predates this
template and stays hand-written.

## Adding a tour

1. **Images** in `assets/os/web/<id>/`: `icon.webp` (256 px) and the shots, webp at quality ~82
   with metadata stripped (`cwebp -q 82 -metadata none`). Panels up to 1360 px wide, phone shots
   900 px high. Use the app's own renders; never launch an app to make them.
2. **Data** in `_data/os_tours/<id>.yml`. Copy `notchy.yml`. Fields: `id`, `project`
   (RohanOS entry key), `title`, `subtitle`, `blurb`, `icon`, `thumb`, `theme` (`bg`, `accent`,
   `accent2`; the accents make the heat line and the page glows), optional `hero` (the cover
   shot; defaults to the first shot of the first page) and `pages`.
3. **Stub** at `assets/os/web/<id>/tour.html`, front matter only:
   ```
   ---
   layout: os-tour
   tour: <id>
   permalink: /assets/os/web/<id>/tour.html
   ---
   ```
4. **Thumb**: screenshot the cover at 1440x900 with headless Chrome, scale it to 640x400 and save
   it as `assets/os/web/<id>/thumb-tour.webp`. The engine reads `site.data.os_tours` and adds the
   Browser page by itself.
5. Build, then screenshot the whole page (1440 wide, 900 per page) and look at every page.

## Page types

- **Cover**: icon, title, subtitle, heat line, blurb, hero shot. Built from the top-level fields.
- **Content page** (each entry in `pages`): left column with `num` and `kicker`, `title`, `lead`
  and `notes` (`{b, text}`); right side with one to three `shots`
  (`{src, width, cap, alt, frame}`). `width` is the display width in CSS pixels. Frames:
  `panel` (glass behind a transparent Mac panel render), `wide` (opaque screenshot, rounded
  corners) and `phone` (black bezel). Wide shots stack in a column, narrower ones sit side by side.

Text is escaped, so write plain text (no HTML entities). No em dashes, no invented numbers: copy
comes from the app's README, CLAUDE.md, docs and `_data/projects.yml`.

## Privacy rule

Mock or sample data only. View every image before it goes in. Drop or crop anything that shows a
real person, a real email or contact, a real calendar item, a firm tied to recruiting or a course
code, even in demo fixtures. Never use IBNetworking, ib-prep-app or outreach-engine material.
