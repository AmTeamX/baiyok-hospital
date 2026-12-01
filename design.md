# Design — smart saklo · รพ.สต. สระโคล่

A locked design system for this app. Every page redesign reads this file before
emitting code. Do not regenerate per page — extend or amend this file when the
system needs to grow.

## Genre
modern-minimal (operational health workbench, warm-utilitarian tone)

## Audience
Primary-care nurses (desktop + tablet), village health volunteers (อสม., LINE LIFF
on phones), and patients (LINE LIFF on phones, often older adults).

## Macrostructure family
- App pages (staff): **Workbench** — light side rail + slim topbar with inline
  breadcrumbs, page header (eyebrow · H1 · lead · actions right), content in
  bordered surfaces. Mobile (< 60rem): rail becomes a drawer and a fixed bottom
  tab bar carries the 4 most-used destinations + "เมนู".
- Patient / อสม. pages (LIFF): **Mobile sheet** — solid emerald header band,
  content cards on a pale green paper, fixed bottom tab bar (pill active state).
- Auth / status pages: **Split card** — emerald brand panel + white form panel.

## Theme — "Clinic Emerald"
Emerald hue ≈ 160°. Accent is used for primary actions, active nav, links,
focus and selected states only (≤ 5 % of a viewport). In-progress statuses use
`--color-info` (teal-blue) so they never read as "done" (success green).

- `--color-paper`    oklch(98.4% 0.008 160)
- `--color-paper-2`  oklch(96.4% 0.014 160)
- `--color-ink`      oklch(23% 0.03 190)
- `--color-rule`     oklch(90% 0.016 165)
- `--color-accent`   oklch(50% 0.12 162)
- `--color-accent-strong` oklch(41% 0.1 164)
- `--color-brand-deep` oklch(30% 0.07 170) — login panel, LIFF header
- `--color-info`     oklch(48% 0.1 235)
- `--color-focus`    oklch(42% 0.14 250)

Full values live in `/tokens.css`. Never inline hex/oklch in components or CSS.

## Typography
- Display + Body: Noto Sans Thai Variable (roman only, no italic headings)
- Mono: system UI mono (HN numbers, codes)
- H1: clamp(1.6rem, 2.4vw, 2.1rem), weight 750, tracking -0.03em

## Shape
- `--radius-sm` 0.5rem (inputs, badges), `--radius-md` 0.75rem (buttons, rows),
  `--radius-lg` 1rem (panels), pills for tabs/filters/bottom-nav.
- Surfaces: 1px `--color-rule` border, no drop shadow (shadows only on
  overlays: modal, command palette, drawers).

## Spacing
4-point named scale in `tokens.css` (`--space-*`).

## Motion
- motion-cut project: CSS transitions only, 120–200 ms, `--ease-out`.
- Reduced motion: durations collapse to 1 ms.

## CTA voice
- Primary: solid emerald, white text, radius-md, 2.75rem min height.
- Secondary: white fill, `--color-rule-2` border, ink text.
- Danger: danger-soft fill, danger text.

## What pages MUST share
Brand mark (HeartPulse in emerald tile), accent + placement, fonts, button
shapes, page-header rhythm (eyebrow · H1 · lead · actions), status-badge palette.

## Stylesheets
1. `tokens.css` — tokens only
2. `app/globals.css` — base + component styles
3. `app/workspace.css` — workspace density layer
4. `app/theme.css` — Clinic Emerald layout layer (loaded last; wins)
