---
name: "Taskvas Darkroom Machined"
slug: "taskvas-darkroom-machined"
schema: "freedesignmd/v2"
description: "Darkroom light-table interface in two modes: dark (film-base charcoal, bone text, safelight amber) and light (warm-paper daylight contact sheet, ink text, deep amber), sharing 24px blueprint grids, 1px hairlines, 2px corners, crop marks and mono dimension labels."
source: "Taskvas local design system (structure adapted from Argent Machined)"
aesthetic: "technical"
industry: "developer"
default_mode: "dark"
fonts:
  display: "Space Grotesk"
  body: "IBM Plex Sans"
  mono: "IBM Plex Mono"
  hosting: "self-hosted from web/fonts, SIL Open Font License; no external requests"
colors:
  dark:
    background: "#0a0a0b"
    foreground: "#e8e2d6"
    card: "#121214"
    cardForeground: "#e8e2d6"
    muted: "#17171a"
    mutedForeground: "#a39d90"
    subtleForeground: "#8b8579"
    primary: "#f0a03c"
    primaryForeground: "#140c02"
    secondary: "#1b1b1f"
    secondaryForeground: "#e8e2d6"
    accent: "rgba(240, 160, 60, 0.12)"
    accentForeground: "#ffd7a3"
    border: "#26262a"
    input: "#34343a"
    ring: "#f0a03c"
    destructive: "#e2564a"
    destructiveForeground: "#190504"
    success: "#86b58a"
    warning: "#f0a03c"
    warningForeground: "#140c02"
  light:
    background: "#f2eee5"
    foreground: "#1e1a15"
    card: "#fbf9f3"
    cardForeground: "#1e1a15"
    muted: "#ece7dc"
    mutedForeground: "#575044"
    subtleForeground: "#6b6356"
    primary: "#96520a"
    primaryForeground: "#fff8ec"
    secondary: "#ece7dc"
    secondaryForeground: "#1e1a15"
    accent: "rgba(150, 82, 10, 0.10)"
    accentForeground: "#6f3c05"
    border: "#d5cec0"
    input: "#b4ab9b"
    ring: "#96520a"
    destructive: "#b3261e"
    destructiveForeground: "#fff8ec"
    success: "#2d6a3b"
    warning: "#96520a"
    warningForeground: "#fff8ec"
  primitives:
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
type:
  h1: { font: display, size: 42, size_mobile: 29, leading: 1.1, weight: 600, tracking: "-0.03em" }
  h2: { font: display, size: 26, size_mobile: 21, leading: 1.2, weight: 500, tracking: "-0.02em" }
  h3: { font: display, size: 15, size_mobile: 15, leading: 1.3, weight: 600, tracking: "-0.01em" }
  body: { font: body, size: 14, size_mobile: 14, leading: 1.6, weight: 400, tracking: "0em" }
  small: { font: body, size: 13, size_mobile: 13, leading: 1.55, weight: 400, tracking: "0em" }
  label: { font: mono, size: 11, size_mobile: 11, leading: 1.3, weight: 500, tracking: "0.08em", uppercase: true }
  mono: { font: mono, size: 12, size_mobile: 12, leading: 1.25, weight: 400, tracking: "0.02em" }
spacing: [4, 8, 12, 16, 24, 32, 48, 64, 96]
radius: { sm: "1px", md: "2px", lg: "3px", xl: "4px", full: "9999px" }
shadow:
  dark:
    sm: "0 1px 0 rgba(255,255,255,0.04)"
    md: "0 1px 0 rgba(255,255,255,0.06), 0 10px 20px -10px rgba(0,0,0,0.6)"
    lg: "0 0 0 1px rgba(255,255,255,0.08), 0 40px 80px -24px rgba(0,0,0,0.85)"
motion:
  duration_ms: { instant: 70, fast: 120, base: 200, slow: 380 }
  easing: { standard: "cubic-bezier(0.4, 0, 0.2, 1)", out: "cubic-bezier(0.2, 0, 0, 1)", in: "cubic-bezier(0.4, 0, 1, 1)" }
layout: { max_width: 1200, gutter: 24, measure: "68ch", topbar_height: 56, strip_height: 42, dialog_width: 560 }
extras:
  grid-line: "rgba(240, 160, 60, 0.05)"
  grid-line-strong: "rgba(240, 160, 60, 0.11)"
  sheen-dark: "linear-gradient(180deg, #1c1c20 0%, #131316 100%)"
  canvas-grid-minor: "#17171a"
  canvas-grid-major: "#232328"
  sheen-light: "linear-gradient(180deg, #fdfbf6 0%, #f1ece1 100%)"
  canvas-grid-minor-light: "#e7e1d6"
  canvas-grid-major-light: "#d8d0c3"
---

# Taskvas Darkroom Machined, DESIGN.md

> A part print pinned to a darkroom light table: 1px hairlines, 2px corners, crop marks and mono dimension labels over film-base charcoal, bone text, one safelight amber and two state inks (blocked red, done green).

## How to use this file

1. This is Taskvas's design system. It replaced the earlier "darkroom" notes and borrows its structure from Argent Machined; its palette and accents are Taskvas's own. Tokens and component rules live in [`web/styles.css`](./web/styles.css). Keep this file and that stylesheet in sync — the token block in section 10 mirrors the top of the stylesheet.
2. **Agents:** before UI work, read `DESIGN.md` and use only its tokens and recipes. Prefer role variables (`--safelight`, `--card`, `--radius-md`) over raw hex. When a value is not in this file, it does not belong in the UI.
3. **No network:** fonts are self-hosted under `web/fonts/` (Space Grotesk, IBM Plex Sans, IBM Plex Mono — SIL OFL, license texts alongside). Never add a Google Fonts link, CDN, icon pack or remote image. The app runs on `127.0.0.1`.
4. **Two themes, dark by default:** `:root` is the Darkroom Machined dark palette (`color-scheme: dark`); `:root[data-theme="light"]` is the warm-paper daylight contact-sheet palette (`color-scheme: light`). `/theme-init.js` applies the stored choice (`localStorage` key `taskvas.theme`) or the system `prefers-color-scheme` before first paint, and the top-bar button with `#theme-toggle` switches between them. Every component must read theme tokens rather than raw colors so it works in both themes.
5. **Language:** UI copy stays English. Domain numbers keep their units and prefixes (`T-0003`, `3 FRAMES`, `1 BLOCKED`, `37%`, `1440×900`).

## 1. Overview & personality

Taskvas Darkroom Machined is a technical drawing rendered as a workbench. The room is near-black film base (`#0a0a0b`) under a faint 24px amber blueprint grid that fades at the edges, structure is drawn with 1px hairlines and 8px crop marks at card corners, and every measurement is set in uppercase IBM Plex Mono with units and tabular figures (`4 TASKS`, `2 PROTOTYPES`, `6 FRAMES`, `1 BLOCKED`). Space Grotesk carries page titles, IBM Plex Sans carries reading copy, and IBM Plex Mono carries dimensions, labels and IDs. Safelight amber (`#f0a03c`) is the only action chroma: it marks what is selected, editable, focused or primary, like a contact print under an enlarger. Blocked red and done green never decorate.

**At a glance**

- Aesthetic: Technical · Industry: Developer tools · Default mode: dark
- Type: Space Grotesk (display) · IBM Plex Sans (body) · IBM Plex Mono (mono) · self-hosted from `web/fonts/`
- Brand color (`primary`): `#f0a03c` on `#140c02`; state inks blocked `#e2564a`, done `#86b58a`
- Corners: 1px / 2px / 3px / 4px · Container 1200px · Top bar 56px · Log strip 42px · Base motion 200ms
- Surfaces: `#0a0a0b` room → `#121214` film base (cards, dialogs) → `#17171a` base-2 (inputs, labels, wells)

**Signature moves**

- **Safelight blueprint grid:** a 24px `--grid-line` lattice with every fourth line stronger (`--grid-line-strong`) behind the main surface, knocked back with a radial mask; the canvas stage swaps it for a JS-driven cutting mat aligned to the world transform.
- **Crop marks, not big corners:** cards sit at 2px radius and print 8px corner ticks just outside each corner, like a part print. Hover and focus turn the ticks safelight; blocked cards print red ticks.
- **Dimension labels:** mono values with units and prefixes set above hairlines or inside chips — `T-0003`, `01`–`04` frame numbers, `W 1440`, `H 900`, `1 FRAME`, zoom `37%`.
- **Safelight callouts:** amber marks selection, hover borders, focus rings, the active tab and the one primary button per view. It is never a large fill.
- **Hairline everything:** 1px borders, 1px focus offsets, 1px chart-like frame separators (`gap: 1px` over `--line`), dialogs capped at 4px radius.
- **Light-table canvas:** real-size prototype frames (Desktop 1440×900, Tablet 768×1024, Mobile 390×844) floating on the cutting mat, each carrying a machined label bar (`T-0001/home-v1  Desktop  index.html`) and a `⋯` action menu.

## 2. Color

Roles follow shadcn/ui naming: `primary` is always the brand / main-action color and `foreground` is always body text. Every text pair below meets WCAG AA (≥ 4.5:1) on its surface. Taskvas ships two palettes with the same roles: dark (`:root`, default) and light (`:root[data-theme="light"]`).

### Dark palette (`:root`)

| Role | CSS variable | Value | Contrast | Usage |
|---|---|---|---|---|
| `background` | `--background` / `--room` | `#0a0a0b` | | Page canvas, the darkroom |
| `foreground` | `--foreground` / `--bone` | `#e8e2d6` | 15.34:1 on background | Body text, headings, card titles |
| `card` | `--card` / `--base` | `#121214` | | Cards, dialogs, panels, canvas message panel |
| `cardForeground` | `--card-foreground` | `#e8e2d6` | 14.51:1 on card | Text on cards and dialogs |
| `muted` | `--muted` / `--base-2` | `#17171a` | | Inputs, selects, tool buttons, frame labels, subtle fills |
| `mutedForeground` | `--muted-foreground` / `--dim` | `#a39d90` | 6.93:1 on card · 6.63:1 on muted | Descriptions, inactive tabs, help text; never primary values |
| `subtleForeground` | `--subtle-foreground` / `--faint` | `#8b8579` | 5.10:1 on card · 4.88:1 on muted | IDs, timestamps, log-strip metadata, placeholders |
| `primary` | `--primary` / `--safelight` | `#f0a03c` | 8.73:1 on card | Safelight amber: selection, hover borders, focus, active tab, measured values, the one primary action |
| `primaryForeground` | `--primary-foreground` | `#140c02` | 9.05:1 on primary | Text on primary buttons; pressed-ink dark brown, not black |
| `secondary` | `--secondary` | `#1b1b1f` | | Secondary fills and the top bar gradient base |
| `secondaryForeground` | `--secondary-foreground` | `#e8e2d6` | 13.31:1 on secondary | Text on secondary buttons |
| `accent` | `--accent` | `rgba(240, 160, 60, 0.12)` | | Hover and selected washes (menu items, ghost buttons, row hover) |
| `accentForeground` | `--accent-foreground` | `#ffd7a3` | 13.81:1 on `--card` | Text on accent; warm amber tint |
| `border` | `--border` / `--line` | `#26262a` | | Dividers, card outlines, column rules, frame separators |
| `input` | `--input` / `--line-strong` | `#34343a` | | Input, select and secondary-button borders; card hover border base |
| `ring` | `--ring` | `#f0a03c` | | Focus ring and outline |
| `destructive` | `--destructive` / `--blocked` | `#e2564a` | 5.05:1 on card | Blocked state, errors, destructive actions, delete confirmation |
| `destructiveForeground` | `--destructive-foreground` | `#190504` | 5.32:1 on destructive | Text on solid destructive buttons |
| `success` | `--success` / `--done` | `#86b58a` | 8.01:1 on card | Done column, saved canvas status, archive flags |
| `warning` | `--warning` | `#f0a03c` | | Attention shares safelight amber; blocked uses `destructive` |

### Light palette (`:root[data-theme="light"]`)

The light theme keeps the machined structure on warm paper — a daylight contact sheet rather than a cool-gray inversion. Deeper amber, red and green preserve WCAG AA contrast on paper.

| Role | CSS variable | Value | Contrast |
|---|---|---|---|
| `background` | `--background` / `--room` | `#f2eee5` | Page canvas, the paper sheet |
| `foreground` | `--foreground` / `--bone` | `#1e1a15` | 14.94:1 on background · 16.43:1 on card |
| `card` | `--card` / `--base` | `#fbf9f3` | Cards, dialogs, panels |
| `muted` | `--muted` / `--base-2` | `#ece7dc` | Inputs, selects, tool buttons, frame labels |
| `mutedForeground` | `--muted-foreground` / `--dim` | `#575044` | 6.88:1 on background · 6.46:1 on muted |
| `subtleForeground` | `--subtle-foreground` / `--faint` | `#6b6356` | 5.12:1 on background · 4.81:1 on muted |
| `primary` | `--primary` / `--safelight` | `#96520a` | 5.17:1 on background · 4.85:1 on muted |
| `primaryForeground` | `--primary-foreground` | `#fff8ec` | 5.67:1 on primary |
| `secondary` | `--secondary` | `#ece7dc` | Secondary fills and button sheen base |
| `accent` | `--accent` | `rgba(150, 82, 10, 0.10)` | Hover and selected washes |
| `accentForeground` | `--accent-foreground` | `#6f3c05` | 7.45:1 on tinted card |
| `border` | `--border` / `--line` | `#d5cec0` | Dividers, card outlines, frame separators |
| `input` | `--input` / `--line-strong` | `#b4ab9b` | Input, select and secondary-button borders |
| `destructive` | `--destructive` / `--blocked` | `#b3261e` | 5.65:1 on background · 5.61:1 on danger surface |
| `destructiveForeground` | `--destructive-foreground` | `#fff8ec` | 6.19:1 on destructive |
| `success` | `--success` / `--done` | `#2d6a3b` | 5.60:1 on background · 5.83:1 on success surface |
| `warning` | `--warning` / `--safelight` | `#96520a` | Shares deep safelight amber |

### Palette primitives

| Token | Hex | Character |
|---|---|---|
| `--room` | `#0a0a0b` | Darkroom black; page background, lamp base |
| `--base` | `#121214` | Film base; cards, dialogs, inputs on cards |
| `--base-2` | `#17171a` | Raised film base; inputs, labels, menu wells |
| `--line` | `#26262a` | Hairline divider, resting card border |
| `--line-strong` | `#34343a` | Stronger hairline; input borders, badge outlines |
| `--bone` | `#e8e2d6` | Warm paper white; primary text and headings |
| `--dim` | `#a39d90` | Warm mid-gray; secondary copy and labels |
| `--faint` | `#8b8579` | Warm faint gray; metadata, IDs, placeholders |
| `--safelight` | `#f0a03c` | Enlarger amber; the single action chroma |
| `--blocked` | `#e2564a` | Darkroom-safe red; blocked state and errors only |
| `--done` | `#86b58a` | Muted film green; done state and saved/archived only |

### Named rules

- **Safelight is earned.** It appears on the primary button, active tab underline, focus ring, hover borders of interactive controls, eyebrow labels, frame numbers and selected/measured values. It never fills a page section, card or dialog.
- **Red and green are state, never decoration.** A blocked card earns red crop marks, a red-tinted border (`rgba(226, 86, 74, 0.42)`) and red workflow graphics; Done dots, the Done column dot, saved canvas text and archive flags use `--done`.
- **Hairlines before shadows.** Depth comes from a 1px line and a 1px top highlight first; shadows only from `--shadow-sm|md|lg`.
- **Warm neutrals, not cool grays.** All surface and text neutrals lean warm (bone/dim/faint). Do not introduce blue-gray or pure `#fff`/`#000` text.
- **Two themes, one accent.** Darkroom Machined is the default dark theme; the daylight contact sheet is the light theme (`:root[data-theme="light"]`) with deep safelight amber (`#96520a`). The top-bar toggle switches palettes through tokens only — no component hard-codes a theme color. The cutting-mat grid follows the theme (`--grid-line-minor` / `--grid-line-major`).

## 3. Typography

Fonts are bundled locally and declared with `@font-face` at the top of `web/styles.css`; license texts are in `web/fonts/OFL-*.txt`. Nothing is fetched at runtime.

```css
@font-face {
  font-family: "Space Grotesk";
  src: url("/fonts/space-grotesk.woff2") format("woff2");
  font-weight: 300 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Sans";
  src: url("/fonts/ibm-plex-sans.woff2") format("woff2");
  font-weight: 100 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Mono";
  src: url("/fonts/ibm-plex-mono-400.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Mono";
  src: url("/fonts/ibm-plex-mono-500.woff2") format("woff2");
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
```

Stacks (defined on `:root` and kept local-first so native fallbacks take over if a file is missing):

```css
--font-display: "Space Grotesk", "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif;
--font-sans: "IBM Plex Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif;
--font-mono: "IBM Plex Mono", "Cascadia Mono", "Cascadia Code", Consolas, ui-monospace, "SFMono-Regular", monospace;
```

| Role | Font | Size (390px → 1440px) | Line height | Weight | Tracking | Style | Where |
|---|---|---|---|---|---|---|---|
| `h1` | Space Grotesk | 29px → 42px | 1.1 | 600 | -0.03em | – | `.project-name` |
| `h2` | Space Grotesk | 21px → 26px | 1.2 | 500 | -0.02em | – | `.empty-state h2`, `.canvas-message-panel h2`, `.placeholder h2` |
| `h3` | Space Grotesk | 15px | 1.3 | 600 | -0.01em | – | `.card-title` (15px); `.archive-name` (17px, 500); dialog titles take 22px, 500 |
| `body` | IBM Plex Sans | 14px | 1.6 | 400 | 0em | – | `body`, `.project-desc`, `.canvas-message-body`, form inputs |
| `small` | IBM Plex Sans | 13px | 1.55 | 400 | 0em | – | `.card-desc`, `.archive-note`, banners, button labels (13px, 500) |
| `label` | IBM Plex Mono | 11px | 1.3 | 500 | 0.08em | uppercase | `.eyebrow`, `.picker-label`, `.tab`, `.sheet-strip`, `.column-title`, `.field-label`, `.canvas-meta`, `.canvas-save` |
| `mono` | IBM Plex Mono | 12px | 1.15–1.25 | 500 | 0.02em | – | `.canvas-frame-label`, `.tool-btn`, `.frame-menu-item`; 11px for badges, tags, IDs |

- **Sizes:** `h1` is fluid: `clamp(29px, 24.17px + 1.238vw, 42px)`. `h2` is fluid: `clamp(21px, 19.14px + 0.476vw, 26px)`. Other roles are fixed.
- **Weights:** display 500–600; sans 400–600; mono 400–500. Space Grotesk and Plex Sans ship as variable WOFF2; stay within the listed role weights.
- **Labels:** uppercase mono at 11px with `0.08em–0.14em` tracking. Eyebrows (`.eyebrow`) use safelight and `0.14em`; tabs use `0.10em`.
- **Numbers:** counts, IDs, zoom and durations always use `font-variant-numeric: tabular-nums`. Monospace values keep their units and operators (`37%`, `T-0002`, `1 FRAME`).
- **Reading:** `.project-desc` and prose cap at `--measure` (68ch). Card descriptions clamp to two lines; canvas message bodies cap at 62ch.

## 4. Spacing & layout

Spacing is a 4px scale. Use these steps only (`--space-N` = N × 4px):

| Token | `--space-1` | `--space-2` | `--space-3` | `--space-4` | `--space-6` | `--space-8` | `--space-12` | `--space-16` | `--space-24` |
|---|---|---|---|---|---|---|---|---|---|
| px | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 | 96 |

- **Container:** `--container-max: 1200px`; `--gutter: 24px`; horizontal padding is `--page-pad: max(24px, (100vw - 1200px) / 2)` so top bar, strip, header, board and archive share one edge.
- **App shell:** `.app-shell` is a flex column with `min-height: 100vh`. Stack: `.lamp` (2px safelight rule) → `.topbar` (sticky, min-height 56px) → `.sheet-strip` (min-height 42px) → `.main` (flex 1, bottom padding 64px).
- **Blueprint grid:** `.main::before` draws 24px lines in `--grid-line` with 96px lines in `--grid-line-strong`, aligned to `--page-pad`, masked by a radial ellipse (76% × 62% at 50% 0%). It is hidden in canvas mode.
- **Board:** 4 equal columns (`repeat(4, minmax(0, 1fr))`), 24px gap, inside padding 24px vertical / `--page-pad` horizontal. Columns: Todo, Doing, Done, Blocked, in that order. ≤1100px keeps four columns at min 236px with horizontal scroll; ≤860px becomes horizontal snap-scrolling columns at `minmax(260px, 82vw)`.
- **Project header:** starts 48px below the strip, bottom padding 24px over a 1px `--line` rule with 8px end ticks; title row (h1 + slug pill) left, actions right, 16px × 24px wrap gap.
- **Card rhythm:** body padding 12px 12px 14px; 12px between description, tags and footer; footer separated by a 1px top hairline + 8px top padding.
- **Canvas:** full-height flex column. Toolbar 10px vertical / `--page-pad`; stage fills the rest. Frames are real-size and laid out in world coordinates by JS; three frames per prototype in a row (Desktop, Tablet, Mobile), prototypes stacked vertically.
- **Dialog:** `width: min(560px, calc(100vw - 32px))`, max-height `calc(100vh - 32px)`, 24px padding, 16px stack gap, footer separated by a hairline + 16px top padding.
- **Archive list:** rows in a `1fr auto` grid, 16px × 24px gap, 24px vertical padding, divided by hairlines; below 860px the row stacks to one column.
- **Everything snaps to 8px multiples where possible:** gutters, card gaps, column padding and section paddings are multiples of 8 (24px grid = 3 × 8).

## 5. Shape & elevation

| Radius | Value | Use |
|---|---|---|
| `--radius-sm` | 1px | badges, tags, slug pills, count badges, frame menu items, brand pixels, 6–7px status/frame dots |
| `--radius-md` | 2px | buttons, inputs, selects, cards, card frame wells, tool buttons, frame labels, error banners, menus (`--radius` = 2px) |
| `--radius-lg` | 3px | frame menu surface, empty states, loading panels, placeholders |
| `--radius-xl` | 4px | task dialog, canvas message panel, large overlays |
| `--radius-full` | 9999px | reserved; not used by Taskvas chrome (no pill buttons) |

| Shadow | Value | Use |
|---|---|---|
| `--shadow-sm` | `0 1px 0 rgba(255,255,255,0.04)` | resting cards and secondary buttons |
| `--shadow-md` | `0 1px 0 rgba(255,255,255,0.06), 0 10px 20px -10px rgba(0,0,0,0.6)` | card hover, frame menu |
| `--shadow-lg` | `0 0 0 1px rgba(255,255,255,0.08), 0 40px 80px -24px rgba(0,0,0,0.85)` | task dialog, canvas message panel |

`sm` = resting card · `md` = hover / menu · `lg` = dialog. Nothing else casts a shadow. A 1px top highlight lives inside each shadow token.

**Machined surfaces**

- `--sheen`: `linear-gradient(180deg, #1c1c20 0%, #131316 100%)` — subtle vertical sheen on buttons and the canvas toolbar; the top bar uses its own slightly lighter gradient.
- **The lamp:** a 2px full-width rule at the very top, transparent at both ends and safelight across the middle 20%–80%, at 0.85 opacity.
- **Crop marks:** `.card::before` paints eight 8px/1px ticks 6px outside the card corners (`inset: -6px`), colored by `--crop` (`--line` at rest, `--safelight` on hover/focus, `--blocked` on blocked cards). They are decoration only (`pointer-events: none`).
- **Film wells:** `.card-frames` is a 3-column grid with 1px gaps and 1px padding over a `--line` background, with 2px top corners; each 64px frame is `#0e0e10`, numbered `01`–`03` or `+N` in 9px mono. Blank frames draw a dashed inner outline instead of wireframe bars.
- **Hairline rules with ticks:** `.project-head` and `.column-header` place 8px/6px vertical ticks at both ends of their 1px bottom border via `::before`/`::after`.

## 6. Motion

**Safelight settles.** Motion confirms state changes; it never performs for its own sake. Cards lift 2px on hover over 200ms, buttons shift border and text color in 120ms and press down 1px, menus and dialogs open without bounce. Dragging frames is direct manipulation and never eased.

| Token | Value | Use |
|---|---|---|
| `--duration-instant` | 70ms | press feedback, toggles |
| `--duration-fast` | 120ms | hover, focus, color and border changes |
| `--duration-base` | 200ms | menus, tabs, cards lifting (`.card` hover transition) |
| `--duration-slow` | 380ms | reserved for dialogs and larger reveals if animated |
| `--ease-standard` | `cubic-bezier(0.4, 0, 0.2, 1)` | state changes |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | entrances and card transitions |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | exits |

- **Use no durations other than the four above.** No bounce, spring, infinite pulse or looping animation in app chrome.
- **Card hover:** `translateY(-2px)`, border shifts toward safelight via `color-mix`, shadow steps from `sm` to `md`, over `200ms --ease-out`.
- **Buttons:** active presses `translateY(1px)` and deepen the fill; no hover scaling.
- **Canvas:** pan, zoom and frame drag update transforms immediately (no transition). Menus appear instantly; only colors transition.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` sets all animation and transition durations to 0.01ms and iteration count to 1. Nothing may encode meaning only in motion.

## 7. Components

Every component reads only variables from section 10 (plus the legacy aliases in `:root`). Exact production rules live in `web/styles.css`; the recipes below are the canonical declarations to copy. Markup uses the same class names as the app.

### Button

```html
<button class="btn btn-primary">New task</button>   <!-- .btn = secondary; .btn-ghost, .btn-danger, .btn-danger-solid -->
```

```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid var(--input);
  border-radius: var(--radius-md);
  background: var(--sheen);
  color: var(--secondary-foreground);
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-standard),
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}
.btn:hover:not(:disabled) { border-color: var(--safelight); color: var(--safelight); }
.btn:active:not(:disabled) { background: var(--base); transform: translateY(1px); }
.btn:focus-visible { outline: 1px solid var(--ring); outline-offset: 3px; box-shadow: 0 0 0 4px rgba(240, 160, 60, 0.2); }
.btn:disabled, .btn[aria-disabled="true"] { opacity: 0.45; cursor: not-allowed; }

.btn-primary {
  border-color: color-mix(in oklab, var(--safelight) 74%, #000);
  background: var(--safelight);
  color: var(--primary-foreground);
  font-weight: 600;
}
.btn-primary:hover:not(:disabled) {
  border-color: color-mix(in oklab, var(--safelight) 82%, #fff);
  background: color-mix(in oklab, var(--safelight) 88%, #fff);
  color: var(--primary-foreground);
}
.btn-primary:active:not(:disabled) { background: color-mix(in oklab, var(--safelight) 86%, #000); }
.btn-ghost { border-color: transparent; background: transparent; color: var(--dim); box-shadow: none; }
.btn-ghost:hover:not(:disabled) { border-color: var(--safelight); background: var(--accent); color: var(--accent-foreground); }
.btn-danger { border-color: rgba(226, 86, 74, 0.4); background: transparent; color: var(--blocked); box-shadow: none; }
.btn-danger:hover:not(:disabled) { border-color: var(--blocked); background: rgba(226, 86, 74, 0.12); color: var(--blocked); }
.btn-danger-solid { border-color: var(--blocked); background: var(--blocked); color: #190504; font-weight: 600; }
.btn-danger-solid:hover:not(:disabled) { border-color: #ef6a5f; background: #ef6a5f; color: #190504; }
```

- One `.btn-primary` per view. Project header uses `Refresh` (`.btn`) + `New task` (`.btn-primary`). Canvas toolbar uses `.tool-btn`, not `.btn`.
- `.error-banner .btn` is a compact variant: 32px height, 12px horizontal padding, no shadow.

### Input & form controls

```html
<label class="field-label" for="task-title">Title <span class="req">*</span></label>
<input id="task-title" type="text" aria-invalid="true" />
```

```css
.field-label {
  color: var(--dim);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  line-height: 1.3;
  text-transform: uppercase;
}
.req { color: var(--safelight); }
.task-form input[type="text"],
.task-form textarea,
.task-form select {
  width: 100%;
  min-height: 38px;
  padding: 8px 12px;
  border: 1px solid var(--input);
  border-radius: var(--radius-md);
  background-color: var(--base-2);
  color: var(--bone);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.45;
  transition: border-color var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard),
    background-color var(--duration-fast) var(--ease-standard);
}
.task-form input:hover:not(:focus):not(:disabled),
.task-form textarea:hover:not(:focus):not(:disabled),
.task-form select:hover:not(:focus):not(:disabled) { border-color: var(--dim); }
.task-form input:focus, .task-form textarea:focus, .task-form select:focus {
  outline: none;
  border-color: var(--safelight);
  box-shadow: 0 0 0 1px var(--safelight), 0 0 0 4px rgba(240, 160, 60, 0.18);
}
.task-form input[aria-invalid="true"], .task-form textarea[aria-invalid="true"], .task-form select[aria-invalid="true"] {
  border-color: var(--blocked);
  box-shadow: 0 0 0 3px rgba(226, 86, 74, 0.18);
}
```

- Inputs and textareas sit on `--base-2` inside the `--base` dialog. Selects use the same 10×6 chevron data-URI as `#project-select`.
- `.field-hint` is 12px faint sans; `.field-error` and `.form-error` use `--blocked` with the error-banner treatment (`#1a1211` background, `rgba(226, 86, 74, 0.4)` border).
- `.field-row` is a 2-column grid with 16px gap; collapses to one column at ≤860px. The status field spans both columns when `#task-status-field` is hidden.

### Task card

```html
<article class="card" data-status="doing">
  <button class="card-open" type="button" aria-label="Open task T-0002…"></button>
  <div class="card-frames">
    <div class="frame wf-1"><span class="frame-no">01</span><span class="wf-bar"></span>…</div>
    <div class="frame is-blank"><span class="frame-no">02</span></div>
    <div class="frame is-blank"><span class="frame-no">03</span></div>
  </div>
  <div class="card-body">
    <div class="card-top"><h3 class="card-title">…</h3><span class="badge badge-priority priority-high">High</span></div>
    <p class="card-desc">…</p>
    <div class="card-meta"><div class="tags">…</div><span class="proto-count">1 frame</span></div>
    <div class="card-foot"><span class="task-id">T-0002</span></div>
  </div>
</article>
```

```css
.card {
  --crop: var(--line);
  position: relative;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--card);
  box-shadow: var(--shadow-sm);
  transition: border-color var(--duration-base) var(--ease-out),
    box-shadow var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
}
.card::before {
  content: "";
  position: absolute;
  inset: -6px;
  z-index: 3;
  pointer-events: none;
  background:
    linear-gradient(var(--crop), var(--crop)) left top / 8px 1px no-repeat,
    linear-gradient(var(--crop), var(--crop)) left top / 1px 8px no-repeat,
    linear-gradient(var(--crop), var(--crop)) right top / 8px 1px no-repeat,
    linear-gradient(var(--crop), var(--crop)) right top / 1px 8px no-repeat,
    linear-gradient(var(--crop), var(--crop)) left bottom / 8px 1px no-repeat,
    linear-gradient(var(--crop), var(--crop)) left bottom / 1px 8px no-repeat,
    linear-gradient(var(--crop), var(--crop)) right bottom / 8px 1px no-repeat,
    linear-gradient(var(--crop), var(--crop)) right bottom / 1px 8px no-repeat;
  opacity: 0.9;
}
.card:hover {
  --crop: var(--safelight);
  border-color: color-mix(in oklab, var(--safelight) 55%, var(--line-strong));
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}
.card:focus-within {
  --crop: var(--safelight);
  border-color: var(--safelight);
  outline: 1px solid var(--safelight);
  outline-offset: 3px;
  box-shadow: 0 0 0 4px rgba(240, 160, 60, 0.18);
}
.card[data-status="blocked"] { --crop: var(--blocked); border-color: rgba(226, 86, 74, 0.42); }
.card[data-status="blocked"] .card-title { color: #f0cfc9; }
.card[data-status="blocked"] .wf-accent { background: var(--blocked); }
.card-open { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; padding: 0; border: 0; background: transparent; cursor: pointer; }
```

- The card is opened by the full-bleed `.card-open` button (Enter/Space works natively); hover/focus lift is on the card, not the button.
- `.card-frames` is the film-strip well (see section 5). Wireframe bars use `.wf-bar` (`#303036`, 3px tall), `.wf-block` (`#232328`, 10–16px tall with a 3px `#1d1d22` bar under it) and `.wf-accent` (`--safelight` at 0.6 opacity, 2px tall). Four layouts `.wf-0`–`.wf-3` cycle per frame. Blank frames use `.frame.is-blank::before` (dashed `#242429` rounded 1px box) with a `--faint` number.
- `.card-meta` holds `.tags` (flex-wrapped `.tag` chips) and right-aligned `.proto-count` (`N frame(s)` or `0 frames`), both 11px mono. `.task-id` is 11px mono faint with 0.06em tracking.
- A card renders up to three prototype frames; extra prototypes appear as `+N` in `.frame-more`.

### Badges, chips and counts

```html
<span class="badge badge-priority priority-high">High</span>
<span class="tag">prototype</span>
<span class="slug-pill">demo</span>
<span class="count-badge">1</span>
```

```css
.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 20px;
  padding: 0 8px;
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.badge-priority { flex: none; height: 20px; padding: 0 6px; border: 1px solid transparent; background: transparent; }
.priority-high { border-color: rgba(240, 160, 60, 0.4); background: rgba(240, 160, 60, 0.08); color: var(--safelight); }
.priority-medium { border-color: var(--line); color: var(--dim); }
.priority-low { color: var(--faint); }
.tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: rgba(10, 10, 11, 0.35);
  color: var(--dim);
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  line-height: 1;
}
.slug-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  color: var(--dim);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.count-badge {
  display: inline-grid;
  place-items: center;
  min-width: 22px;
  height: 20px;
  margin-left: auto;
  padding: 0 6px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: rgba(10, 10, 11, 0.4);
  color: var(--bone);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
```

- Priority tones: high = safelight outline + 8% wash; medium = hairline outline + dim; low = faint text only (no box). No solid badges in the board.
- `.archive-flag` is the done-toned chip: 20px, 1px `rgba(134, 181, 138, 0.35)`, `--done` text, 0.06em tracking.

### Top bar, project picker & tabs

```html
<header class="topbar">
  <a class="brand" href="#board"><span class="brand-mark"><span></span><span></span><span></span><span></span></span><span class="brand-name">Taskvas</span></a>
  <div class="project-picker"><label class="picker-label" for="project-select">Project</label><select id="project-select">…</select></div>
  <nav class="tabs" role="tablist" aria-label="Views">
    <button class="tab is-active" role="tab" aria-selected="true" data-tab="board">Board</button>
    <button class="tab" role="tab" aria-selected="false" data-tab="canvas" tabindex="-1">Canvas</button>
    <button class="tab" role="tab" aria-selected="false" data-tab="archive" tabindex="-1">Archive</button>
  </nav>
</header>
```

```css
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 28px;
  min-height: 56px;
  padding: 0 var(--page-pad);
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, #1b1b1f 0%, #111113 100%);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04);
}
.brand { display: inline-flex; align-items: center; gap: 10px; color: var(--bone); font-family: var(--font-display); font-weight: 600; letter-spacing: -0.01em; text-decoration: none; }
.brand-mark { display: grid; grid-template-columns: 7px 7px; gap: 2px; }
.brand-mark span { display: block; width: 7px; height: 7px; border-radius: 1px; background: var(--bone); }
.brand-mark span:nth-child(2) { background: var(--safelight); }
.brand-name { font-size: 16px; }
.picker-label { font-family: var(--font-mono); font-size: 11px; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--faint); }
#project-select {
  appearance: none;
  min-width: 200px;
  max-width: 340px;
  height: 36px;
  padding: 0 32px 0 10px;
  border: 1px solid var(--input);
  border-radius: var(--radius-md);
  background: var(--base-2) url("data:image/svg+xml,…") no-repeat right 10px center / 10px 6px;
  color: var(--bone);
  font-family: var(--font-sans);
  font-size: 13px;
}
.tabs { display: flex; align-items: center; gap: 28px; margin-left: auto; }
.tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 54px;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dim);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-standard);
}
.tab:hover { color: var(--bone); }
.tab.is-active { color: var(--bone); box-shadow: inset 0 -2px 0 var(--safelight); }
```

- The brand mark is four 7px pixels in a 2×2 grid (2px gap, 1px radius): the top-right pixel is safelight, the other three are bone.
- Tabs are mono uppercase, 54px tall inside the 56px bar, and marked active with an inset 2px safelight underline and bone text. The active tab also carries `aria-selected="true"`; keep `tabindex="-1"` on inactive tabs (roving tabindex, arrow keys supported).
- At ≤860px the top bar wraps: picker on the first row, `.tabs` order 3 with `width: 100%` and three equal centered 40px-high tabs.

### Sheet strip (signature log line)

```html
<div class="sheet-strip" id="sheet-strip" aria-live="polite">
  <span><b>4</b> tasks</span><span><b>2</b> prototypes</span><span><b>6</b> frames</span>
  <span class="strip-warn"><b>1</b> blocked</span><span class="strip-right">project demo</span>
</div>
```

```css
.sheet-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 18px;
  min-height: 42px;
  padding: 8px var(--page-pad);
  border-bottom: 1px solid var(--border);
  background: rgba(10, 10, 11, 0.72);
  color: var(--faint);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.sheet-strip::before { content: ""; flex: none; width: 6px; height: 6px; background: var(--safelight); }
.sheet-strip b { color: var(--bone); font-weight: 500; }
.sheet-strip > span + span { padding-left: 18px; border-left: 1px solid var(--line); }
.sheet-strip .strip-warn { color: var(--blocked); }
.sheet-strip .strip-right { margin-left: auto; letter-spacing: 0.12em; }
```

- The strip is the live "contact sheet" log: a 6px safelight square, then counts in mono uppercase with bone numbers, hairline separators, blocked count in red, and the project slug pushed right.
- It sits directly under the top bar on all three views and hides only while no project is loaded. On mobile it wraps to two lines; when wrapped, `.strip-right` loses its auto margin.

### Project header

```html
<div id="project-header" class="project-header">
  <p class="eyebrow">Board / Project sheet</p>
  <div class="project-head">
    <div class="project-head-text">
      <div class="project-title-row"><h1 class="project-name">Mira Ceramics</h1><span class="slug-pill">demo</span></div>
      <p class="project-desc">…</p>
    </div>
    <div class="project-actions"><button class="btn">Refresh</button><button class="btn btn-primary">New task</button></div>
  </div>
</div>
```

- `.project-header` is `margin: 48px var(--page-pad) 0`. `.project-head` is a wrapping flex row with a 1px bottom rule and 8px end ticks.
- The eyebrow (`Board / Project sheet`, safelight mono 11px, 0.14em tracking) labels the view above the h1. Archive uses the same header pattern with eyebrow `Archive`, h1 `Archived projects`, a `.archive-summary` count line and a `Refresh` button.
- `.project-actions` wraps at 8px gap; at ≤860px it moves below the title block.

### Task dialog

```html
<dialog id="task-dialog" class="task-dialog" aria-labelledby="task-dialog-title">
  <form id="task-form" class="task-form" novalidate>
    <header class="dialog-head">
      <div><p class="eyebrow dialog-kicker" id="task-dialog-kicker">Board</p><h2 id="task-dialog-title">New task</h2></div>
      <button type="button" class="dialog-close" aria-label="Close dialog"><span aria-hidden="true">×</span></button>
    </header>
    <!-- fields, delete-confirm, .dialog-foot -->
  </form>
</dialog>
```

```css
.task-dialog {
  width: min(560px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-xl);
  background: var(--card);
  color: var(--bone);
  box-shadow: var(--shadow-lg);
}
.task-dialog::backdrop { background: rgba(5, 5, 6, 0.8); }
.task-form { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-6); }
.dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding-bottom: var(--space-4); border-bottom: 1px solid var(--line); }
.dialog-head h2 { margin: 0; font-family: var(--font-display); font-size: 22px; font-weight: 500; line-height: 1.2; letter-spacing: -0.02em; }
.dialog-close {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border: 1px solid var(--input);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--dim);
  font-size: 18px;
  cursor: pointer;
}
.dialog-close:hover { border-color: var(--safelight); background: var(--accent); color: var(--safelight); }
.dialog-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 4px; padding-top: var(--space-4); border-top: 1px solid var(--line); }
.dialog-foot-spacer { flex: 1; }
```

- Uses the native `<dialog>` element (`showModal`), an 80% darkroom backdrop, a 32px square close button, a hairline-separated header and footer, and a 16px field rhythm.
- `.delete-confirm` is an inline red-bordered block (`rgba(226, 86, 74, 0.35)`, `#171312` background, 2px radius, 12px padding) with the irreversible action on `.btn-danger-solid` and Cancel on `.btn`.
- Moving a task happens by changing its Status select in edit mode; the delete action is always a two-step inline confirmation.

### Archive view

```html
<article class="archive-item">
  <div class="archive-item-main">
    <div class="archive-title-row"><h2 class="archive-name">my-app</h2><span class="archive-flag">Archived</span></div>
    <div class="archive-sub"><time>2026-12-17</time><span class="archive-sep">/</span><span class="archive-file">2026/12/17/my-app.zip</span></div>
    <p class="archive-note">Handed over to the client</p>
    <dl class="archive-meta"><div><dt>Tasks</dt><dd>4</dd></div><div><dt>Prototypes</dt><dd>2</dd></div></dl>
  </div>
  <div class="archive-actions"><a class="btn" href="…">Download zip</a><button class="btn">Restore project</button></div>
</article>
```

- Rows replace any table: `grid-template-columns: minmax(0, 1fr) auto`, 24px vertical padding, hairline top border (last row also bottom). `.archive-meta` shows mono `dt` labels next to bone `dd` values; `.archive-note` and metadata are 13px sans.
- Restore expands `.archive-confirm` across both columns: safelight-bordered block (`rgba(240, 160, 60, 0.35)`, `#17140f`, 2px radius, 12px 16px padding) with a plain explanation and Cancel / Confirm buttons. Errors render in `.archive-row-error` (also full width): red border tint, `#1a1211`, 13px.
- A completed restore shows `.archive-notice` above the list: `#101512` background, done-green border tint, explanatory text and `.archive-notice-actions` buttons.
- Empty archives show `.empty-state`: dashed `--line-strong` border, 3px radius, 32px padding, `No archives yet` h2 and a one-line hint with inline `code`.

### Canvas chrome

```html
<div class="canvas-toolbar" id="canvas-toolbar">
  <div class="canvas-toolbar-info"><span class="canvas-project">Mira Ceramics</span><span class="canvas-meta">2 prototypes · 6 frames</span><span class="canvas-save is-saved">Saved</span></div>
  <div class="canvas-controls" role="group" aria-label="Canvas controls">
    <button class="tool-btn" id="canvas-zoom-out" aria-label="Zoom out">−</button>
    <button class="tool-btn tool-btn-value" id="canvas-zoom-reset">37%</button>
    <button class="tool-btn" id="canvas-zoom-in" aria-label="Zoom in">+</button>
    <button class="tool-btn tool-btn-fit" id="canvas-fit">Fit</button>
    <button class="tool-btn tool-btn-reset" id="canvas-reset-layout" disabled>Reset layout</button>
  </div>
</div>
```

```css
.canvas-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 20px; padding: 10px var(--page-pad); border-bottom: 1px solid var(--line); background: var(--sheen); }
.canvas-project { color: var(--bone); font-family: var(--font-display); font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
.canvas-meta, .canvas-save { color: var(--faint); font-family: var(--font-mono); font-size: 11px; font-weight: 500; letter-spacing: 0.06em; text-transform: uppercase; }
.canvas-save.is-saving { color: var(--dim); }
.canvas-save.is-saved { color: var(--done); }
.canvas-save.is-error { color: var(--blocked); }
.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--input);
  border-radius: var(--radius-md);
  background: var(--base-2);
  color: var(--bone);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-standard), color var(--duration-fast) var(--ease-standard), background-color var(--duration-fast) var(--ease-standard);
}
.tool-btn:hover:not(:disabled) { border-color: var(--safelight); color: var(--safelight); }
.tool-btn:active:not(:disabled) { background: var(--base); }
.tool-btn-value { min-width: 64px; color: var(--safelight); font-variant-numeric: tabular-nums; }
.tool-btn-fit { min-width: 48px; }
.tool-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.tool-btn:disabled:hover { border-color: var(--input); color: var(--bone); }
```

- **Canvas mode:** `body.is-canvas` locks page scroll; the shell becomes `100vh` flex, `.main::before` grid hides, and the stage takes all remaining height.
- **Stage (cutting mat):** `background-color: var(--room)` plus four 1px gradient lattices driven by JS custom properties: `--grid-cell` (minor spacing), `--grid-major` (major spacing), `--grid-ox/oy` and `--grid-major-ox/oy` (offsets); colors `--grid-line-minor` / `--grid-line-major`. The world layer is transformed (`translate` + `scale`, origin 0 0); `is-panning` switches the cursor to `grabbing`.
- **Prototype iframes:** `.canvas-frame-view` is the outlined window (1px `--line-strong`, radius 2px, `#0e0e10` fill); the iframe is `pointer-events: none` until the frame is in interact mode. Double-click the frame or use the `⋯` menu to toggle `Interact`; `Interact` turns the outline and label border safelight and enables pointer events. `.is-dragging`/`.is-interacting` frames raise to `z-index: 3`.
- **Frame label:** `.canvas-frame-label` sits 5px above the frame, spans the frame width, min-height 30px, 2px radius, `--base-2` fill, 1px `--line-strong` border, mono 12px; inverse-scaled so it stays readable at any zoom. It shows frame ID (bone), view (dim) and source file (faint, or safelight for `mobile.html`). A container query hides source below 260px and view below 180px. `.is-menu-open` flips overflow to visible so the menu is never clipped. `.is-grabbing` is the drag cursor.
- **Frame menu:** `.frame-menu-btn` is a 24×24px `⋯` button pinned to the label's right edge (2px radius, `--base` fill); expanded state turns the border and glyph safelight. `.canvas-frame-menu` opens below the label, right-aligned: min-width 176px, 4px padding, 1px `--line-strong`, 3px radius, `#141417` fill, `--shadow-md`. `.frame-menu-item` rows are 28px min-height, 8px horizontal padding, mono 12px, bone; hover uses `--accent`/`--accent-foreground`; the active `Interact` item is safelight. `.frame-menu-sep` is a 1px `--line` rule with 4px margins. Menu order: `Interact` (Done when interacting), `Reload frame`, `Open in new tab`, separator, `Reset position`.
- **Canvas hint:** bottom-left 12px/14px hairline chip, rgba(10,10,11,0.88) fill, faint mono 11px, pointer-events none; on ≤860px it spans the bottom and hides the keyboard half (`.canvas-hint-keys`).
- **Canvas message panel:** centered overlay panel, max-width 560px, 26px 28px padding, 1px `--line-strong`, 4px radius, `--card` fill, `--shadow-lg`; eyebrow + h2 + 14px body + inline `code` + action button. `.canvas-message.is-passive` passes pointer events through except its button. Used for empty/error/loading canvas states and retry.

### Banners, warnings & empty states

```css
.warnings { margin: 24px var(--page-pad) 0; padding: 12px 16px; border: 1px solid rgba(226, 86, 74, 0.28); border-radius: var(--radius-md); background: #171210; }
.warnings-head { display: flex; align-items: center; gap: 8px; color: #f0cfc9; font-family: var(--font-mono); font-size: 11px; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; }
.warning-icon { display: inline-grid; place-items: center; width: 16px; height: 16px; border: 1px solid rgba(226, 86, 74, 0.5); border-radius: var(--radius-sm); color: var(--blocked); font-family: var(--font-mono); font-size: 11px; font-weight: 500; }
.error-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 24px var(--page-pad) 0; padding: 10px 12px; border: 1px solid rgba(226, 86, 74, 0.4); border-radius: var(--radius-md); background: #1a1211; color: #f0deda; font-size: 13px; line-height: 1.45; }
.empty-state { margin: var(--space-6) var(--page-pad) 0; padding: var(--space-8); border: 1px dashed var(--line-strong); border-radius: var(--radius-lg); background: rgba(14, 14, 16, 0.72); }
.loading-panel { padding: 40px 16px; border: 1px dashed var(--line-strong); border-radius: var(--radius-lg); background: rgba(14, 14, 16, 0.72); color: var(--dim); font-family: var(--font-mono); font-size: 11px; font-weight: 500; letter-spacing: 0.08em; text-align: center; text-transform: uppercase; }
```

- **Warnings** are non-blocking hub issues: `#171210` panel, red-tinted hairline, mono uppercase heading with a 16px boxed glyph (`!`), list in `#d9c9c4` 13px, inline code on `#0e0e10`. They sit above the project header.
- **Error banner** (`#global-error`) is the blocking-page failure bar with retry button; 13px copy, `#1a1211`.
- **Empty / loading states** are dashed 1px panels at 3px radius with generous 32px padding (40px vertical for loading), paper-white h2 where present, dim 14px copy, and `--page-pad` alignment.

### Inline code & text links

```css
code {
  padding: 1px 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--base-2);
  color: var(--bone);
  font-family: var(--font-mono);
  font-size: 0.88em;
}
a { color: inherit; }
::selection { background: var(--safelight); color: var(--primary-foreground); }
:focus-visible { outline: 2px solid var(--safelight); outline-offset: 2px; border-radius: var(--radius-sm); }
```

- There is no separate text-link style in the app; navigational actions are `.btn` / `.btn-ghost`, and the only inline links in content are code-styled command hints. Links inherit color and never use browser blue.
- Focus is always visible: a 2px safelight outline with 2px offset on generic controls, 1px ring + 4px 20% halo on `.btn`, and outline-offset 3px on cards.

## 8. Imagery & iconography

**Imagery.** There is no stock photography, illustration or raster decoration in the app. Visual texture comes from the engineered surface itself: the 24px amber blueprint grid fading from the top center, the cutting-mat lattice on the canvas (JS-aligned to the world transform), film-strip frame wells on task cards, and crop marks. Prototype thumbnails are built from flat bars and blocks (`#303036`, `#232328`, `#1d1d22`) with a 2px safelight accent that turns red on blocked cards — they read as contact-sheet frames, not fake screenshots. The repository ships one marketing image: `assets/social-preview.svg` and its 1280×640 render `assets/social-preview.png`, drawn in this same system.

**Icons.** There is no icon library and no icon font. Chrome glyphs are typographic, set in IBM Plex Mono: `×` (close), `−` / `+` (zoom), `⋯` (frame menu), `!` inside a 16px hairline square (warnings). Shapes are CSS: the 2×2 pixel brand mark (7px squares, 2px gap, 1px radius), 6px status dots (1px radius, colored by column: neutral `#6f6a61`, safelight for Doing, done green for Done, blocked red for Blocked), 6px safelight square for the sheet strip, and 8px crop marks. Prototype frames are 64px-tall wells (`#0e0e10`) with 9px mono frame numbers `01`–`03`.

## 9. Do / Don't

**Do**

- Print numbers with prefixes and units in mono and tabular figures: `T-0003`, `4 TASKS`, `6 FRAMES`, `1 BLOCKED`, `37%`, `1440×900`.
- Align top bar, strip, header, board and archive to `--page-pad`; keep gaps and padding on the 4px scale (24px rhythm on the board).
- Use 2px corners and 1px hairlines as the default built shape; give cards 8px crop marks colored by state.
- Reserve safelight for the primary action, active tab, focus, hover borders and measured/selected values.
- Give blocked cards red crop marks, a red-tinted border, red workflow accent and a `--danger-text-strong` title.
- Keep card frame previews in the 1px film-strip well with `--frame-bg` wells and 9px mono numbers.
- Check every surface in both themes with the top-bar toggle (`#theme-toggle`, which shows the next mode); use only theme tokens so dark and light stay in sync.
- Use uppercase mono labels at 11px with `0.08em–0.14em` tracking, and `tabular-nums` for every counter and zoom readout.
- Keep every label, hint and error message in English and in the same plain, technical voice as the CLI.

**Don't**

- Don't round corners beyond 4px or make pill buttons/cards; `--radius-full` is reserved and unused by chrome.
- Don't fill large areas with safelight or put body copy on amber; the primary button and selection marks only.
- Don't use gradients beyond `--sheen`, the top-bar anodized gradient, the lamp rule and the blueprint mask.
- Don't use blocked red or done green decoratively, and never rely on color alone for status (column label + dot + card state).
- Don't add a cool-gray palette, second brand color or chart palette; the light theme is warm paper (not an inverted gray theme), and `warning` deliberately equals safelight.
- Don't imply shadows heavier than `--shadow-lg`, and never add glow, blur or neon effects.
- Don't load external fonts, CSS, images, icons or analytics — Taskvas makes no network requests outside `127.0.0.1`.
- Don't hide units or drop prefixes in canvas metrics; a bare number where a unit belongs is a bug.

## 10. tokens.css

These are the tokens defined at the top of `web/styles.css` (the production stylesheet), shown here as a standalone sheet you can drop into a new prototype or surface inside the Taskvas web root. It is plain CSS with no build step, no `@import`, and no remote URLs. Fonts are served locally from `/fonts/`.

```css
/* Taskvas Darkroom Machined — tokens
 * Mirrors the top of web/styles.css. :root is the default dark theme;
 * :root[data-theme="light"] is the daylight contact-sheet light theme. No external requests.
 */
@font-face {
  font-family: "Space Grotesk";
  src: url("/fonts/space-grotesk.woff2") format("woff2");
  font-weight: 300 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Sans";
  src: url("/fonts/ibm-plex-sans.woff2") format("woff2");
  font-weight: 100 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Mono";
  src: url("/fonts/ibm-plex-mono-400.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Mono";
  src: url("/fonts/ibm-plex-mono-500.woff2") format("woff2");
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}

:root {
  color-scheme: dark;

  /* Darkroom palette */
  --room: #0a0a0b;
  --base: #121214;
  --base-2: #17171a;
  --line: #26262a;
  --line-strong: #34343a;
  --bone: #e8e2d6;
  --dim: #a39d90;
  --faint: #8b8579;
  --safelight: #f0a03c;
  --blocked: #e2564a;
  --done: #86b58a;

  /* Cutting-mat grid on the canvas stage */
  --grid-line-minor: #17171a;
  --grid-line-major: #232328;

  /* Theme surfaces (light overrides below; full list in web/styles.css) */
  --topbar-bg: linear-gradient(180deg, #1b1b1f 0%, #111113 100%);
  --strip-bg: rgba(10, 10, 11, 0.72);
  --surface-hover: #1c1c20;
  --frame-bg: #0e0e10;
  --menu-bg: #141417;
  --panel-bg: rgba(18, 18, 20, 0.97);
  --danger-bg: #1a1211;
  --danger-text: #f0deda;
  --danger-text-strong: #f0cfc9;
  --success-bg: #101512;
  --success-text: #dbe6d9;
  --warn-bg: #17140f;
  --warn-text: #f0e3cf;
  --select-arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23a39d90' stroke-width='1.4'/%3E%3C/svg%3E");

  /* Semantic roles */
  --background: var(--room);
  --foreground: var(--bone);
  --card: var(--base);
  --card-foreground: var(--bone);
  --muted: var(--base-2);
  --muted-foreground: var(--dim);
  --subtle-foreground: var(--faint);
  --primary: var(--safelight);
  --primary-foreground: #140c02;
  --secondary: #1b1b1f;
  --secondary-foreground: var(--bone);
  --accent: rgba(240, 160, 60, 0.12);
  --accent-foreground: #ffd7a3;
  --border: var(--line);
  --input: var(--line-strong);
  --ring: var(--safelight);
  --destructive: var(--blocked);
  --destructive-foreground: #190504;
  --success: var(--done);
  --warning: var(--safelight);

  /* Local type stacks: bundled fonts first, native fallbacks after */
  --font-display: "Space Grotesk", "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif;
  --font-sans: "IBM Plex Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif;
  --font-mono: "IBM Plex Mono", "Cascadia Mono", "Cascadia Code", Consolas, ui-monospace, "SFMono-Regular", monospace;
  --display: var(--font-display);
  --sans: var(--font-sans);
  --mono: var(--font-mono);
  --type-h2-size: clamp(21px, 19.14px + 0.476vw, 26px);

  /* 4px spacing scale */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;
  --space-24: 96px;
  --container-max: 1200px;
  --gutter: 24px;
  --page-pad: max(var(--gutter), calc((100vw - var(--container-max)) / 2));
  --measure: 68ch;

  /* Shape */
  --radius: 2px;
  --radius-sm: 1px;
  --radius-md: 2px;
  --radius-lg: 3px;
  --radius-xl: 4px;
  --radius-full: 9999px;

  /* Machined surface details */
  --sheen: linear-gradient(180deg, #1c1c20 0%, #131316 100%);
  --grid-line: rgba(240, 160, 60, 0.05);
  --grid-line-strong: rgba(240, 160, 60, 0.11);
  --shadow-sm: 0 1px 0 rgba(255, 255, 255, 0.04);
  --shadow-md: 0 1px 0 rgba(255, 255, 255, 0.06), 0 10px 20px -10px rgba(0, 0, 0, 0.6);
  --shadow-lg: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 40px 80px -24px rgba(0, 0, 0, 0.85);

  /* Motion */
  --duration-instant: 70ms;
  --duration-fast: 120ms;
  --duration-base: 200ms;
  --duration-slow: 380ms;
  --ease-standard: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-out: cubic-bezier(0.2, 0, 0, 1);
  --ease-in: cubic-bezier(0.4, 0, 1, 1);
}

/* Light theme: daylight contact sheet. Applied by /theme-init.js before first paint. */
:root[data-theme="light"] {
  color-scheme: light;

  --room: #f2eee5;
  --base: #fbf9f3;
  --base-2: #ece7dc;
  --line: #d5cec0;
  --line-strong: #b4ab9b;
  --bone: #1e1a15;
  --dim: #575044;
  --faint: #6b6356;
  --safelight: #96520a;
  --blocked: #b3261e;
  --done: #2d6a3b;

  --grid-line-minor: #e7e1d6;
  --grid-line-major: #d8d0c3;

  --primary-foreground: #fff8ec;
  --secondary: #ece7dc;
  --secondary-foreground: #1e1a15;
  --accent: rgba(150, 82, 10, 0.1);
  --accent-foreground: #6f3c05;
  --destructive-foreground: #fff8ec;

  --topbar-bg: linear-gradient(180deg, #fbf9f4 0%, #f0ebe0 100%);
  --strip-bg: rgba(251, 249, 243, 0.82);
  --surface-hover: #e7e0d3;
  --frame-bg: #eee9de;
  --menu-bg: #fbf9f3;
  --panel-bg: rgba(251, 249, 243, 0.98);
  --danger-bg: #fbeae6;
  --danger-text: #7a1d17;
  --danger-text-strong: #7a1d17;
  --success-bg: #edf5ec;
  --success-text: #244a2d;
  --warn-bg: #fbf4e6;
  --warn-text: #5c3b0c;
  --sheen: linear-gradient(180deg, #fdfbf6 0%, #f1ece1 100%);
  --grid-line: rgba(150, 82, 10, 0.08);
  --grid-line-strong: rgba(150, 82, 10, 0.16);
  --select-arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%236b6356' stroke-width='1.4'/%3E%3C/svg%3E");
}

* { box-sizing: border-box; }

html, body { margin: 0; min-height: 100%; }

body {
  min-height: 100vh;
  background: var(--background);
  color: var(--foreground);
  font-family: var(--font-sans);
  font-size: 14px;
  font-weight: 400;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}

::selection { background: var(--safelight); color: var(--primary-foreground); }

:focus-visible {
  outline: 2px solid var(--safelight);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

[hidden] { display: none !important; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
