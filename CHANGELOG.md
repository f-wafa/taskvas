# Changelog

All notable changes to Taskvas are recorded in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions use
[Semantic Versioning](https://semver.org/).

## [0.4.1] - 2027-01-01

### Changed

- **Refreshed README screenshots** — the board, canvas, task-dialog, and archive screenshots now
  show the current UI with the theme toggle and canvas comment controls, and the archive view
  shows a verified archive with Download and Restore actions. Added light-theme board and canvas
  previews to the README.

## [0.4.0] - 2027-01-01

### Added

- **Light and dark themes** — the web UI now has a **Light / Dark** toggle in the top bar (sun/moon
  icon plus the next mode's name). The new light theme keeps the Darkroom Machined structure on a
  warm-paper "daylight contact sheet" palette — paper surfaces (`#f2eee5` room, `#fbf9f3` cards),
  ink text (`#1e1a15`), and deeper safelight amber (`#96520a`), blocked red (`#b3261e`), and done
  green (`#2d6a3b`) so both themes meet WCAG AA contrast. Every surface, state ink, focus ring,
  crop mark, wireframe preview, pin, menu, dialog, and notice is driven by theme tokens, including
  the cutting-mat canvas grid and the select arrows.
- **Theme persistence and system preference** — the choice is saved in `localStorage` under
  `taskvas.theme`; `/theme-init.js` applies the stored theme (or `prefers-color-scheme` when no
  choice is stored) before the stylesheet paints, so switching themes never flashes the wrong
  palette. The UI follows live system-preference changes and other tabs until the user picks a
  theme, and keeps `meta[name="theme-color"]` and `color-scheme` in sync.

## [0.3.0] - 2026-12-25

### Added

- **Canvas comments** — pinned review comments on canvas frames, stored per project in
  `<hub>/projects/<slug>/comments.json` with monotonic comment IDs (`C-0001`) and per-comment
  reply IDs (`C-0001-R1`). Comments carry prototype, frame, normalized anchor, body, author,
  status, timestamps, and replies; missing files read as empty and corrupt files report clear
  errors without crashing the server.
- **Comments REST API** — `GET/POST /api/projects/<slug>/comments` and
  `PATCH/DELETE /api/projects/<slug>/comments/<id>` with JSON content-type enforcement, status and
  prototype filters, validation, and atomic hub writes.
- **Comment CLI** — `taskvas comment list|add|reply|resolve|reopen` with `--json` output, `--project`
  support, default author `agent`, and help text. Agent skill workflow updated with the review loop.
- **Canvas comment UI** — toolbar **Comment** toggle (`C`, `aria-pressed`, open-count badge),
  crosshair mode, native `<dialog>` composer with inline validation, numbered accessible pin
  buttons positioned in world coordinates, and a thread panel for replies, Resolve/Reopen, and
  inline-confirmed Delete. Comment and Interact modes are mutually exclusive.
- **Archive/doctor** — `comments.json` is included in archive/restore when present, and
  `taskvas doctor` reports corrupt comment stores.

## [0.2.1] - 2026-12-19

### Fixed

- **Archive integrity** — Archiving and restoring now preserves `canvas.json` and re-links recorded
  project folders that still exist; archive manifests record those link paths.
- **Task IDs** — Task IDs use a persisted monotonic counter (`tasks/.next-id`) so deleted IDs are
  never reused, even when leftover prototype folders remain.
- **Canvas saves** — Canvas pending saves flush with `keepalive` on `pagehide` (including in-flight
  saves), switching projects flushes the previous project's save, and normal project reloads keep
  zoom/pan and iframes instead of resetting the view.
- **Archive warnings** — `GET /api/archives` returns corrupt-archive warnings and the Archive view
  shows them in a non-blocking banner.
- **Doctor** — `taskvas doctor --strict` exits 1 when issues are found; default `doctor` still
  exits 0.
- **API errors** — API errors carry structured HTTP statuses instead of message-regex heuristics;
  corrupt task JSON on PATCH now returns 500 rather than 400.
- **CLI options** — `--project` works as a global option before or after the command for task
  commands, and string flags reject a following `--flag` as their value.
- **Tags** — Tags normalize a leading `#` consistently across the CLI, server, and UI.
- **UI restore and polish** — Restored projects report hub snapshot failures in the Archive UI,
  and the UI accessibility, contrast, font sizes, frame labels/counts, and archive download lookup
  were corrected.
- **Repository and packaging** — Removed tracked `examples/demo/server.json`, ignored it, and
  updated demo instructions to copy the demo hub before running it; npm package `files` now
  includes `examples`, `DESIGN.md`, and `PRODUCT.md`; `skill install antigravity` covers both IDE
  and CLI skill paths.

### Security

- **Write API protection** — Write APIs now require `Content-Type: application/json` (415
  otherwise), reject foreign `Origin` headers and non-local or mismatched `Host` headers (403),
  and serve every prototype file including SVGs with a CSP `sandbox`.
- **Content Security Policy** — The web UI and all static assets are served with a restrictive
  Content-Security-Policy.

## [0.2.0] - 2026-12-18

### Added

- **AI skill installer** — `taskvas skill install [agents...] [--agents <list>] [--all] [--home <dir>]`
  installs the `@taskvas` skill for Codex, Claude Code, Antigravity, Hermes, or OpenCode, with an
  interactive numbered picker when no agents are passed. `taskvas skill status` shows which agents
  have the current `SKILL.md`.
- **Global install prompt** — `npm install -g taskvas` offers the same picker from its postinstall
  step when run in a terminal; non-interactive and CI installs print a one-line hint instead, and
  `TASKVAS_SKIP_SKILL_SETUP=1` skips it.
- **Darkroom Machined UI** — the web UI was rebuilt on the Argent Machined structure (24px amber
  blueprint grid, 1px hairlines, 2px corners, 8px crop marks, mono dimension labels, cutting-mat
  canvas) while keeping Taskvas's darkroom palette and accents. Space Grotesk, IBM Plex Sans, and
  IBM Plex Mono are self-hosted under `web/fonts/` with their OFL license texts; no external
  requests are made.
- **Social preview** — README preview image (`assets/social-preview.svg` and rendered
  `assets/social-preview.png`, 1280×640), also included in the published package.

### Changed

- **`DESIGN.md`** — rewritten in the `freedesignmd/v2` structure (frontmatter, usage, palette,
  typography, spacing, shape, motion, components, imagery, do/don't, tokens) and documents the
  Darkroom Machined system.
- **`taskvas help`** — now lists the `skill install` and `skill status` commands.

## [0.1.0] - 2026-12-17

First public release.

### Added

- **Local hub** — atomic JSON writes, folder-to-project linking via `links.json`, and best-effort
  git snapshots of the hub before archive and restore.
- **Task CLI** — `taskvas task add|list|update` with status, priority, tags, and strict validation.
- **Task board UI** — four status columns, task create/edit dialog, two-step delete confirmation,
  keyboard-friendly cards, and prototype frame previews on cards.
- **Prototype canvas** — live iframes at Desktop (1440×900), Tablet (768×1024), and Mobile
  (390×844) sizes, automatic `mobile.html` detection, adaptive cutting-mat grid, pan/zoom/pinch,
  frame dragging and keyboard nudging, per-frame action menu (`Interact`/`Done`, `Reload frame`,
  `Open in new tab`, `Reset position`), toolbar `Reset layout`, and debounced `canvas.json`
  persistence with retry and flush-on-leave.
- **Archive and restore** — verified project zips with manifest metadata, an Archive view with
  download and inline two-step restore, conflict protection for active slugs, and `taskvas doctor`
  integrity checks.
- **Manual-only `@taskvas` agent skill** — `SKILL.md` and a portable demo hub with four tasks and
  two responsive prototypes in `examples/demo`.
- **Demo hub** — Mira Ceramics sample project with desktop and mobile prototype variants and an
  interactive booking form.
- **License and metadata** — MIT license, English README, and metadata for npm and GitHub.

[0.2.1]: https://github.com/f-wafa/taskvas/releases/tag/v0.2.1
[0.2.0]: https://github.com/f-wafa/taskvas/releases/tag/v0.2.0
[0.1.0]: https://github.com/f-wafa/taskvas/releases/tag/v0.1.0
