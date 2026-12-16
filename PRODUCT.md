# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary user: a solo developer working locally with an AI assistant. The developer links a project folder to a hub, lets the AI create tasks and HTML/CSS prototypes, then reviews the work in the web UI. They are usually switching between several local projects and evaluating work at a glance rather than collaborating in real time.

## Product Purpose

Taskvas is a local task board and prototype canvas for AI-assisted UI work. It keeps task data and HTML/CSS prototypes in one hub outside the project repository, so a developer can see what the AI is working on, review the result as responsive frames, and archive a finished project as a verified zip. Success means the developer can understand a project's state and judge its prototypes in seconds, without managing JSON files or losing work to a failed archive.

## Positioning

The product combines a CLI/AI write path with a human review surface: the AI works through commands, the developer reviews through the web, and all durable data stays in a local hub that survives `npm install`, `git pull`, and repository cleanup. A neighboring task board could copy the columns; it could not copy the hub contract, prototype-as-folder relationship, and verified archive workflow.

## Operating Context

- Single-user, local-only tool. No login, cloud sync, multi-user collaboration, or database.
- The AI is instructed to use `taskvas task ...` and write prototypes only inside the hub's `prototypes/<taskId>/<prototype>/` folders.
- The developer uses the web UI to scan the board, open a project's prototypes, and manage archives.
- The CLI is the write path for tasks; the web UI also writes tasks and canvas positions through the local HTTP API.
- Work happens on a laptop or desktop, often with several projects linked to the same hub.
- Archives are destructive after verification; the user needs confidence that the zip is complete before the active project disappears.

## Capabilities and Constraints

- Hub data lives outside the project repository; linked folders are stored in `links.json`.
- Tasks are one JSON file each with `todo | doing | done | blocked` status and `low | medium | high` priority.
- Prototypes are discovered from folder structure, not from task JSON. Each prototype has a required responsive `index.html` and an optional `mobile.html`.
- The canvas shows desktop (1440), tablet (768), and mobile (390) frames. Mobile uses `mobile.html` when present, otherwise `index.html`.
- Archive creates a zip with an `archive.json` manifest, verifies it, then removes the active project; restore rejects an active slug conflict.
- Broken task files and canvas data must appear as warnings, never crash the app.
- The web UI is dark, canvas-first, uses a single accent colour, and all UI copy is English (existing brief constraint).
- Runtime is Node.js >= 20 with ESM; the only runtime dependency is `fflate`. The frontend is vanilla HTML/CSS/JS with no build step and no CDN or external assets.
- The web server binds to `127.0.0.1` only; prototype iframes are sandboxed.

## Brand Commitments

- Name: Taskvas. Voice: plain, technical, concise; no marketing hype or invented claims.
- The product is a working local tool, not a SaaS landing page. Chrome recedes; the board and canvas lead.
- Existing brief: dark theme, canvas-first composition, one accent colour, English UI copy.
- No logo asset, custom typeface, or photography has been supplied. Do not fabricate testimonials, customers, benchmarks, or product claims.

## Evidence on Hand

- `prd.md` (local working document, git-ignored) defines the product, data schemas, API, UI requirements, and task breakdown.
- The repository contains the CLI, hub/task/archive/server modules, and a first read-only web board implementation (`web/`).
- Tests cover hub linking, tasks, archives, doctor, server read/write APIs, and board helpers.
- There is no demo project or real user content yet; `examples/demo/` is planned but not present. Do not present synthetic demo data as real customer material.

## Product Principles

1. **The hub is the source of truth.** Keep durable data outside project repositories and preserve it across tooling changes.
2. **AI writes; the human reviews.** Task mutations go through the CLI/API, never by hand-editing JSON.
3. **Board first, canvas second.** A developer should understand project state before diving into prototype detail.
4. **Broken data becomes a warning.** A malformed file must never take down the board or hide the rest of the project.
5. **Destructive actions earn trust.** Verify archives before deleting; make restore conflicts explicit.
6. **Local speed over ceremony.** No accounts, sync, build step, or network dependency for the core review loop.

## Accessibility & Inclusion

- Target WCAG 2.2 AA for the web UI: text contrast at least 4.5:1, large text at least 3:1.
- Full keyboard access with visible focus rings; tab order follows the visual reading order.
- Respect `prefers-reduced-motion`; avoid motion that blocks or distracts from review work.
- Use semantic HTML, labelled controls, and live regions for loading/error/warning updates.
- Support a usable layout on narrow screens, including the board's horizontal flow.
