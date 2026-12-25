---
name: taskvas
description: "Use this skill ONLY when the user explicitly writes @taskvas in their message. Never auto-invoke it for ordinary task management, todo lists, or UI prototyping. When invoked, it manages a local Taskvas hub: tasks through the CLI, HTML/CSS prototypes for a preview canvas, and verified project archives."
---

# Taskvas

Taskvas is a local task board and prototype canvas for AI-assisted UI work. The AI writes tasks
and HTML prototypes into a local hub; the developer reviews them in a browser at
`http://127.0.0.1:4317`.

## When to use this skill

- Use it **only** when the user's message explicitly contains `@taskvas`.
- **Never auto-invoke** this skill for ordinary task management, to-do lists, planning, or UI
  prototyping requests, even when the conversation mentions tasks, boards, or prototypes.
- If the user did not write `@taskvas`, do not touch the hub or run `taskvas` commands. Answer the
  user's request normally.
- Once invoked, follow this workflow for every task/prototype/archive action in the session.

## Data location (hub)

All durable Taskvas data lives in a single **hub** outside the user's project repository. Hub
resolution order:

1. `--hub <dir>` global flag (may appear anywhere in the command)
2. `TASKVAS_HOME` environment variable
3. `~/.taskvas` (default)

```
<hub>/
├─ links.json                       # { "<absolute project path>": "<slug>" }
├─ projects/
│  └─ <slug>/
│     ├─ project.md                 # name, slug, created + description
│     ├─ tasks/T-0001.json          # one JSON file per task
│     ├─ prototypes/
│     │  └─ <taskId>/<prototype>/   # discovered from folders, not JSON
│     │     ├─ index.html           # required, responsive
│     │     ├─ mobile.html          # optional, distinct mobile layout
│     │     └─ assets...            # optional relative assets
│     ├─ canvas.json                # optional, written by the web UI
│     └─ comments.json              # optional, pinned canvas comments and replies
└─ archive/YYYY/MM/DD/<slug>.zip
```

- Never create `.taskvas/`, `tasks/`, `prototypes/`, `project.md`, `links.json`, `canvas.json`,
  or `comments.json` inside the user's project repository. The repository stays clean; only the
  hub holds Taskvas data.
- The linked project folder is only an identity anchor in `links.json`. Tasks and prototypes live
  in the hub, not in the repo.

## Workflow

### 1. Make sure the project is linked

Run from the user's project directory:

```sh
taskvas where
```

- On success it prints the absolute hub project directory (e.g. `~/.taskvas/projects/my-app`).
- If it fails with "No project is linked…", link the folder first:

```sh
taskvas project link <slug> .
```

- `<slug>`: lowercase letters, digits, and dashes (max 63 chars), e.g. `toko-online`. Add
  `--name "Display Name"` and `--desc "Short description"` when creating a new project.
- `taskvas project link` creates the project if it does not exist and preserves an existing
  `project.md` when re-linking. `taskvas project list` lists hub projects.
- Never edit `links.json` by hand.

### 2. Manage tasks through the CLI

Always use `taskvas task ...`. Never edit `tasks/*.json` directly.

```sh
taskvas task add "Build the login page" --desc "Form, validation, error state" \
  --priority high --tag ui --tag auth
taskvas task list
taskvas task list --status doing
taskvas task update T-0001 --status doing
taskvas task update T-0001 --title "New title" --desc "Updated notes" \
  --priority medium --tag ui
```

- New tasks start as `todo` with `medium` priority. Status values: `todo`, `doing`, `done`,
  `blocked`. Priorities: `low`, `medium`, `high`.
- `task add` accepts `--desc`, `--priority`, and repeatable `--tag`.
- `task update` accepts `--title`, `--desc`, `--status`, `--priority`, and repeatable `--tag`.
  Passing any `--tag` **replaces all existing tags** on the task.
- If the current folder is not linked (or you need another project), add `--project <slug>` to
  `task add`, `task list`, or `task update`, or pass `--hub <dir>` to target another hub.
- Move a task to `doing` when work starts and to `done` only when the work is finished.

### 3. Build prototypes in the hub

Get the hub project directory from `taskvas where` (the `HUB_DIR` below), then write plain
HTML/CSS/JS under `prototypes/<taskId>/<prototype>/`:

```
$HUB_DIR/prototypes/T-0002/booking-v1/
├─ index.html
├─ mobile.html        # optional, when mobile needs a different structure
└─ assets/...         # optional, relative paths inside this folder only
```

Requirements:

- Folder path is `prototypes/<taskId>/<prototype>/index.html`. `<taskId>` must be an existing
  task (e.g. `T-0002`); `<prototype>` is a short lowercase name such as `login-v1`.
  The relation to the task comes from the folder name — never add prototype fields to task JSON.
- `index.html` is required. Include
  `<meta name="viewport" content="width=device-width, initial-scale=1">` and responsive CSS with a
  mobile breakpoint at `<= 480px`.
- Create `mobile.html` in the same folder when the mobile layout differs structurally from the
  desktop page. The canvas mobile frame (390×844) uses `mobile.html` when present, otherwise
  `index.html`. Desktop (1440×900) and tablet (768×1024) frames always use `index.html`.
- Pure HTML/CSS/JS: no build step, no framework requirement, and **no CDN or external network requests**
  (no external fonts, scripts, stylesheets, images, or `fetch` calls). Inline styles and scripts or
  relative assets inside the prototype folder are both fine.
- Make it a real, usable design: semantic headings and landmarks, labelled form controls,
  keyboard-operable buttons, visible focus states, readable contrast, and realistic copy (no
  lorem ipsum). Prototypes render inside a sandboxed iframe, so avoid relying on same-origin
  storage or parent-page access.
- Multiple prototypes may exist for one task (`home-v1`, `home-v2`); each is discovered
  automatically from its folder.
- Do **not** create or edit `canvas.json`. The UI auto-layouts new prototypes and saves frame
  positions itself.

Update task status through the CLI as you go, e.g.:
`taskvas task update T-0002 --status doing`, and later `--status done`.

### 4. Preview in the web UI

```sh
taskvas start
```

- Opens `http://127.0.0.1:4317` by default. Optional: `taskvas start --no-open --port 4320`.
- If Taskvas is already running for the hub, the command reports the existing URL and exits with
  an error — reuse that URL instead of starting a second server. Stop it with `taskvas stop`.
- Tell the user the URL and what to review: **Board** for tasks, **Canvas** for prototype frames
  (pan, zoom, drag, interact, pinned review comments), and **Archive** for archived projects.
- Do not kill server processes or delete hub runtime files manually; `taskvas stop` is the
  supported way to stop.

### 5. Work through review comments

Human reviewers pin comments on canvas frames in the web UI. Read them with the CLI — never by
opening `comments.json`:

```sh
taskvas comment list --status open --json
taskvas comment list --prototype T-0001/landing --json
taskvas comment add "Catatan implementasi" --prototype T-0001/landing --frame mobile \
  --x 0.5 --y 0.82
taskvas comment reply C-0001 "Sudah diganti ke warna primary-700."
taskvas comment resolve C-0001
taskvas comment reopen C-0001
```

- `comment list` defaults to all statuses; `--status open|resolved|all` filters it and
  `--prototype <taskId/prototype>` filters by prototype. `--json` prints only valid JSON to
  stdout (an array for `list`, a comment object for the other commands).
- `comment add` requires `--prototype`, `--frame` (`desktop`, `tablet`, or `mobile`), and anchor
  coordinates `--x` / `--y` between 0 and 1 relative to the frame viewport. The anchor is clamped
  to `0..1`; the prototype folder does not have to exist yet.
- CLI commands default to author `agent`; API/UI comments default to author `human`.
- Fix the prototype, then reply with what changed and `resolve` the thread. Use `reopen` if a
  resolved issue needs another pass. Comments survive archive/restore with the project.
- `--project <slug>` works with `comment` commands (`taskvas --project demo comment list ...`)
  and `comment list --project demo`; default project is the linked folder.

### 6. Archive only after explicit user confirmation

Archiving builds a zip, verifies it, and then **removes the active project from the hub**. Never
run it unprompted.

1. Summarize the project state (task and prototype counts) and ask the user to confirm archiving.
2. After confirmation, run from the linked project folder (or pass the slug):

```sh
taskvas archive --note "Short handover note"
taskvas archive <slug> --note "Short handover note"
```

3. Report the resulting zip path under `archive/YYYY/MM/DD/<slug>.zip` and any snapshot warning.
4. Inspect or restore only as requested:

```sh
taskvas archive list
taskvas restore <slug|path.zip>
```

- `restore` fails if an active project with the same slug exists. `--force` is rejected in this
  version, so ask the user to archive or remove the active project through the CLI first if they
  want to replace it. Confirm with the user before restoring; never delete an active project
  manually to resolve the conflict. Restored projects include their `canvas.json` layout and
  re-link recorded project folders that still exist.
- `taskvas doctor` checks hub integrity (links, task JSON, prototypes, archives). Run it if
  something looks inconsistent and report issues instead of hand-editing hub files. Pass
  `--strict` when you need a non-zero exit code for scripts or CI.

## Never do

- Never auto-invoke this skill without an explicit `@taskvas` in the user's message.
- Never create Taskvas data files in the user's project repository.
- Never hand-edit `tasks/*.json`, `links.json`, or `canvas.json`; use `taskvas` commands (or
  the local web API through the UI). Never edit `comments.json` directly either — the comment
  CLI and REST API are the only writers.
- Never overwrite `canvas.json` or delete hub data (projects, archives, tasks, comments) outside the
  CLI flow.
- Never put external requests, CDNs, or build tooling in prototypes.
- Never archive or restore without the user's explicit confirmation.
