# Taskvas

Taskvas is a local task board and prototype canvas for AI-assisted UI work. A CLI-driven skill
lets an AI manage tasks and write plain HTML/CSS prototypes into a local hub; you review the board,
pan and zoom live prototype frames, and archive finished projects from a browser on
`127.0.0.1`.

## Skill (`@taskvas`)

Taskvas ships with a manual-only agent skill in [`SKILL.md`](./SKILL.md).

- **Invoke it explicitly:** write `@taskvas` in your message, for example
  `@taskvas add tasks for the checkout flow and prototype the cart page`.
- **It never auto-invokes.** Ordinary task management, to-do lists, or UI prototyping requests are
  left alone unless the message contains `@taskvas`.
- **Install it:** copy `SKILL.md` into your agent's skills directory, for example
  `~/.config/opencode/skills/taskvas/SKILL.md` for OpenCode (use the equivalent folder for your
  agent). Keep the folder name `taskvas` so the skill can be called as `@taskvas`.
- **Workflow it follows:**
  1. Checks the hub project with `taskvas where`; links the current folder with
     `taskvas project link <slug> .` when needed.
  2. Creates and updates tasks only through `taskvas task add|list|update`.
  3. Writes responsive prototypes to `<hub>/projects/<slug>/prototypes/<taskId>/<prototype>/index.html`
     (plus optional `mobile.html`), with no CDN, external requests, or build step.
  4. Starts the local UI with `taskvas start` so you can review the Board and Canvas.
  5. Archives a project with `taskvas archive --note "..."` only after you confirm.

The skill never creates Taskvas files in your project repository and never hand-edits
`tasks/*.json`, `links.json`, or `canvas.json`. See [`SKILL.md`](./SKILL.md) for the full rules,
commands, and prohibitions.

## Demo hub

[`examples/demo`](./examples/demo) is a ready-to-run hub for the fictional **Mira Ceramics**
studio. It contains a project description, four tasks across all four board columns, and two
self-contained responsive prototypes (`home-v1` with desktop and mobile layouts, and `booking-v1`
with an interactive booking form and confirmation).

From the repository root:

```sh
npm install
TASKVAS_HOME="$PWD/examples/demo" npm start
```

PowerShell:

```powershell
npm install
$env:TASKVAS_HOME = "$PWD\examples\demo"; npm start
```

Open the URL printed by the server (default `http://127.0.0.1:4317`):

- **Board** shows the Mira Ceramics project with four tasks (done, doing, todo, blocked).
- **Canvas** shows both prototypes as Desktop, Tablet, and Mobile frames; the Mobile frames load
  each prototype's `mobile.html`.
- **Archive** is empty until you archive the project.

The example folder is itself a portable hub, so it has no `links.json` (link entries use absolute
paths). To try the CLI against it without changing the repository, copy it first:

```sh
cp -R examples/demo /tmp/taskvas-demo
cd /tmp/taskvas-demo
TASKVAS_HOME=/tmp/taskvas-demo taskvas project link demo .
TASKVAS_HOME=/tmp/taskvas-demo taskvas task list
```
