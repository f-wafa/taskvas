# Changelog

All notable changes to Taskvas are recorded in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions use
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-17

First public release.

### Added

- **Local hub** with atomic JSON writes, folder-to-project linking via `links.json`, and
  best-effort git snapshots of the hub after archive and restore.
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
- **`@taskvas` agent skill with installer** — `taskvas skill install` copies the skill into
  Codex, Claude Code, Antigravity, Hermes, or OpenCode (interactive multi-select, `--agents`, or
  `--all`), with `taskvas skill status` to check locations. A global `npm install -g taskvas`
  offers the same picker from its postinstall step in a terminal.
- **Darkroom Machined UI** — a redesign built on the Argent Machined structure (24px amber
  blueprint grid, 1px hairlines, 2px corners, crop marks, mono dimension labels) with Taskvas's
  darkroom palette, action amber, blocked red and done green. Fonts (Space Grotesk, IBM Plex Sans,
  IBM Plex Mono) are self-hosted under `web/fonts/` with OFL licenses; no external requests.
- **Demo hub** — Mira Ceramics sample project with desktop and mobile prototype variants and
  interactive booking form.
- MIT license, English README with social preview (`assets/social-preview.svg` / `.png`), and
  metadata for npm and GitHub.

[0.1.0]: https://github.com/f-wafa/taskvas/releases/tag/v0.1.0
