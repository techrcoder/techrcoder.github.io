# -y suite

Rohan's personal suite of native Mac and iPhone apps. Planning lives here; code lives in `~/Documents/Coding/y-suite/`. Status: planning only, nothing built (see `HANDOFF.md`).

| App | One line | Plan | Build phases |
|---|---|---|---|
| -y Core | One local store and change bus (`ycored`, `ycore` CLI, `YCore` Swift package) that every app writes to and reads from. | [y-core/PLAN.md](y-core/PLAN.md) | [y-core/BUILD.md](y-core/BUILD.md) |
| Notchy | The notch surface: shows the one thing that needs you now (Claude waiting, build failed, meeting in 5, approvals), draws nothing otherwise. | [notchy/PLAN.md](notchy/PLAN.md) | [notchy/BUILD.md](notchy/BUILD.md) |
| Macy | The single local MCP server that gives Claude Code, Claude desktop and Cowork, and the phone typed, confirmed, audited access to the Mac and the suite. | [macy/PLAN.md](macy/PLAN.md) | [macy/BUILD.md](macy/BUILD.md) |
| Tracky | Menu bar activity sensor and daily review (Tracky and Recappy merged); writes the one daily activity file Jarvis reads. | [tracky/PLAN.md](tracky/PLAN.md) | [tracky/BUILD.md](tracky/BUILD.md) |
| Commandy | Raycast front end for the suite plus the model router (on-device first, then Haiku, Sonnet or Opus only when needed). | [commandy/PLAN.md](commandy/PLAN.md) | [commandy/BUILD.md](commandy/BUILD.md) |
| Planey | Private flight tracker for iPhone and Mac: live status, Live Activities, widgets, a lifetime flight log. | [planey/PLAN.md](planey/PLAN.md) | [planey/BUILD.md](planey/BUILD.md) |
| Journy | Private, encrypted journal for iPhone and Mac with on-device AI and optional Claude behind a preview. | [journy/PLAN.md](journy/PLAN.md) | [journy/BUILD.md](journy/BUILD.md) |

Repo layout: `~/Documents/Coding/y-suite/` is a small umbrella repo (suite `CLAUDE.md`, `README.md`, `Shared/`, `docs/`); each app folder inside it is its own local git repo, linked by local path packages (ARCHITECTURE 9, DECISIONS D-29).

Suite documents:

- [ARCHITECTURE.md](ARCHITECTURE.md): how the pieces fit, Core's schema and API, the model router, security, repository layout, signing, Jarvis access.
- [DECISIONS.md](DECISIONS.md): every suite-level decision with reasons, then the questions only Rohan can answer.
- [ROADMAP.md](ROADMAP.md): build order, sizes and the first three Claude Code sessions.
- [HANDOFF.md](HANDOFF.md): where things stand and what the next session does.
