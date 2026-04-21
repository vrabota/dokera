---
name: frontend-react
description: "Frontend React conventions (imports, props, hooks, memoization). Use when editing .tsx/.jsx files or React components in the frontend repo."
applyTo: "app/**/*.{ts,tsx,js,jsx},packages/**/*.{ts,tsx,js,jsx}"
user-invocable: false
---

## Patterns

- use custom hooks for complex logic
- make sure that components are simple and dumb and represent just UI layer
- decouple in small components to avoid large files
- avoid prop drilling
- export/import utils and constants files, don't use inline constants or utils, DRY principles
- avoid multiple comments, just add it when really complicated logic needed

## React imports & component API

- Import React types/functions directly (no `React.*` namespacing).
  - Prefer `import type { ReactNode } from 'react'` over `React.ReactNode`.
- No default exports.

## Props conventions

- **Event handler props**:
  - By convention, event handler props must start with `on` followed by a capital letter (e.g. `onClose`, `onSubmit`, `onRowClick`).
  - Prefer naming based on **behavior** (`onConfirm`, `onCancel`) rather than implementation (`handleClick`, `submitForm`).

## Hooks (correctness first)

- **`useEffect` is a last resort**:
  - Double-check if the effect can be removed by deriving state, moving logic to event handlers, or lifting state.
  - If you need `useEffect`, ensure dependencies are correct and the effect is idempotent.
- **State initialization**:
  - If initial state computation is non-trivial, use lazy initialization: `useState(() => init())`.
- **Memoization**:
  - Don't use `useMemo` for primitives or trivial computations (booleans, simple strings, shallow ternaries).
  - Use `useMemo`/`useCallback` only when it prevents real rerenders or expensive work, and keep dependency arrays correct.

## Suggested additions (optional but recommended)

- Prefer stable keys in lists (avoid `index` as key unless list is static and order never changes).
- Avoid inline object/array literals in dependency arrays; extract to constants or memoize when needed.
