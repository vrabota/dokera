---
name: dokera-design
description: Use whenever creating or modifying UI in the Dokera web app — enforces the Dokera design system (palette, typography, component conventions, shared primitives).
---

# Dokera Design

This skill ensures every UI change follows the rules in `docs/DESIGN.md`.

## When to use

Trigger on **any** UI work in this repo: new components, route layouts,
styling tweaks, form fields, modals, toasts, tables. If you are touching a
`.tsx` file under `apps/web` or `packages/ui`, this skill applies.

## What to do

1. **Read `docs/DESIGN.md` first.** It is the source of truth for tokens,
   components, and rules. Do not infer rules from existing code — code may
   drift; the doc does not.
2. **Use shared primitives from `@dokera/ui/components/*`.** Do not
   re-implement buttons, dialogs, selects, textareas, tables, tabs, form
   fields, or toggle groups inline.
3. **Extract app composites** into `apps/web/src/components/<feature>/`
   the moment a pattern repeats (e.g. `StatusPill`, `JobPostForm`).
4. **Use design tokens only.** Never hard-code colors (`#...`, `rgb(...)`)
   or fonts in component classNames — use `bg-primary`, `text-foreground`,
   `font-mono`, etc.
5. **Toasts go through `sonner`**. Do not build ad-hoc notification banners.
6. **Preserve accessibility.** Focus rings, labels on icon-only buttons,
   text alongside color for state.

## Red flags that mean STOP and re-read DESIGN.md

- You are about to write `className="... #774BE3 ..."` — use `bg-primary`.
- You are inlining a dialog with a raw `<div>` overlay — use the Dialog
  primitive.
- You are styling a status indicator with custom classes — use `StatusPill`.
- You are building a form without `@dokera/ui/components/form` — stop.
- You are adding a dark-mode variant — the app is light-mode only.
