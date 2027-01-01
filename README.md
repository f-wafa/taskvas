![Built with AI assistance](https://img.shields.io/badge/%F0%9F%A4%96-Built%20with%20AI%20assistance-121214?style=flat-square&labelColor=f0a03c)

# Taskvas

**Your AI agent builds the HTML/CSS prototypes. Taskvas gives you the local board and Figma-like canvas to review them live.**

[![npm](https://img.shields.io/npm/v/taskvas?style=flat-square&color=f0a03c&label=npm)](https://www.npmjs.com/package/taskvas)
[![license MIT](https://img.shields.io/badge/license-MIT-86b58a?style=flat-square&labelColor=121214)](./LICENSE)
[![node 20+](https://img.shields.io/badge/node-%E2%89%A520-e8e2d6?style=flat-square&labelColor=121214)](https://nodejs.org)
[![works with Codex, Claude Code, OpenCode, Hermes, Antigravity](https://img.shields.io/badge/agents-Codex%20%C2%B7%20Claude%20Code%20%C2%B7%20OpenCode%20%C2%B7%20Hermes%20%C2%B7%20Antigravity-f0a03c?style=flat-square&labelColor=121214)](#skill-taskvas)

![Taskvas demo: hover tasks on the board, switch to the canvas, zoom into a live prototype, drag a frame, interact, and fit the view](./assets/demo.gif)

Taskvas is a local task board and prototype canvas for AI-assisted UI work. A CLI-driven skill
lets an AI manage tasks and write plain HTML/CSS prototypes into a local hub; you review the board,
pan and zoom live prototype frames, and archive finished projects from a browser on
`127.0.0.1`.

**Works with Codex, Claude Code, OpenCode, Hermes, and Antigravity.** `npm install -g taskvas`
offers to install the manual-only `@taskvas` skill for whichever agents you pick — one workflow
for tasks, plain HTML/CSS prototypes, live review, and archiving, with no copy-paste prompt files.

Everything runs on your machine. The web server binds to localhost, prototypes load from the hub
with no external requests, and all durable data lives in a single hub folder outside your project
repositories.

### Why Taskvas?

- **No Figma file, no build step.** Prototypes are plain HTML/CSS folders. Each one renders live as
  Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) frames — and still works when you
  click **Interact**.
- **A real home for AI UI work.** Tasks, prototypes, and canvas layout persist in one portable hub
  folder instead of chat history or your app repo.
- **Fits your agent.** One manual-only `@taskvas` skill for Codex, Claude Code, OpenCode, Hermes,
  and Antigravity — never auto-invoked and never hand-editing hub JSON.
- **Private by default.** The server binds to `127.0.0.1`, fonts are self-hosted, and prototypes
  make no external requests.
- **Archive with confidence.** Finished projects become a verified zip you can browse, download,
  or restore later.

## Screenshots

All screenshots use the bundled [`examples/demo`](./examples/demo) hub (Mira Ceramics).

**Dark theme (default)**

![Taskvas board: four columns of tasks with priority, tags, and prototype thumbnails](./assets/screenshots/board.png)

![Taskvas canvas: live Desktop, Tablet, and Mobile prototype frames on the cutting-mat stage](./assets/screenshots/canvas.png)

**Light theme**

![Taskvas board in the light theme: warm paper surfaces and ink text](./assets/screenshots/board-light.png)

![Taskvas canvas in the light theme: the cutting-mat stage on paper](./assets/screenshots/canvas-light.png)

<details>
<summary>More screenshots — task dialog and archive view</summary>

![New task dialog with title, description, status, priority, and tags](./assets/screenshots/new-task-dialog.png)

![Archive view listing a verified project archive with download and restore actions](./assets/screenshots/archive.png)

</details>

![Taskvas social preview: every task, pinned to the light table](./assets/social-preview.png)

## Features

- **Board** — four columns (Todo, Doing, Done, Blocked), task cards with priority, tags, a short
  description, and up to three prototype frame thumbnails per card. Create, edit, move, and delete
  tasks from the UI with keyboard-friendly dialogs and inline validation.
- **Canvas** — a Figma-like darkroom stage with an adaptive cutting-mat grid. Every prototype is
  rendered live at real viewport sizes as three frames: Desktop (1440×900), Tablet (768×1024), and
  Mobile (390×844). Pan, zoom, drag frames, nudge with the keyboard, interact with prototypes,
  reload a frame, or open it in a new tab. Positions are saved to `canvas.json` automatically;
  `Reset position` and `Reset layout` restore the original auto-layout. Turn on **Comment** (`C`)
  to pin review notes on any frame, reply in threads, and resolve or reopen them for the agent
  review loop.
- **Canvas comments** — pinned comments live in `comments.json` inside the hub project with
  monotonic IDs (`C-0001`, `C-0001-R1`, …). The canvas toolbar shows the open-comment count; a
  thread panel handles replies, Resolve/Reopen, and inline-confirmed Delete. The CLI exposes the
  same store to agents via `taskvas comment list|add|reply|resolve|reopen`.
- **Responsive prototypes** — each prototype is a folder with `index.html` and an optional
  `mobile.html`. The mobile frame uses `mobile.html` when present and falls back to `index.html`.
- **Archive & restore** — archive a project into a verified zip (including its canvas layout and
  comments), browse metadata in the Archive view, download or restore it. Restores re-link project
  folders that still exist and never overwrite an active project with the same slug.
- **Portable hub** — tasks, projects, prototypes, canvas layouts, and archives live in one
  directory (`~/.taskvas` by default or `$TASKVAS_HOME`). Hub snapshots use a local git repository
  on a best-effort basis.
- **`@taskvas` agent skill** — a manual-only skill that teaches an AI to drive the CLI and write
  prototypes without touching `tasks/*.json`, `links.json`, or `canvas.json` by hand.

## Requirements

- Node.js 20 or newer (npm included)
- A modern browser (Chrome, Edge, Firefox, or Safari)

## Installation

### From npm

Install the CLI globally:

```sh
npm install -g taskvas
taskvas help
```

During a global install, Taskvas offers to install its `@taskvas` AI skill and asks which
agents to set up: **Codex**, **Claude Code**, **Antigravity**, **Hermes**, or **OpenCode**. You
can run the picker again at any time:

```sh
taskvas skill install        # choose agents interactively
taskvas skill install --all  # install for all five agents
taskvas skill status         # show where the skill is installed
```

Non-interactive or CI installs skip the prompt and print a reminder instead; set
`TASKVAS_SKIP_SKILL_SETUP=1` to suppress the postinstall step entirely.

Or run it without a global install:

```sh
npx taskvas help
```

### From source

```sh
git clone https://github.com/f-wafa/taskvas.git
cd taskvas
npm install
npm link
```

`npm link` exposes the `taskvas` command globally. You can also run the CLI without linking via
`node bin/taskvas.js <command>`, or `npm start` from the repository.

Verify the install:

```sh
taskvas help
```

## Quickstart

Taskvas stores data in `~/.taskvas` unless `TASKVAS_HOME` (or `--hub <dir>`) points elsewhere. To
keep a project isolated, set `TASKVAS_HOME` before running any command:

```sh
export TASKVAS_HOME="$HOME/taskvas-hub"
```

PowerShell:

```powershell
$env:TASKVAS_HOME = "$HOME\taskvas-hub"
```

1. **Link your working folder** to a hub project (creates the project if missing):

   ```sh
   cd ~/code/my-app
   taskvas project link my-app . --name "My App" --desc "Design and build the storefront"
   taskvas where
   ```

2. **Add tasks** through the CLI:

   ```sh
   taskvas task add "Design the landing page" --desc "Hero, pricing, CTA" --priority high --tag ui
   taskvas task add "Build the checkout flow" --priority medium --tag checkout
   taskvas task list
   ```

3. **Write a prototype** inside the hub project directory printed by `taskvas where`:

   ```text
   <hub>/projects/my-app/prototypes/T-0001/landing-v1/index.html
   <hub>/projects/my-app/prototypes/T-0001/landing-v1/mobile.html   # optional
   ```

   Prototypes are plain, self-contained HTML/CSS (inline or relative assets, no CDN or build step)
   with a mobile viewport meta tag and responsive styles.

4. **Start the local UI** and open the printed URL (default `http://127.0.0.1:4317`):

   ```sh
   taskvas start
   taskvas start --port 4320 --no-open
   ```

   Board and Canvas pick up the new task and prototype on refresh. Stop the server with
   `taskvas stop`.

5. **Archive** a finished project. The zip is verified before the active project folder is removed:

   ```sh
   taskvas archive --note "Handed over to the client"
   taskvas archive list
   taskvas restore my-app
   ```

## Web UI

- **Light and dark themes** — the top-bar theme button switches between the default Darkroom
  Machined dark theme and the warm-paper light theme. The choice is saved in `localStorage`
  (`taskvas.theme`); until you choose, the UI follows your system `prefers-color-scheme`. The
  theme is applied before first paint, so there is no flash of the wrong palette.
- **Board** — project header with task/prototype counts, **New task** and **Refresh**. Click a card
  (or press Enter/Space on it) to edit; change status in the dialog to move it between columns.
  Deleting asks for an inline confirmation. Broken hub files surface as a non-blocking warning
  banner.
- **Canvas** — toolbar with project name, `N prototypes · 3N frames`, save status, zoom controls
  (`−`, current zoom, `+`, `Fit`), and **Reset layout**. The stage supports:
  - drag the background, Space+drag, wheel/two-finger scroll, or touch to pan;
  - Ctrl/⌘+wheel or pinch to zoom around the cursor, plus `+`/`-`, `0` to fit, and `Fit`;
  - drag a frame by its label bar, or focus the label and use arrow keys (±10 px, Shift ±100 px);
  - double-click a frame (or open its `⋯` menu) to toggle **Interact**; click the label or press
    Escape to leave interaction;
  - the `⋯` menu also offers **Reload frame**, **Open in new tab**, and **Reset position**;
  - **Reset layout** returns every frame to its auto-layout slot and re-fits the view.
  - **Comment** in the toolbar (or press `C` outside a text field) toggles comment mode. Click a
    point on a frame to open the composer dialog and save a pin; pins show their display number
    and remain attached to the frame through zoom, pan, drag, and reset. Click a pin to open the
    thread panel for the prototype/frame/point: reply, **Resolve**/**Reopen**, or **Delete** with
    inline confirmation. The toolbar badge counts `open` comments and updates from API responses
    after every action. Entering **Interact** turns comment mode off and lets
    clicks reach the prototype; leaving **Interact** restores pin clicks.
  Frame positions are saved with a short debounce (600 ms) to
  `PUT /api/projects/:slug/canvas`; failed saves show a retry action, and pending saves flush when
  switching projects or closing the page (using a keepalive request on `pagehide`). Comments are
  saved immediately through `/api/projects/:slug/comments` (never in `localStorage`).
- **Archive** — lists archives newest first with name, slug, date, counts, size, path, and note,
  and surfaces corrupt archive files as a non-blocking warning banner. Download the zip, or restore
  with an inline two-step confirmation. Restoring a slug that is still active returns a conflict
  error shown on that item; after a successful restore the archive list and project picker refresh
  and the restored project is selected.

The interface is keyboard navigable and respects reduced-motion preferences.

## Skill (`@taskvas`)

Taskvas ships with a manual-only agent skill in [`SKILL.md`](./SKILL.md).

- **Invoke it explicitly:** write `@taskvas` in your message, for example
  `@taskvas add tasks for the checkout flow and prototype the cart page`.
- **It never auto-invokes.** Ordinary task management, to-do lists, or UI prototyping requests are
  left alone unless the message contains `@taskvas`.
- **Install it:** run `taskvas skill install` and choose one or more agents (or pass
  `--agents codex,claude` or `--all`). A global `npm install -g taskvas` offers the same picker
  after install when running in a terminal. Each agent gets a `taskvas/SKILL.md` folder so the
  skill can be called as `@taskvas`:

  | Agent | Global skill location |
  |---|---|
  | Codex | `~/.codex/skills/taskvas/SKILL.md` |
  | Claude Code | `~/.claude/skills/taskvas/SKILL.md` |
  | Antigravity | `~/.gemini/config/skills/taskvas/SKILL.md` and `~/.gemini/antigravity-cli/skills/taskvas/SKILL.md` (installed together) |
  | Hermes | `~/.hermes/skills/taskvas/SKILL.md` |
  | OpenCode | `~/.config/opencode/skills/taskvas/SKILL.md` |

  `taskvas skill install --home <dir>` installs relative to another home directory, and
  `taskvas skill status` reports which agents already have the current `SKILL.md`.
- **Workflow it follows:**
  1. Checks the hub project with `taskvas where`; links the current folder with
     `taskvas project link <slug> .` when needed.
  2. Creates and updates tasks only through `taskvas task add|list|update`.
  3. Writes responsive prototypes to `<hub>/projects/<slug>/prototypes/<taskId>/<prototype>/index.html`
     (plus optional `mobile.html`), with no CDN, external requests, or build step.
  4. Starts the local UI with `taskvas start` so you can review the Board and Canvas.
  5. Reads human review comments with `taskvas comment list --status open --json`, fixes the
     prototype, replies with `taskvas comment reply`, and resolves the thread.
  6. Archives a project with `taskvas archive --note "..."` only after you confirm.

The skill never creates Taskvas files in your project repository and never hand-edits
`tasks/*.json`, `links.json`, `canvas.json`, or `comments.json`. See [`SKILL.md`](./SKILL.md) for the full rules,
commands, and prohibitions.

## Hub architecture

The hub is a single folder. Its default location is `~/.taskvas`; override it with the
`TASKVAS_HOME` environment variable or the global `--hub <dir>` flag.

```text
<taskvas hub>/
├─ links.json                         # { "<absolute project path>": "<slug>" }
├─ projects/
│  └─ toko-online/
│     ├─ project.md                   # frontmatter (name, slug, created) + description
│     ├─ tasks/
│     │  └─ T-0001.json               # one JSON file per task
│     ├─ prototypes/
│     │  └─ T-0001/
│     │     └─ login-v1/
│     │        ├─ index.html          # required, responsive
│     │        ├─ mobile.html         # optional, dedicated mobile layout
│     │        └─ assets...           # relative assets inside this folder
│     ├─ canvas.json                  # optional; frame positions written by the UI
│     └─ comments.json                # optional; pinned canvas comments and replies
└─ archive/
   └─ 2026/12/15/toko-online.zip      # verified archive (with archive.json manifest inside)
```

- **Links.** `links.json` maps absolute folder paths to project slugs. Lookup from the current
  directory uses the longest matching prefix (case-insensitive on Windows). No Taskvas files are
  ever placed in your project repository.
- **Slugs.** Lowercase letters, digits, and inner dashes, 1–63 characters
  (`^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`).
- **Tasks.** `tasks/T-000N.json` holds `id`, `title`, `description`, `status`
  (`todo | doing | done | blocked`), `priority` (`low | medium | high`), `tags`, `createdAt`, and
  `updatedAt`. IDs are sequential per project and not reused after deletion (a monotonic
  `tasks/.next-id` counter is kept alongside the task files); unknown fields are rejected on write.
- **Prototypes.** Discovered automatically at `prototypes/<taskId>/<prototypeSlug>/index.html` and
  identified as `<taskId>/<prototypeSlug>`. No JSON links a task to its prototype.
- **Canvas.** `canvas.json` stores world coordinates per frame (`desktop`, `tablet`, `mobile`).
  Missing entries fall back to the auto layout: desktop x=0, tablet x=1600, mobile x=2440, and the
  next prototype rows down by 1264.
- **Comments.** `comments.json` stores `{ version: 1, nextId, comments }`. Each comment records
  `id` (`C-NNNN`, never reused after delete), `prototypeId` (`<taskId>/<prototype>`),
  `frame` (`desktop | tablet | mobile`), normalized `anchor` (`{ x, y }` relative to the frame
  viewport, clamped 0..1), `body`, `author` (`human | agent`), `status` (`open | resolved`),
  timestamps, and `replies` (`C-0001-R1`, …). A comment whose prototype folder was removed stays
  valid but simply has no visible pin until the prototype returns.
- **Archives.** Written under `archive/YYYY/MM/DD/<slug>.zip` with `archive.json`, `project.md`,
  `canvas.json` when present, `comments.json` when present, `tasks/`, and `prototypes/`. Creation verifies the zip before
  deleting the active project folder and never overwrites an existing archive (a `-2`, `-3`, …
  suffix is added instead). Restore extracts to staging, re-links any recorded project folders
  that still exist, and refuses to overwrite an active slug with the same name.
- **Snapshots.** Before archive and restore operations, Taskvas makes a best-effort local git commit
  inside the hub (`snapshot: <label>`) so hub history can be inspected or rolled back to the state
  just before the mutation.
- **Atomic writes.** Hub files are written atomically, and `taskvas doctor` checks links, tasks,
  prototypes, comments, and archives for corruption or orphans. Use `taskvas doctor --strict` to exit 1 when
  issues are found.

## Demo hub

[`examples/demo`](./examples/demo) is a ready-to-run hub for the fictional **Mira Ceramics**
studio. It contains a project description, four tasks across all four board columns, and two
self-contained responsive prototypes (`home-v1` with desktop and mobile layouts, and `booking-v1`
with an interactive booking form and confirmation).

From the repository root, copy the demo hub to a temporary directory so running, archiving, or
restoring never mutates the git-tracked `examples/demo` folder:

```sh
npm install
cp -R examples/demo /tmp/taskvas-demo
TASKVAS_HOME=/tmp/taskvas-demo npm start
```

PowerShell:

```powershell
npm install
$demo = Join-Path $env:TEMP "taskvas-demo"
if (Test-Path $demo) { Remove-Item -Recurse -Force $demo }
Copy-Item -Recurse examples/demo $demo
$env:TASKVAS_HOME = $demo; npm start
```

Open the URL printed by the server (default `http://127.0.0.1:4317`):

- **Board** shows the Mira Ceramics project with four tasks (done, doing, todo, blocked).
- **Canvas** shows both prototypes as Desktop, Tablet, and Mobile frames; the Mobile frames load
  each prototype's `mobile.html`.
- **Archive** is empty until you archive the project.

The example folder is itself a portable hub, so it has no `links.json` (link entries use absolute
paths). To try the CLI against the copied hub:

```sh
cd /tmp/taskvas-demo
TASKVAS_HOME=/tmp/taskvas-demo taskvas project link demo .
TASKVAS_HOME=/tmp/taskvas-demo taskvas task list
```

## Commands

| Command | Description |
|---|---|
| `taskvas start [--port 4317] [--no-open]` | Start the local web server on `127.0.0.1`. Opens the browser unless `--no-open` is given. |
| `taskvas stop` | Stop the server recorded for this hub. |
| `taskvas project link <slug> [dir] [--name <name>] [--desc <text>]` | Link a folder (default: current directory) to a hub project; creates it if missing. |
| `taskvas project list` | List projects in the hub. |
| `taskvas where` | Print the absolute hub project directory linked to the current folder. |
| `taskvas task add <title> [--desc <text>] [--priority low\|medium\|high] [--tag <tag>]...` | Add a task to the current project. |
| `taskvas task list [--status todo\|doing\|done\|blocked]` | List tasks, optionally filtered by status. |
| `taskvas task update <id> [--title <text>] [--desc <text>] [--status <s>] [--priority <p>] [--tag <tag>]...` | Update a task; `--tag` replaces all tags. |
| `taskvas comment list [--status open\|resolved\|all] [--prototype <taskId/proto>] [--json]` | List canvas comments; `--json` emits only a JSON array. |
| `taskvas comment add <text> --prototype <taskId/proto> --frame <name> --x <0..1> --y <0..1> [--author human\|agent]` | Add a pinned comment (CLI default author: `agent`). |
| `taskvas comment reply <id> <text> [--author human\|agent]` | Reply to a comment (CLI default author: `agent`). |
| `taskvas comment resolve <id>` | Mark a comment resolved. |
| `taskvas comment reopen <id>` | Reopen a resolved comment. |
| `taskvas archive [<slug>] [--note <text>]` | Archive a project to a verified zip (default: project linked to cwd). |
| `taskvas archive list` | List archives in the hub. |
| `taskvas restore <slug\|path.zip>` | Restore an archive as an active project. `--force` is rejected explicitly in this version. |
| `taskvas doctor [--strict]` | Check hub integrity and print any issues; exits 0 even when issues are found unless `--strict` is passed. |
| `taskvas skill install [agents...] [--agents <list>] [--all] [--home <dir>]` | Install the `@taskvas` AI skill for Codex, Claude Code, Antigravity, Hermes, or OpenCode. Prompts when no agents are given. |
| `taskvas skill status [--home <dir>]` | Show which agents have the current `SKILL.md` and where it lives. |
| `taskvas help` | Show CLI help. |

Global options (usable before or after the subcommand):

- `--hub <dir>` — hub directory for this invocation (default `$TASKVAS_HOME` or `~/.taskvas`).
- `--project <slug>` — project for `task` and `comment` commands instead of the folder linked
  to the current directory.

## Development

```sh
npm install
npm test
```

The test suite uses Node's built-in test runner (`node --test`) and covers the hub, projects,
tasks, comments, archives, snapshots, doctor, CLI, server/API, web UI helpers, and the bundled
demo hub. The
web UI under `web/` is dependency-free ES modules and CSS; there is no client build step.

See [`DESIGN.md`](./DESIGN.md) for the visual system and interaction details and
[`PRODUCT.md`](./PRODUCT.md) for the product brief. Local working notes (`prd.md`) are ignored by
git.

### Releasing

1. Bump `version` in `package.json` and add a matching `## [x.y.z] - YYYY-MM-DD` section to `CHANGELOG.md`.
2. Commit and push the release commit to `main`.
3. Run `npm publish`.

The `postpublish` hook creates and pushes the annotated tag `vx.y.z`, then creates the GitHub
release `Taskvas vx.y.z` from the changelog section. It requires `git` and an authenticated `gh`
CLI. To retry or backfill a release, run `npm run release:github`; preview the notes with
`npm run release:github -- --dry-run`.

## License

[MIT](./LICENSE) © f-wafa
