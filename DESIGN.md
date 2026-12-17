---
name: Taskvas
description: Local task board and prototype canvas for AI-assisted UI work, reviewed on a darkroom light table.
colors:
  room: "#0a0a0b"
  base: "#121214"
  base-2: "#17171a"
  line: "#26262a"
  line-strong: "#34343a"
  bone: "#e8e2d6"
  dim: "#a39d90"
  faint: "#8b8579"
  safelight: "#f0a03c"
  blocked: "#e2564a"
  done: "#86b58a"
typography:
  title:
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif'
    fontSize: "22px"
    fontWeight: 650
    lineHeight: "1.2"
    letterSpacing: "-0.02em"
  card-title:
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif'
    fontSize: "13.5px"
    fontWeight: 600
    lineHeight: "1.3"
    letterSpacing: "-0.005em"
  body:
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.5"
  body-small:
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif'
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: "1.45"
  label:
    fontFamily: '"Cascadia Mono", "Cascadia Code", Consolas, ui-monospace, monospace'
    fontSize: "11px"
    fontWeight: 500
    lineHeight: "1.5"
    letterSpacing: "0.05em"
  canvas-label:
    fontFamily: '"Cascadia Mono", "Cascadia Code", Consolas, ui-monospace, monospace'
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "1.25"
    letterSpacing: "0.02em"
rounded:
  xs: "1px"
  sm: "2px"
  md: "3px"
  round: "50%"
spacing:
  xxs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "18px"
  gutter: "26px"
components:
  button-ghost:
    backgroundColor: "{colors.base-2}"
    textColor: "{colors.bone}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
    height: "32px"
  button-primary:
    backgroundColor: "{colors.safelight}"
    textColor: "{colors.room}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
    height: "32px"
  button-danger-solid:
    backgroundColor: "{colors.blocked}"
    textColor: "{colors.room}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
    height: "32px"
  task-dialog:
    backgroundColor: "{colors.base}"
    textColor: "{colors.bone}"
    rounded: "{rounded.md}"
  task-input:
    backgroundColor: "{colors.base-2}"
    textColor: "{colors.bone}"
    rounded: "{rounded.sm}"
    padding: "7px 10px"
    height: "36px"
  canvas-tool:
    backgroundColor: "{colors.base-2}"
    textColor: "{colors.bone}"
    rounded: "{rounded.sm}"
    padding: "5px 10px"
    height: "34px"
  canvas-frame-label:
    backgroundColor: "{colors.base-2}"
    textColor: "{colors.bone}"
    rounded: "{rounded.sm}"
    padding: "4px 7px"
  project-select:
    backgroundColor: "{colors.base-2}"
    textColor: "{colors.bone}"
    rounded: "{rounded.sm}"
    padding: "6px 30px 6px 10px"
    height: "34px"
  tab:
    textColor: "{colors.dim}"
    padding: "8px 0 9px"
    height: "36px"
  tab-active:
    textColor: "{colors.bone}"
    padding: "8px 0 9px"
  task-card:
    backgroundColor: "{colors.base}"
    textColor: "{colors.bone}"
    rounded: "{rounded.md}"
  priority-high:
    textColor: "{colors.safelight}"
  tag:
    backgroundColor: "{colors.base}"
    textColor: "{colors.dim}"
    rounded: "{rounded.xs}"
    padding: "1px 4px"
---

# Design System: Taskvas

## Overview

**Creative North Star: "The Contact Sheet"**

Taskvas is a darkroom: near-black room, a single safelight rule along the top edge, and every task laid out as a strip of prototype frames you can scan at a glance. The developer is not browsing a marketing page; they are checking what the AI has produced. So the chrome is thin, the ground never competes, and the prototype count on each card is not a number in a corner but a three-frame strip with frame numbers — the product's own signature move.

The world enters only through palette, type, density, and that one signature move. Navigation stays standard: a project select, three tabs, four columns. Colour does real work: safelight amber is the single accent (high priority, the active tab, the wordmark pixel, frame numbers), red means blocked, green means done, grey means untouched. Black and bone carry everything else.

Rejected directions from the same round: edge-notched card decks (archival, flat), emission-line rails (replaced columns with a rail), bitmap specimens (poster type fights task titles), orienteering maps (terrain palette breaks the single accent), ticket wallets (sequential flow), acetate manuals (tab rail as navigation), and streaming walls (metadata hidden until focus).

**Key Characteristics:**
- Near-black room with one warm safelight amber accent and semantic state hues.
- Contact-sheet cards: a three-frame wireframe strip sits above every task title.
- Mono labels at 11px with wide tracking; body in the native Windows system face.
- Hairline 1px rules and 2–3px radii; no shadows anywhere.
- Horizontal snap-scrolling columns on narrow screens; no hiding of any card.

## Colors

A warm darkroom palette: carbon room, warm bone ink, one safelight accent, and three state hues that always carry meaning.

### Primary
- **Safelight Amber** (#f0a03c): the single accent. Top lamp rule, active tab underline, the second wordmark pixel, high priority, frame numbers, focus ring, eyebrow labels, canvas placeholders.
- **Amber Ink** (#0a0a0b): text placed on a filled amber surface (selection).

### Neutral
- **Room Black** (#0a0a0b): page ground and top bar; the darkroom itself.
- **Film Base** (#121214): card surfaces.
- **Film Base Raised** (#17171a): button and select fills, inline code.
- **Hairline** (#26262a): borders, column rules, frame gaps, card-footer rule.
- **Hairline Strong** (#34343a): interactive control borders, empty-state dash.
- **Bone** (#e8e2d6): primary text, count numbers, project title.
- **Dim** (#a39d90): secondary text, descriptions, inactive tabs, column headings, tags.
- **Faint** (#8b8579): tertiary meta — task IDs, frame counts, section labels, placeholders. Still ≥ 5:1 on both grounds.

### Tertiary (state only — never decorative)
- **Blocked Red** (#e2564a): blocked column dot, blocked card border, warnings count, warning icon.
- **Done Green** (#86b58a): done column dot only.

### Named Rules

**The Safelight Rule.** Amber is the only accent. If a surface needs emphasis and it is not a state (blocked/done), it earns amber or it stays bone. Never introduce a second accent hue.

**The State Earns Hue Rule.** Red and green appear only where they mean blocked or done. A card in Done is not green; its column dot is.

**The AA Floor Rule.** Body and meta text is never darker than Faint (#8b8579), which holds ≥ 5:1 on Room and Film Base. Functional text is never smaller than 11px; only the aria-hidden frame strip numbers sit at 8px.

## Typography

**Title / Body Font:** Segoe UI Variable Text with Segoe UI and system-ui fallbacks. The native Windows face keeps the tool local and fast; no external fonts are fetched.

**Label / Mono Font:** Cascadia Mono with Cascadia Code, Consolas, and ui-monospace fallbacks. Used for counts, tabs strip, column headings, priority badges, tags, task IDs, and frame numbers.

### Hierarchy
- **Project title** (650, 22px, 1.2, -0.02em): project name above the board; drops to 20px at ≤860px.
- **Archive view title** (650, 22px, -0.02em): reuses the project title scale above the archive list; item names sit at 17px/600, -0.01em.
- **Placeholder heading** (600, 20px, -0.015em): generic placeholder blocks.
- **Card title** (600, 13.5px, 1.3, -0.005em): task title, wraps to two or more lines without truncation.
- **Body** (400, 14px, 1.5): base text.
- **Card description** (400, 12.5px, 1.45, 2-line clamp): optional task description.
- **Mono label** (500–600, 11px, 0.04–0.16em tracking, uppercase where noted): column headings (0.16em), priority badges (0.08em), tags, frame counts, sheet strip, task IDs, picker label, slug pill.
- **Canvas label** (400, 12px, 1.25, 0.02em): canvas frame header bars, toolbar meta and zoom controls, canvas hint, zoom readout.
- **Eyebrow** (500, 11px, 0.16em uppercase, amber): placeholders and empty states.

## Layout

- **Top bar:** sticky at `top: 0`, min-height 58px, brand left, project select beside it, tabs pushed right. At ≤860px the tabs drop to a full-width third row.
- **Sheet strip:** full-width mono summary under the top bar — tasks, prototypes, frames (3 per prototype), blocked count, warning count, project slug on the right. Wraps on narrow screens.
- **Content gutters:** `clamp(16px, 2.4vw, 26px)` on all sides.
- **Board:** four equal columns (`repeat(4, minmax(0, 1fr))`), 18px gap, aligned to start so short columns do not stretch. At ≤1100px columns floor at 236px and the board scrolls horizontally. At ≤860px it becomes a snap-scrolling horizontal row of `minmax(260px, 82vw)` columns.
- **Column:** header rule, then cards stacked with 12px gaps. Empty columns show a dashed 22px-padded `No tasks` panel.
- **Canvas:** when the Canvas tab is active, `body.is-canvas` locks the page to `100vh` and the stage takes all remaining height under the top bar, sheet strip, and its own toolbar. The stage is an infinite world transformed by `translate(x, y) scale(zoom)` with top-left origin, over a screen-space graph-paper grid that tracks the transform; zoom is clamped 0.1–3. Fit pads by 56px (28px under 700px wide) and never zooms above 100%; with no frames, fit centres the world origin at 100%. Auto-layout reproduces the PRD preset: Desktop x=0, Tablet x=1600, Mobile x=2440, with rows 240px apart (next prototype y=1264 before saved canvas offsets). Saved `canvas.json` positions override auto-layout per frame; frame drags and arrow-key nudges persist back to it.
- **Spacing rhythm:** 4 / 6 / 8 / 12 / 16 / 18 / 26px.

## Elevation & Depth

Completely flat — no `box-shadow` elevation anywhere. Depth is tonal only: Room (#0a0a0b) → Film Base (#121214) → Base Raised (#17171a), separated by 1px hairlines. The blocked card alone gets a 1px tinted ring (`0 0 0 1px rgba(226,86,74,0.1)`) as a state indicator, not elevation.

**Shadow Vocabulary:** none. Interactions never lift with shadows; the only hover movement is a 1px translate on cards with a border-colour change.

## Shapes

- Radii are near-square: 1px for tags and the wordmark-free blocks, 2px for controls, warnings, and the slug pill, 3px for cards, columns' empty panels, and placeholders.
- Borders are 1px solid everywhere; 1px dashed for empty columns, empty states, placeholders, and the inner blank-frame marker.
- Cards clip overflow with `overflow: hidden` so the frame strip sits flush in the top rounded corners.
- Status dots are 5px circles. The brand mark is four 7px squares in a 2×2 grid with a 2px gap; the top-right square is amber.
- The frame strip is a 3-column grid with 1px gaps over a hairline background, giving each frame a 1px cut line.

## Components

### Brand Mark
Character: four pixels, one lit. Two-by-two grid of 7px squares; the second square uses Safelight Amber. Always paired with the wordmark "Taskvas" at 15px/600.

### Top Bar & Tabs
Character: quiet control rail. Sticky, hairline bottom. Tabs are text buttons (13px, 36px min height) with Dim text; the active tab is Bone with a 2px inset amber underline. Keyboard: arrow keys, Home, End; `aria-selected` and roving `tabindex`.

### Project Select
Character: instrument knob. Mono "PROJECT" label at 11px above/beside a 34px select with Film Base Raised fill, Hairline Strong border, 2px radius, and an inline SVG chevron. Focus-visible gets a 2px amber outline offset 2px. Disabled drops to Faint at 0.7 opacity.

### Sheet Strip
Character: darkroom log line. 11px mono, Faint base with Bone numbers. Blocked and warning counts switch to Blocked Red. Hidden until a project detail is loaded.

### Task Card (Signature Component)
Character: a frame strip clipped to a record. Film Base surface, Hairline border, 3px radius. Top: `card-frames` — three 62px frames, each numbered `01`–`03` (or `—` for blanks), filled with a deterministic wireframe variant (0–3) derived from the prototype slug, an amber accent bar, and an overflow chip `+N` on the third frame when more than three prototypes exist. Blocked cards swap the wireframe accent to red and tint the border and title. Body: title + uppercase priority badge (HIGH amber, MEDIUM Dim, LOW Faint), optional 2-line description, tag chips, right-aligned frame count (`N frames`, `aria-label="N prototypes"`), then a hairline-topped footer with the task ID. Hover: border to Hairline Strong and 1px lift. All frame art is `aria-hidden`.

### Priority Badge
Character: stencil mark, not a pill. 11px mono uppercase, 0.08em tracking, no background or border; colour carries the level (High = Safelight, Medium = Dim, Low = Faint).

### Tag Chip
Character: small catalog stamp. 11px mono, Dim text, 1px Hairline border, 1px radius, 1–4px padding.

### Warnings & Error Banners
Character: red notice on the bench. Tinted dark-red surface (#171312 warnings, #1a1211 error), full 1px red-tinted border (never a single side-tab), 2px radius, 13px/12.5px text. Warnings show a circular `!` icon, count in Bone, and a list of `file — message` rows with mono file codes. Errors include a ghost Retry button. `role="status"` for warnings, `role="alert"` for errors.

### Empty States & Placeholders
Character: blank contact frame. Dashed Hairline Strong border, 3px radius, #0e0e10 fill, amber eyebrow, bone heading, dim copy, inline `<code>` command hints.

### Board Actions & Buttons
Character: two-weight bench controls. Ghost buttons (`.btn`) are Base Raised with Hairline Strong border, 32px min height, 13px-ish text; used for Refresh, Cancel, Keep task. Primary (`.btn-primary`) fills Safelight Amber with Room Black 600 text for New task and Add task / Save changes. Danger (`.btn-danger`) is a red-text outline for the dialog Delete trigger; `.btn-danger-solid` fills Blocked Red with Room Black text for Delete permanently. Disabled controls drop to 0.55 opacity. Project header places Refresh and New task at the top right, opposite the project name.

### Task Dialog & Form (Native `<dialog>`)
Character: the same darkroom card, flipped open. One native modal `#task-dialog` serves create and edit: Film Base panel, 1px Hairline Strong border, 3px radius, no shadow, `::backdrop` at rgba(5,5,6,0.78). Header: mono kicker (task ID or "Board"), 18px heading, 32px close button. Fields use 11px mono uppercase labels (Dim), Base Raised inputs with Hairline Strong border, 2px radius, 36px min height, 13px text, Faint placeholder; Status is hidden on create (status defaults to todo) and shown with Priority in a two-column row on edit; tags are comma separated. Focus uses the amber ring; invalid fields turn the border Blocked Red and show an 11.5px Blocked Red message under the field. API errors surface in a tinted `role="alert"` box. Footer: Delete on the left; Cancel and the amber primary on the right. Delete opens an inline two-step confirmation block (blocked-red tinted border) with focus on the safe Keep task button; footer hides until cancelled. Escape and backdrop clicks close unless a mutation is in flight. `body.dialog-open` locks scroll.

### Card Interaction
Character: the frame strip is the button. Cards stay visually unchanged; a transparent full-card `.card-open` button with `aria-label="Open task: …"` sits above the card content, so pointer or keyboard (Tab then Enter/Space) opens the edit dialog. Focus shows the amber ring via `.card:focus-within`; the inner button hides its own outline to avoid a double ring.

### Canvas Stage & Toolbar
Character: the darkroom floor under the safelight, ruled like a cutting mat. Toolbar: Room Black bar with hairline bottom, project name at 14px/600 beside 12px mono meta (`N prototypes · 3N frames`), an optional inline save status (`Saving…`, `Saved` in Done Green, `Save failed` in Blocked Red with a `Retry save` ghost button, `role="status"`), and controls right-aligned as 34px Base Raised tool buttons (`−`, amber value button showing current zoom %, `+`, `Fit`, `Reset layout`; the reset button is disabled while the project has no prototypes and restores every frame to its auto-layout slot before re-fitting). Stage: Room Black ground with an adaptive graph-paper grid drawn as two CSS gradient layers — 1px `--grid-line-minor` (#17171b) cells every 40 world px, `--grid-line-major` (#26262a) every 5 cells. The grid is screen-space and re-syncs to the viewport on every pan/zoom: its cell size steps by powers of two so it never drops below 16px or grows past 64px, and its background offsets derive from the viewport x/y, so zooming out reveals coarser paper rather than a busy moiré. Cursor `grab`/`grabbing`, `touch-action: none`, focusable (`tabindex="0"`, amber inset focus ring) with a bottom-left 12px mono hint. A project with no prototypes still gets the live canvas: toolbar, grid, hint, pan/zoom, and `0` centring the world origin; a non-blocking, pointer-transparent dashed note (`No prototypes yet`, path hint, ghost `Refresh`) sits over it instead of replacing the stage. `body.is-canvas` locks scroll to the viewport.

### Canvas Frames & Labels
Character: the contact sheet itself, full scale and rearrangeable. Each prototype becomes three absolutely positioned `.canvas-frame` elements sized to the real preset (Desktop 1440×900, Tablet 768×1024, Mobile 390×844); the iframe keeps that exact CSS viewport so prototype media queries fire correctly, and the whole world is scaled with one CSS transform. Frames use `border-radius: 2px`, a 1px Hairline Strong outline inset over the iframe, and a #0e0e10 ground. Each frame carries a `.canvas-frame-label` header bar sitting flush above it, `title` and `aria-label` carrying the full prototype name, viewport, and source. The bar is the frame's drag handle: `pointer-events: auto`, `cursor: grab`/`grabbing`, focusable, `role="group"`, and it moves the frame in world coordinates (delta ÷ zoom, 1px rounding). Arrow keys nudge a focused label by 10px (Shift 100px). The bar is counter-scaled by `1/zoom` so its type stays a constant 12px, while its width is `frameWidth × zoom` so it always matches the frame's visual width; it stays a single 30px row and uses container queries to drop the source below 260px and the viewport below 180px before the id itself ellipsizes. Long content never overlaps a neighbour. A 24px `⋯` button opens an in-label action menu with `Interact`/`Done` (`aria-pressed`), `Reload frame`, `Open in new tab` (`target="_blank"`, `rel="noopener noreferrer"`), and a hairline-separated `Reset position` that snaps one frame back to its auto-layout slot. The label clips its text while idle, but `.is-menu-open` lifts the overflow clip so the menu paints above the frame and stays fully clickable at any zoom. Mobile source `mobile.html` is highlighted in Safelight Amber and gets an `.is-mobile-source` marker; when absent the mobile frame falls back to `index.html`. Iframes are `sandbox="allow-scripts allow-forms allow-modals allow-popups"`, `loading="lazy"`, `tabindex="-1"`, and `pointer-events: none` so the stage owns pan/zoom until interaction mode is entered.

### Canvas Interaction, Persistence & Shortcuts
Character: camera moves that never tax the frames, and edits that survive a refresh. Double-click a frame (or choose `Interact`) to enter interaction for that single frame: the stage gets `.has-interaction`, the frame gets `.is-interacting` with an amber inset ring, its iframe flips to `pointer-events: auto` and `tabindex="0"`, and the menu item reads `Done`. Clicking the label, the `Done` item, or pressing Escape leaves interaction. Dragging a frame queues a debounced save (600ms) through `PUT /api/projects/:slug/canvas`; the payload keeps every prototype's saved frames, writes the dragged prototype's three resolved positions, and updates `canvas.json` atomically. `Reset position` in a frame menu and toolbar `Reset layout` use pure `resetFramePosition`/`resetAllFramePositions` helpers, update the DOM positions immediately, queue the same debounced save, and the global reset also re-fits the viewport. Save state is reported inline and a failed save keeps the payload for `Retry save`. Pending saves flush on project switch and `pagehide`. Drag the background to pan; hold Space and drag to pan even over a frame; non-modifier wheel/two-finger scroll pans; Ctrl/⌘ + wheel or trackpad pinch zooms anchored at the cursor; two-pointer touch pinch zooms and pans around the midpoint. While navigating, the stage adds `.is-navigating`, shows the transparent `#canvas-overlay` above iframes (`pointer-events: auto`) and forces iframes to `pointer-events: none`; the state clears 140ms after the last wheel/pointer end. Toolbar `−`/`+` step ×1.2 around stage centre; the zoom readout resets to 100%; `Fit` re-fits. Keyboard when Canvas is active and not typing: `0` fit, `+`/`=` zoom in, `-` zoom out, Space enables pan, Escape closes a frame menu or cancels a drag/interaction. Resizing refits only while the view is untouched.

### Archive View
Character: the contact sheet's cold-storage drawer, ordered like a ledger. Header mirrors the board project head (`Archive` eyebrow, `Archived projects` title, one-line description, mono summary `N archives · total size`, `Refresh` button). Each archive is a flat hairline-separated row (no cards, no shadows): project name + slug pill + optional `Active project` flag in Done Green when the slug still exists in the topbar picker, a mono sub-line with local archived date and the `YYYY/MM/DD/<slug>.zip` path, an optional note, and a mono label/value meta row (`Tasks N (M done)`, `Prototypes`, `Size`). Right-aligned actions are a `Download` anchor pointing at `/api/archives/<encoded file>/download` and a `Restore` disclosure button (`aria-expanded`). Confirm opens an inline amber-tinted panel under the row (summary of tasks/prototypes to extract, `Cancel`, primary `Restore project`); focus moves to the confirm button and returns to `Restore` on cancel. Busy rows dim and disable actions, the confirm primary reads `Restoring…`. A failed restore (e.g. HTTP 409 for an active slug) keeps the row and shows its message inline in Blocked Red (`.archive-row-error`, `role="alert"`). Success shows a Done-Green notice above the list (`Restored "Name" as an active project.`) with `Open board` (focus target) and `Dismiss`, refreshes the archive list, project picker, and loads the restored project. List loading/error/empty states follow board patterns; rows stack to one column at ≤860px with left-aligned actions. Download URL building, date/byte formatting, and newest-first sorting live in `web/archive.js`.

### Motion
Restrained and interruptible: 120ms ease on card border/translate only. State changes are immediate (no fades, no reveals). `prefers-reduced-motion: reduce` collapses all transitions and scroll behaviour to 0.01ms.

## Do's and Don'ts

- **Do** keep the frame strip as the only decorative element on a card; it carries real prototype count information and must stay accurate to the `prototypes` array.
- **Do** reserve safelight amber for the single accent and state colours for blocked/done only.
- **Do** keep functional text at 11px or larger and ≥ 5:1 contrast against Room and Film Base.
- **Do** keep controls standard (select, tabs, buttons) and visible on keyboard focus with the amber 2px ring.
- **Do** keep canvas frames at their real viewport widths and scale the world with a single `transform`; never fake a viewport by resizing the iframe.
- **Do** keep frame labels at constant screen size, clipped to the frame's visual width, so labels never collide at fit zoom.
- **Do** save frame moves through the debounced canvas endpoint; a drag that looks placed must survive a reload.
- **Do** keep the frame action menu above the frame with its overflow clip lifted while open, and let `Reset position`/`Reset layout` persist the restored positions like any other move.
- **Do** keep the canvas live (pan, zoom, grid, fit) for projects with zero prototypes; never replace the stage with a blocking message.
- **Do** keep the transparent overlay active during pan/zoom and clear it when navigation settles.
- **Do** keep archive restore two-step with inline confirmation, surface active-slug conflicts in the row, and refresh the project picker after a successful restore.
- **Don't** add shadows, glassmorphism, gradients, or repeating-stripe textures; depth is tonal and flat (the adaptive graph-paper grid is a spatial reference, not decoration).
- **Don't** use the photography vocabulary to fake features — frames stand for prototypes and nothing else.
- **Don't** hide cards to signal state; Done and Blocked cards remain fully legible in their columns.
- **Don't** introduce a second accent colour or fetch any external font, image, or script.
