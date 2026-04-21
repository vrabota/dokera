---
name: api-skill
description: "API design rules and patterns for the packages/api package. Enforces domain folder structure, repository pattern, Drizzle-native DTOs, and structured logging. ALWAYS use this skill when editing or creating files in packages/api/src/, adding new routes, creating repositories, or touching any backend API code. Triggers on: new router, new endpoint, new domain, repository, DTO, API handler, backend query, ORPC procedure."
applyTo: "packages/api/src/**/*.ts"
user-invocable: false
---

## Stack

- **Framework**: ORPC (`@orpc/server`) — procedures, not HTTP controllers
- **Database**: Drizzle ORM + Neon serverless Postgres (`@maverick/db`)
- **Validation**: Zod + Drizzle ORM built-in schema generation (Drizzle ≥ 1.0.0-beta.15)
- **Logging**: `consola` (universal, Cloudflare Worker-compatible)

---

## Domain Folder Structure

Every feature domain gets its own folder under `packages/api/src/routers/`. Flat files in `routers/` are not acceptable once a domain has more than one procedure.

```
packages/api/src/routers/
└── products/
    ├── products.router.ts     ← ORPC procedures only, no query logic
    ├── products.repository.ts ← all Drizzle queries live here
    ├── products.dto.ts        ← Zod input schemas (Drizzle schema-derived)
    ├── products.types.ts      ← TypeScript types (from DTOs + InferRouterOutputs)
    ├── products.constants.ts  ← domain constants (defaults, enums, limits)
    └── products.utils.ts      ← pure transformation helpers
```

Only create the files you actually need. Don't create empty stubs.

---

## Router File (`*.router.ts`)

The router file contains ONLY ORPC procedure definitions. No Drizzle imports, no `db` calls. Export output types using `InferRouterOutputs` so consumers have accurate types without duplication.

```typescript
// products.router.ts
import type { InferRouterOutputs } from "@orpc/server";
import { ORPCError } from "@orpc/server";
import { publicProcedure } from "../../index";
import { listProductsInput, getBySlugInput } from "./products.dto";
import { findProducts, findProductBySlug } from "./products.repository";
import { logger } from "../../lib/logger";

export const productsRouter = {
  list: publicProcedure.input(listProductsInput).handler(async ({ input }) => {
    logger.info("products.list", { input });
    return findProducts(input);
  }),

  getBySlug: publicProcedure.input(getBySlugInput).handler(async ({ input }) => {
    const product = await findProductBySlug(input.slug);
    if (!product) throw new ORPCError("NOT_FOUND", { message: "Product not found" });
    return product;
  }),
};

// Export output types inferred directly from the router — no manual type authoring
type Outputs = InferRouterOutputs<typeof productsRouter>;
export type ProductListOutput = Outputs["list"];
export type ProductDetailOutput = Outputs["getBySlug"];
```

---

## Repository File (`*.repository.ts`)

All database queries live here. Repository functions are plain async functions — no class needed.

```typescript
// products.repository.ts
import { db } from "@maverick/db";
import { product, productInventory } from "@maverick/db/schema/catalog";
import { and, arrayContains, eq, ilike, sql } from "drizzle-orm";
import type { ListProductsInput } from "./products.types";

export async function findProducts({ tags, search, page, limit }: ListProductsInput) {
  const conditions = [];
  if (search) conditions.push(ilike(product.name, `%${search}%`));
  if (tags?.length) conditions.push(arrayContains(product.tags, tags));
  const where = conditions.length ? and(...conditions) : undefined;

  const [items, stockRows] = await Promise.all([
    db
      .select()
      .from(product)
      .where(where)
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({
        productId: productInventory.productId,
        total: sql<number>`sum(${productInventory.quantity})`,
      })
      .from(productInventory)
      .groupBy(productInventory.productId),
  ]);

  const stockMap = new Map(stockRows.map((r) => [r.productId, Number(r.total)]));
  return items.map((p) => ({
    ...p,
    basePrice: String(p.basePrice),
    totalStock: stockMap.get(p.id) ?? 0,
  }));
}

export async function findProductBySlug(slug: string) {
  const [row] = await db.select().from(product).where(eq(product.slug, slug)).limit(1);
  return row ?? null;
}
```

---

## DTO File (`*.dto.ts`)

Use Drizzle ORM's built-in schema generation — `drizzle-zod` is deprecated since `drizzle-orm@1.0.0-beta.15`. Use `createSchemaFactory` from `drizzle-orm/zod` instead.

```typescript
// products.dto.ts
import { createSchemaFactory } from "drizzle-orm/zod";
import { product } from "@maverick/db/schema/catalog";
import { z } from "zod";

const { createSelectSchema, createInsertSchema } = createSchemaFactory({ zodInstance: z });

// Derive from drizzle schema — don't rewrite field types
export const productSelectSchema = createSelectSchema(product);
export const productInsertSchema = createInsertSchema(product);

// Compose input schemas using drizzle-derived fields where possible
export const listProductsInput = z.object({
  tags: z.array(z.string()).optional(),
  search: z.string().optional(),
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const getBySlugInput = z.object({ slug: z.string() });
```

When a field needs additional validation, extend via the factory's refinement options rather than rewriting from scratch:

```typescript
export const createProductInput = createInsertSchema(product, {
  name: (s) => s.min(2).max(200),
  basePrice: (s) => s.positive(),
});
```

---

## Types File (`*.types.ts`)

Combine two sources: infer input types from DTOs, output types from the router via `InferRouterOutputs`.

```typescript
// products.types.ts
import type { z } from "zod";
import type { listProductsInput, productSelectSchema } from "./products.dto";
import type { ProductListOutput, ProductDetailOutput } from "./products.router";

// Input types from DTO schemas
export type ListProductsInput = z.infer<typeof listProductsInput>;
export type Product = z.infer<typeof productSelectSchema>;

// Output types re-exported from router for convenience
export type { ProductListOutput, ProductDetailOutput };
```

---

## Constants File (`*.constants.ts`)

```typescript
// products.constants.ts
export const PRODUCTS_DEFAULT_PAGE = 1;
export const PRODUCTS_DEFAULT_LIMIT = 20;
export const PRODUCTS_MAX_LIMIT = 100;
```

---

## Logging

Use the shared `@maverick/logger` package — it wraps `consola` and is universal (Node.js, Cloudflare Workers, browser). Import from it directly, never use `console.log` in production API code.

```typescript
import { logger } from "@maverick/logger";
```

### Where to log

- **Router handlers**: log at `info` on entry with relevant input context (sanitize sensitive fields)
- **Repository functions**: log at `debug` for slow/complex queries
- **Errors**: log at `error` with the caught error before throwing an ORPCError

```typescript
// in handler
logger.info("products.list", { tags: input.tags, search: input.search });

// in repository
logger.debug("findProductBySlug", { slug });

// on caught error
logger.error("findProductBySlug failed", { err });
throw new ORPCError("INTERNAL_SERVER_ERROR");
```

Never log sensitive data (passwords, tokens, PII). Use `{ userId }` not `{ user }`.

---

## ORPC Patterns

- Use `publicProcedure` for unauthenticated endpoints
- Use `protectedProcedure` for auth-required endpoints — `context.session.user` is guaranteed
- Throw `ORPCError` with a standard code (`NOT_FOUND`, `UNAUTHORIZED`, `BAD_REQUEST`, `INTERNAL_SERVER_ERROR`)
- Always `.input()` with a Zod schema from the DTO file — never inline one-off schemas
- Always export output types via `InferRouterOutputs` — never write output types by hand

---

## Rules Summary

| Rule                                            | Why                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| All DB queries in `*.repository.ts`             | Keeps handlers thin and queries testable in isolation                  |
| Zod schemas in `*.dto.ts` via `drizzle-orm/zod` | Single source of truth — `drizzle-zod` is deprecated since beta.15     |
| Output types via `InferRouterOutputs`           | Types stay in sync with actual handler return values automatically     |
| Import `logger` from `@maverick/logger`         | `consola` works in Node and Cloudflare Workers; no stray `console.log` |
| Domain folder per feature                       | Scales without turning `routers/` into a flat mess                     |
