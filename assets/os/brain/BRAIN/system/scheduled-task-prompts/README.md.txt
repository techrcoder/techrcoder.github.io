# Scheduled-task procedures

Seven cloud scheduled tasks (Claude desktop app, folder "Rohan iCloud Files" connected) run the procedures in this folder.

## Layout

- `entrypoints/{procedure}.md`: the exact text held in each task's prompt field in the app. It is a loader: it handles an unreachable folder and the maintenance lock, then reads `_BRAIN/CLAUDE.md` and one procedure. Changing a loader means pasting it into the task in the desktop app (prompt changes need Rohan's approval on the Mac) and reading it back. Loaders should rarely change.
- `{procedure}.md` here: the full behavior of each run. Edit these freely; the next run uses the new text with no change in the app.

| Procedure | Loader | Task in the app | Local time |
|---|---|---|---|
| overnight-worker.md | entrypoints/overnight-worker.md | Overnight prep | 02:30 daily |
| morning-brief.md | entrypoints/morning-brief.md | Morning brief + email | 06:30 daily |
| market-brief.md | entrypoints/market-brief.md | Market and tech brief | 10:00 daily |
| deal-reports.md | entrypoints/deal-reports.md | Deal one-pagers ([removed]) | 14:10 Mon-Fri |
| daily-reconcile.md | entrypoints/daily-reconcile.md | Daily reconcile | 13:00 daily |
| evening-checkin.md | entrypoints/evening-checkin.md | Evening check-in email | 21:00 daily |
| weekly-planning.md | entrypoints/weekly-planning.md | Weekly planning | Sun 22:00 |

Unreachable folder: the loader owns this, because a run that cannot reach the folder cannot read its procedure. The morning brief sends Rohan a calendar-and-inbox email; every other run stops without changes.

## Maintenance lock

`_BRAIN/system/MAINTENANCE_LOCK` stops every scheduled run before it reads anything else. This section is its only definition.

- Use it only for broad maintenance that restructures brain files, tools or procedures while runs could fire (a redesign, a migration). Routine edits do not need it.
- Create it by hand (Rohan, or the maintenance session) as a plain-text file whose first line reads `{YYYY-MM-DD HH:MM TZ} | {reason} | {owner}`, with the expected end on the second line.
- While it exists, each loader changes nothing and ends with a "skipped, maintenance lock present" line.
- Remove it only after the maintenance has been verified (validators, tests, a read-back of anything deployed).
- A forgotten lock does not stay silent: when it is more than 24 hours old, the morning brief emails Rohan once that morning.
- Why a file and not only pausing the tasks in the app: any agent with access to the folder (Claude, Codex, ChatGPT agents) can set and clear it without app access. Pausing the tasks in the app is equivalent when someone is at the Mac.

## Redirect stubs (temporary)

`_common-step0.md` and the four `data-police-*.md` files answer the older prompts still held by some tasks in the app; each redirects to the current procedure or does nothing. They are removed once all six loaders have been pasted into the app and read back. Retired tasks stay disabled.
