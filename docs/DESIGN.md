# Dokera Design System

Source of truth for visual rules across the Dokera web app. Tokens live in
`packages/ui/src/styles/globals.css`; this document explains the rules and
when to apply them.

## Palette (light mode)

| Token        | Value      | Use                                       |
| ------------ | ---------- | ----------------------------------------- |
| `--background` | `#F7F7FB` | App background                            |
| `--card`       | `#FFFFFF` | Cards, modals, tables                     |
| `--muted`      | `#F0EEF8` | Hover / subtle surface                    |
| `--foreground` | `#1A1533` | Primary text (violet-tinted near-black)   |
| `--muted-foreground` | `#8A869E` | Tertiary text, labels, timestamps   |
| `--primary`    | `#774BE3` | Dokera purple — primary buttons & accents |
| `--ring`       | `#774BE3` | Focus ring                                |
| `--destructive`| `#DC2626` | Errors, destructive actions               |

Supporting (used by status pills):

- Draft: slate `#64748B`
- Open: emerald `#059669`
- Closed: slate `#334155`

## Typography

- **Sans:** Inter (400 / 500 / 600 / 700).
- **Mono:** JetBrains Mono — for IDs, timestamps, code-like content.
- Base size: 14px. Title sizes: 26px page title, 18px section headings.
- Tracking: `-0.02em` on page titles; `0.08em` uppercase on section labels.

## Spacing & radius

- Radius: `--radius: 0.625rem` (10px) for cards/modals; `rounded-sm` (6px)
  for buttons, inputs, and small pills.
- Page container: `max-w-[1180px]`, `px-7`, `py-7`.
- Toolbar padding: `p-3`. Table row padding: `px-[18px] py-[15px]`.

## Components

### Buttons

Use `@dokera/ui/components/button`. Variants:

- `default` — primary CTA (purple background). Only ever one per view.
- `outline` — secondary action.
- `ghost` — tertiary / toolbar actions.
- `destructive` — delete / dangerous.

Sizes: `default` (36px), `sm` (32px), `lg` (40px), `icon`. Do not inline
colors; always rely on the token-backed variants.

### Status pills

Three variants only: `draft`, `open`, `closed`. Always lowercase uppercase
label with a leading dot. Use `<StatusPill status={...}>` — never open-code
the pill.

### Forms

- Label size 12px, weight 500, color `--muted-foreground`.
- Required fields: trailing purple asterisk (`<span className="text-primary">*</span>`).
- Errors: border `--destructive`, 3px ring at 12% opacity, inline error message
  below the field (`text-destructive text-xs`).
- Submit buttons: primary variant; disable while mutating.

### Modals / dialogs

- Scrim: `rgba(26, 21, 51, 0.38)` with 4px backdrop blur.
- Panel: white, 14px radius, 720px max width, subtle shadow.
- Header / footer: 1px border using `--border`. Footer lives on a slightly
  tinted surface (`rgba(17,12,40,0.015)`).

### Toasts

Use `sonner` only (already mounted in `__root.tsx`). Call
`toast.success("…")` / `toast.error("…")` — do not render custom banners for
transient feedback.

### Tables

- Header row: uppercase 11px with `0.08em` tracking, `--muted-foreground`.
- Body rows: 14px, hover tint `--muted`. Rows are clickable when they map to
  a detail route — wrap in `<Link>` rather than an `onClick` handler.

## Accessibility

- Always preserve focus rings (`--ring`). Do not set `outline: none` without
  replacing it.
- Interactive elements need a visible hover and focus state.
- All interactive icons need an accessible label (`aria-label` or sr-only
  text).
- Color is never the only signal: status pills include a label, form errors
  include text, focus rings accompany color changes.

## Rules of thumb

1. **Reach for primitives in `packages/ui` first.** Do not re-implement a
   dialog, select, or table inline.
2. **App-specific composites** (e.g. `StatusPill`, `JobPostForm`) live under
   `apps/web/src/components/<feature>/`. Extract them as soon as a pattern
   is used in more than one place.
3. **Never hard-code colors** outside `globals.css`. Use the tokens
   (`bg-primary`, `text-foreground`, etc.).
4. **Never hard-code fonts.** Use `font-sans` and `font-mono`.
5. **Keep the palette light.** The app ships in light mode only for now.
