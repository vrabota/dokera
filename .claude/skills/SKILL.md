---
name: frontend-components
description: "Frontend reusable components placement and boundaries (ui vs domain). Use when editing files under frontend/packages/components/."
applyTo: "packages/components/**"
user-invocable: false
---

## Purpose & boundaries

`packages/components/**` is for **reusable building blocks** shared across the app:

- **UI components** reused across multiple scenes (presentational)
- **Domain components** reused across multiple scenes (can use domain types)
- **Shared contexts/providers/hooks** that are UI-composition concerns (not business logic)
- **Reusable feature flows** packaged as components (not full scenes)

This folder must **not** become a dumping ground for:

- **Scene-specific code** (if used in only one scene, keep it in that scene package)
- **Backend transport logic** (no raw HTTP / axios; that belongs in `packages/api/**`)
- **Domain/business logic** (business rules and policy decisions belong in Store/Scene, not in reusable components)

## Where to place components (mandatory)

- **Used only in one scene** → it **must** live in `packages/scene/<scene>/...` (do not put "just in case" components in `packages/components/**`).
- **Used in multiple scenes, no business coupling** (no API/DTO/store types) → `packages/components/ui`.
- **Used in multiple scenes and coupled to business types** (API DTOs, domain models) → `packages/components/domain` (or a domain-specific components package if it's a reusable feature area).

## Packages inside components

### `packages/components/ui`

- **Pure/presentational by default**:
  - Prefer components that take data + callbacks as props.
  - No domain decisions ("if contract is EOR then…") and no direct API/store coupling.
- **No routing in leaf components**:
  - Don't call router hooks (`useHistory`, etc.) inside UI components.
  - Accept callbacks / `to` props and let the caller decide navigation.

### `packages/components/domain` (and other reusable feature component packages)

- Allowed to be **domain-coupled** (DTOs/types) and to provide reusable flows.
- Still avoid domain **policy** logic:
  - Business rules should live in Store (or be injected via props), not embedded in shared components.
- Prefer keeping data fetching at the edge:
  - If a component needs data, prefer a "container + presentational" split.
  - Avoid pulling in API directly; use Store hooks when needed.

## Data & state rules

- **Prefer props over implicit dependencies**:
  - Don't hide required data behind globals/singletons.
  - Keep components reusable and testable by passing data and callbacks.
- **Avoid deep coupling to Store**:
  - If a component must use Store hooks, keep it localized and export a clean, minimal API.

## i18n rules

- Prefer **passing strings** to generic UI components.
- If a reusable domain component owns copy:
  - Use `useTranslation` (avoid direct `i18n` usage).
  - Don't pass `t` down; call `useTranslation` where the text is produced.
- Avoid passing translation keys as props (`i18nLabel`-style props).

## Exports & file hygiene

- `index.ts` files are **barrel files only** (auto-generated where applicable).
- No default exports.
- Avoid ambiguous file names like `utils.ts`, `types.ts` at package roots—prefer discoverable, specific names.

## Testing expectations

- Reusable components/hooks should have unit/component tests when they contain logic.
- Keep tests colocated next to the tested file.
- New tests must use `.test.ts` / `.test.tsx` (do not introduce new `.spec.*` files).
