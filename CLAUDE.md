# CLAUDE.md: techrcoder.github.io

Rohan Patel's personal site, a Jekyll site that GitHub Pages builds on every push to `main`.
`AGENT_RULES.md` is the full rulebook: where each kind of content lives, every front matter field,
the Now-section rules and the nav. `DESIGN.md` covers the visual system. Read `AGENT_RULES.md`
before changing content. This file covers the part that comes up most: Journal posts.

## Journal posts

A post is one markdown file. Nothing else needs editing: the Journal page and the two-entry
homepage preview rebuild themselves from the files.

| Where | What goes there |
|---|---|
| `_journal/` | Published articles. The file name becomes the URL: `_journal/dec-4-notes-on-a-second-brain.md` is served at `/journal-articles/dec-4-notes-on-a-second-brain.html`. |
| `_journal_cards/` | A Journal card with no article of its own, such as one that links to a detail view (`link:`). |
| `_drafts/` | Posts not ready yet. Jekyll never builds this folder. Each draft holds Rohan's open questions. |

### Writing a post

1. **Classify first.** Something that happened or a reflection is a Journal post. An ongoing state
   (a current role, an active project) is a Now card in `_data/now.yml` instead. See "State vs.
   Event" in `AGENT_RULES.md`.
2. **Get the facts from Rohan.** Every detail must come from him, his résumé
   (`assets/documents/Rohan Patel Resume.pdf`), or existing site copy. Never invent a person, a
   quote, a number, a place or a feeling. When a detail is missing, start a draft in `_drafts/`
   with a short list of questions for him (see the files already there), not a guess.
3. **Write in his voice.** Use the `rohan-voice` skill for any prose that goes out under his name.
   That means specifics before claims, no slogans, no em dashes and no padding words. Each post
   should be a story he could tell in two minutes in an interview.
4. **Keep work content at résumé level.** For Bank of Ireland, Capstone, Eldridge Acre or any
   employer, say nothing beyond what his résumé already says publicly.
5. **Spell things out for a cold reader.** "IB" is ambiguous on this site: it means both
   investment banking and the International Baccalaureate. Explain program names and acronyms once.

### Creating the file

- Name: `[month]-[day]-[short-slug].md`, lowercase, such as `jan-12-tools-on-a-finance-desk.md`.
  For a month-only date, use the month and year: `jun-2026-starting-in-new-york.md`. The name is
  the permanent URL, so choose it once.
- Copy the front matter from the closest existing post and fill in every field. The full field list is in
  `AGENT_RULES.md` under "Adding a Journal entry". The ones that matter most:
  - `sort_date`: a string, `YYYY-MM-DD` or `YYYY-MM`, that sets the order. Lists run newest
    first by the event date. A retrospective uses the date of the event, not the writing date.
  - `card_date`, `datetime` and `display_date`: the same date in the formats already in use.
  - `teaser`: one line on what happened. Never "click through for the story."
  - `card_image`: never blank. Use a real photo from `photography-assets/` or an image from
    `assets/images/`, with alt text that describes it.
  - `lastmod`: today's date. It feeds `sitemap.xml`, so bump it whenever the post's copy changes.
- Body: plain markdown with a blank line between paragraphs. Text fields in the front matter are
  HTML, so write `&amp;` for `&`.

### Changing or removing a post

- Journal prose is Rohan's own writing. Fix punctuation freely, but reword only with his OK, and
  show him a before and after first.
- To take a post off the site, add `archived: true`. It drops off the Journal list and the
  homepage, and its page and URL keep working. Never delete the file.
- When a post changes title, keep `title`, `meta_title` and `card_title` consistent. If they
  differ on purpose, there should be a reason.

### Publishing a draft

Move the file from `_drafts/` to `_journal/`, delete its notes block, and fill in the date fields.

## Build, check, publish

```bash
export PATH="$HOME/.rvm/rubies/ruby-3.4.3/bin:$PATH"
bundle exec jekyll build      # must finish with no errors
bundle exec jekyll serve      # local preview at http://127.0.0.1:4000
```

- Before committing, check that the new post appears at the top of `/journal.html`, that the
  homepage shows the two newest posts, and that the article page and card image load.
- Pushing to `main` publishes to the public site, so push only when Rohan says to. After a push, confirm
  the build finished with
  `gh api repos/techrcoder/techrcoder.github.io/pages/builds/latest --jq .status`
  (it should say `built`), then load the live page.
