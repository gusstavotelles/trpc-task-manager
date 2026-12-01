# tRPC Task Manager

A task manager built for a coding challenge with **Next.js 15 (App Router)**, **tRPC v11**, **TanStack
Query v5** and **Zod v4**. Tasks are stored in server memory behind a small repository interface and
exposed through a type-safe tRPC API. The list page is server-side rendered and then paginated on the
client with infinite scroll; creating, editing and deleting tasks go through the same API, with
validation rules shared between the browser and the server.

**Features**

- Full CRUD for tasks: list, view (for editing), create, update and delete.
- Validation with a single set of Zod schemas used by the form and by the API (required title,
  length limits, whitespace trimming), with errors shown next to each field.
- Server-side rendered list: the first page is fetched on the server and is present in the initial
  HTML.
- Infinite scroll with cursor pagination (`IntersectionObserver` sentinel plus a "Load more"
  fallback button).
- Delete with per-item feedback: the item shows "Deleting…", then a success or error message is
  announced; a failed delete keeps the item in the list.
- Create/edit form with loading state, server error display and a success message after redirect.
- Loading, empty, error (with retry) and "not found" states, plus a route-level error boundary.

## Table of contents

1. [Tech stack](#tech-stack)
2. [Getting started](#getting-started)
3. [Scripts](#scripts)
4. [Using the app](#using-the-app)
5. [Project structure](#project-structure)
6. [Architecture](#architecture)
7. [API reference](#api-reference)
8. [Data model](#data-model)
9. [Validation and error handling](#validation-and-error-handling)
10. [Rendering strategy: CSR, SSR and SSG](#rendering-strategy-csr-ssr-and-ssg)
11. [Pagination](#pagination)
12. [State management and caching](#state-management-and-caching)
13. [Backend approaches and why tRPC](#backend-approaches-and-why-trpc)
14. [Testing](#testing)
15. [Accessibility](#accessibility)
16. [Design decisions, limitations and next steps](#design-decisions-limitations-and-next-steps)

## Tech stack

Versions are the ones resolved in `package-lock.json`.

| Package                                            | Version                  | Why                                                                                                                                     |
| -------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `next`                                             | 15.5.29                  | App Router with server components (SSR of the list), route handlers for the API, file-based routing and `not-found`/`error` boundaries. |
| `react` / `react-dom`                              | 19.3.1                   | UI library used by Next.js 15.                                                                                                          |
| `@trpc/server`, `@trpc/client`                     | 11.35.1                  | End-to-end typed API without code generation; the client infers inputs and outputs from the router type.                                |
| `@trpc/tanstack-react-query`                       | 11.35.1                  | tRPC integration with React Query (`queryOptions`, `infiniteQueryOptions`, `mutationOptions`, typed query keys).                        |
| `@tanstack/react-query`                            | 5.108.4                  | Server-state cache: infinite queries, mutations, invalidation, and dehydration/hydration between server and client.                     |
| `zod`                                              | 4.6.7                    | Input schemas used both for API validation and form validation.                                                                         |
| `superjson`                                        | 2.2.7                    | tRPC transformer, so `dataCriacao` travels as a real `Date` (and is preserved through hydration).                                       |
| `server-only`                                      | 0.0.1                    | Build-time guard that prevents `src/trpc/server.tsx` from being imported into client code.                                              |
| `typescript`                                       | 5.9.3                    | `strict` mode; required for tRPC's type inference.                                                                                      |
| `vitest`                                           | 5.1.2                    | Test runner (Node environment for server tests, jsdom for component tests).                                                             |
| `@testing-library/react`, `user-event`, `jest-dom` | 16.3.3 / 14.6.13 / 8.0.0 | Component tests that interact with the UI the way a user does.                                                                          |
| `jsdom`                                            | 31.0.1                   | DOM implementation for component tests.                                                                                                 |
| `eslint` + `eslint-config-next`                    | 9.39.5 / 15.5.29         | Linting with the `next/core-web-vitals` and `next/typescript` presets (flat config).                                                    |
| `prettier`                                         | 3.10.1                   | Formatting (`printWidth: 100`); `eslint-config-prettier` disables conflicting lint rules.                                               |

There is no CSS framework: styles are plain CSS with custom properties in `src/app/globals.css`.

## Getting started

### Prerequisites

- **Node.js 22.22.2+ or 24.15+** (developed and tested with Node 24.20.0). Next.js alone runs on
  Node 18.18+, but the test toolchain declares these minimums (`vitest@5`: `^22.12.0 || ^24.0.0`,
  `jsdom@31`: `^22.22.2 || ^24.15.0`).
- **npm** (the repository ships a `package-lock.json`).

### Install and run

```bash
npm install
npm run dev
```

Open http://localhost:3000. By default the store starts **empty**.

### Run with sample data

Set `SEED_TASKS=true` to start the in-memory store with 25 fictional tasks (created one minute
apart, every third one without a description). With the page size of 10 this gives three pages,
which is enough to see the infinite scroll.

```bash
# bash / zsh
SEED_TASKS=true npm run dev
```

```powershell
# PowerShell
$env:SEED_TASKS = "true"; npm run dev
```

Alternatively, copy `.env.example` to `.env.local` and change the value there; Next.js loads
`.env.local` automatically.

The variable is read once, when the repository is first created. Because the store is kept on
`globalThis` (see [Design decisions](#design-decisions-limitations-and-next-steps)), changing it
requires restarting the server.

### Production build

```bash
npm run build
npm start                         # http://localhost:3000
SEED_TASKS=true npm start         # bash, with sample data
```

```powershell
$env:SEED_TASKS = "true"; npm start   # PowerShell, with sample data
```

### Environment variables

| Variable     | Default | Description                                                                                          |
| ------------ | ------- | ---------------------------------------------------------------------------------------------------- |
| `SEED_TASKS` | `false` | `"true"` seeds 25 sample tasks on startup (`src/server/tasks/task.seed.ts`). Any other value: empty. |
| `PORT`       | `3000`  | Read by Next.js, and by `src/trpc/client.tsx` to build the absolute tRPC URL used during SSR.        |

`.env.example` documents `SEED_TASKS`. `.env*` files other than `.env.example` are git-ignored.

## Scripts

| Command                | What it does                                                                     |
| ---------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`          | `next dev`: development server with hot reload on http://localhost:3000.         |
| `npm run build`        | `next build`: production build (also lints and type-checks).                     |
| `npm start`            | `next start`: serves the production build.                                       |
| `npm run lint`         | `eslint .`: Next.js core-web-vitals + TypeScript rules, Prettier-compatible.     |
| `npm run format`       | `prettier --write .`: formats the repository.                                    |
| `npm run format:check` | `prettier --check .`: fails if any file is not formatted (useful in CI).         |
| `npm test`             | `vitest run`: runs all tests once.                                               |
| `npm run typecheck`    | `next typegen && tsc --noEmit`: generates Next.js route types, then type-checks. |

## Using the app

### Routes

| Route              | Rendering                      | What it does                                                                                                                               |
| ------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                | Dynamic (SSR on every request) | Task list, newest first. First page rendered on the server, next pages loaded on scroll. Each item has **Edit** and **Delete**.            |
| `/?notice=created` | Same page                      | Shows "Task created successfully." (`notice=updated` shows "Task updated successfully."). Unknown values are ignored.                      |
| `/tasks/new`       | Static (prerendered at build)  | Create form. On success, redirects to `/?notice=created`.                                                                                  |
| `/tasks/[id]/edit` | Dynamic (SSR on every request) | Edit form pre-filled with the task loaded on the server. Unknown id renders "Task not found". On success, redirects to `/?notice=updated`. |
| `/api/trpc/[trpc]` | Route handler (GET and POST)   | tRPC HTTP endpoint. See [API reference](#api-reference).                                                                                   |
| any other path     | Static                         | "Page not found" with a link back to the list.                                                                                             |

The `?notice=` flag is removed from the address bar after it is shown (`history.replaceState`), so
refreshing the page does not repeat the message.

### Manual test walkthrough

1. Start with sample data (`SEED_TASKS=true npm run dev`) and open http://localhost:3000. Ten tasks
   are visible; view the page source to confirm they are in the server HTML.
2. Scroll down. "Loading more tasks…" appears and the next 10 tasks are appended; after the third
   page the "Load more" button disappears. With the keyboard, tab to **Load more** and press Enter
   instead.
3. Click **New task**, leave the title empty (or type only spaces) and submit: "Title is required."
   appears under the field and focus moves to it. Fill in a title and an optional description and
   submit: you return to the list with "Task created successfully." and the new task at the top.
4. Click **Edit** on a task, change it and click **Save changes**: back on the list with "Task updated
   successfully.". Clearing the description and saving removes it.
5. Click **Delete** on a task: the button shows "Deleting…", the item disappears and the message
   `Task "<title>" deleted.` is shown. Click **Dismiss** to hide it.
6. Open `/tasks/does-not-exist/edit`: the "Task not found" page is shown.
7. Stop the server and click **Delete** or **Load more** on the open page: the message "Could not
   reach the server. Please check your connection and try again." is shown, the item stays and a
   **Retry** button is offered for the failed page.
8. Restart the server: the data is reset (in-memory store).

## Project structure

```
.
├── src/
│   ├── app/                                  # Next.js App Router (routes only, no business logic)
│   │   ├── layout.tsx                        # Root layout: header, <main>, TRPCReactProvider
│   │   ├── page.tsx                          # "/": prefetches the first page on the server, renders <TaskList>
│   │   ├── error.tsx                         # Error boundary for route segments ("Something went wrong" + Try again)
│   │   ├── not-found.tsx                     # Global 404 page
│   │   ├── globals.css                       # All styles (CSS custom properties, no framework)
│   │   ├── api/trpc/[trpc]/route.ts          # tRPC fetch adapter for GET/POST, logs INTERNAL_SERVER_ERROR
│   │   └── tasks/
│   │       ├── new/page.tsx                  # "/tasks/new": create form
│   │       └── [id]/edit/
│   │           ├── page.tsx                  # "/tasks/:id/edit": loads the task with a server caller
│   │           └── not-found.tsx             # "Task not found" state for unknown ids
│   ├── server/                               # Backend: no React, no Next.js imports
│   │   ├── trpc.ts                           # initTRPC: context (repository), superjson, errorFormatter
│   │   ├── root.ts                           # appRouter, AppRouter type, createCaller
│   │   └── tasks/
│   │       ├── task.schema.ts                # Task type, Zod schemas, limits (shared with the client)
│   │       ├── task.repository.ts            # TaskRepository interface + in-memory implementation
│   │       ├── task.router.ts                # list, byId, create, update, delete procedures
│   │       ├── task.seed.ts                  # 25 fictional tasks for SEED_TASKS=true
│   │       ├── task.repository.test.ts       # Repository unit tests
│   │       └── task.router.test.ts           # Router tests through createCaller
│   ├── trpc/                                 # Bridge between React and the tRPC router
│   │   ├── client.tsx                        # Browser tRPC client (httpBatchLink) + providers, useTRPC
│   │   ├── server.tsx                        # Server-only: per-request QueryClient, options proxy, HydrateClient
│   │   └── query-client.ts                   # QueryClient factory (staleTime, superjson (de)hydration)
│   ├── features/tasks/                       # Task feature UI
│   │   ├── components/
│   │   │   ├── task-list.tsx                 # List with loading/empty/error states and infinite scroll
│   │   │   ├── task-item.tsx                 # One task: title, description, date, Edit/Delete
│   │   │   ├── task-form.tsx                 # Create/edit form markup
│   │   │   ├── notice-banner.tsx             # Success/error message in a live region
│   │   │   ├── task-list.test.tsx            # List component tests
│   │   │   └── task-form.test.tsx            # Form component tests
│   │   ├── hooks/
│   │   │   ├── use-task-list.ts              # useInfiniteQuery over task.list, flattens pages
│   │   │   ├── use-infinite-scroll.ts        # IntersectionObserver sentinel (callback ref)
│   │   │   ├── use-delete-task.ts            # Delete mutation, per-id pending state, cache update
│   │   │   ├── use-task-form.ts              # Form state, client validation, create/update, redirect
│   │   │   └── use-notice.ts                 # Notice state, removes ?notice= from the URL
│   │   ├── task-list.config.ts               # Shared list input ({ limit: 10 }), getNextPageParam, Notice type
│   │   ├── error-message.ts                  # Maps errors to user messages and field errors
│   │   ├── error-message.test.ts             # Tests for the error helpers
│   │   └── format-date.ts                    # Date formatting fixed to UTC (no hydration mismatch)
│   └── test/
│       └── render-with-providers.tsx         # Renders components against the real router via localLink
├── .env.example                              # SEED_TASKS
├── eslint.config.mjs                         # ESLint flat config (next/core-web-vitals, next/typescript, prettier)
├── next.config.ts                            # Default Next.js config
├── tsconfig.json                             # strict TypeScript, "@/*" -> "src/*"
├── vitest.config.mts                         # Vitest: node environment by default, "@" alias, setup file
├── vitest.setup.ts                           # jest-dom matchers, cleanup after each test
├── .prettierrc.json / .prettierignore        # Prettier settings
└── package.json
```

## Architecture

### Layers

Dependencies point in one direction. Each layer only knows the one below it.

```mermaid
flowchart TB
  subgraph Feature["features/tasks (client components)"]
    C["components<br/>task-list, task-item, task-form, notice-banner"]
    H["hooks<br/>use-task-list, use-delete-task, use-task-form, use-infinite-scroll, use-notice"]
    C --> H
  end

  subgraph Bridge["trpc/ (bridge)"]
    TC["client.tsx<br/>httpBatchLink + React Query providers"]
    TS["server.tsx<br/>per-request QueryClient, options proxy, HydrateClient"]
  end

  subgraph Server["server/ (backend)"]
    RT["route.ts<br/>/api/trpc fetch adapter"]
    R["task.router.ts<br/>procedures"]
    S["task.schema.ts<br/>Zod schemas, types, limits"]
    REPO["task.repository.ts<br/>TaskRepository (in-memory Map)"]
    RT --> R
    R --> S
    R --> REPO
  end

  P["app/ pages<br/>page.tsx, tasks/new, tasks/[id]/edit"]

  H --> TC
  TC -- "HTTP /api/trpc" --> RT
  P --> TS
  TS -- "direct call, no HTTP" --> R
  P --> C
  H -. "same Zod schema for form validation" .-> S
```

- **Server.** `task.schema.ts` defines the contract (types, Zod schemas, limits).
  `task.repository.ts` stores and queries data and knows nothing about tRPC or HTTP.
  `task.router.ts` validates input with the schemas, calls the repository and maps "not found"
  results (`null`/`false`) to `TRPCError`s. The repository is injected through the tRPC context
  (`createTRPCContext` in `src/server/trpc.ts`), so tests pass an isolated instance and a database
  implementation would replace one file.
- **Bridge.** `src/trpc/client.tsx` creates the browser client (`httpBatchLink` to `/api/trpc`,
  superjson) and exposes `useTRPC`. `src/trpc/server.tsx` (guarded by `server-only`) creates a
  `QueryClient` per request with React's `cache()`, a `createTRPCOptionsProxy` that calls the router
  directly, a `getServerCaller` for one-off server calls, and `HydrateClient` to pass the server
  cache to the browser.
- **Feature.** Components only render and forward events. Hooks own state, side effects and all API
  access (through `useTRPC()` and React Query). Components never call `fetch` directly.

### Flow (a): first page load with SSR and hydration

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as app/page.tsx (server component)
  participant Q as QueryClient (per request)
  participant R as appRouter / repository
  B->>P: GET /
  P->>Q: prefetchInfiniteQuery(task.list, { limit: 10 })
  Q->>R: task.list called in-process (no HTTP)
  R-->>Q: { items, nextCursor }
  P-->>B: HTML with the first 10 tasks + dehydrated cache (superjson)
  B->>B: HydrationBoundary fills the browser QueryClient
  B->>B: useInfiniteQuery finds the data (staleTime 30 s), no refetch
```

1. `src/app/page.tsx` is `force-dynamic`: the data lives in memory and changes at runtime, so it must
   never be prerendered.
2. It calls `getQueryClient().prefetchInfiniteQuery(trpc.task.list.infiniteQueryOptions(TASK_LIST_INPUT, …))`.
   The options proxy runs the procedure in the same process, with validation and context, but without
   an HTTP round trip.
3. `<HydrateClient>` serializes the cache with `dehydrate()` (superjson keeps `dataCriacao` a `Date`)
   and wraps `<TaskList>` in a `HydrationBoundary`.
4. In the browser, `useTaskList()` calls `useInfiniteQuery` with the same input from
   `task-list.config.ts`, so the query key matches the prefetched one and the list renders with data
   on the first paint.

### Flow (b): loading the next pages

1. `TaskList` renders a footer `div` with a callback ref from `useInfiniteScroll` while
   `hasNextPage` is true.
2. When the sentinel comes within 200 px of the viewport (`rootMargin: "200px"`), the
   `IntersectionObserver` calls `fetchNextPage()`. The observer is disabled while a page is loading
   or after a page failed, and is re-created when it is enabled again, so a sentinel that is still
   visible after a short page triggers the next load right away.
3. React Query calls `task.list` with `{ limit: 10, cursor: nextCursor }` over HTTP (`httpBatchLink`,
   GET) and appends the page. When `nextCursor` is `null`, `hasNextPage` becomes false and the footer
   is removed.
4. A **Load more** button is always rendered next to the sentinel as a fallback (keyboard users,
   environments without `IntersectionObserver`). If a next page fails, the error is shown in the
   footer with **Retry**; the already loaded tasks stay visible.

### Flow (c): create and edit

1. `/tasks/new` renders an empty `TaskForm`. `/tasks/[id]/edit` loads the task on the server with
   `getServerCaller()` → `task.byId`; a `NOT_FOUND` error calls Next.js `notFound()` (renders
   `tasks/[id]/edit/not-found.tsx`), any other error goes to the error boundary.
2. On submit, `useTaskForm` validates the values with `createTaskSchema.safeParse` (the same schema the
   API uses). Invalid fields get their message and the first invalid field receives focus; nothing is
   sent.
3. Valid data is sent with `task.create` or `task.update` (POST). The submit button stays disabled and
   shows "Saving…" until the redirect.
4. On success, all `task.*` queries are invalidated and the router navigates to
   `/?notice=created` or `/?notice=updated`. The list page is rendered again on the server with fresh
   data.
5. On failure, server field errors (`data.fieldErrors`) are shown next to the fields; otherwise the
   message is shown above the buttons and the form is re-enabled.

### Flow (d): delete

1. Clicking **Delete** calls `useDeleteTask().deleteTask(task)`. The id is tracked in an in-flight
   set, so repeated clicks on the same item are ignored, while different items can be deleted at the
   same time (each click awaits its own `mutateAsync`).
2. While pending, the item has `aria-busy="true"`, is dimmed and its button shows "Deleting…".
3. On success, the task is removed from every cached page of `task.list` with `setQueriesData`
   (no refetch of all loaded pages) and `Task "<title>" deleted.` is shown.
4. On failure, the cache is not touched, the item stays and `Could not delete "<title>". <reason>` is
   shown.
5. If every loaded task is deleted but the server still has more (`hasNextPage`), the empty state is
   not shown; the "Load more" control remains so the remaining tasks can be loaded.

## API reference

All procedures are exposed at `/api/trpc/<procedure>` by the fetch adapter in
`src/app/api/trpc/[trpc]/route.ts`.

- **Queries** (`task.list`, `task.byId`) use `GET` with the input in the `input` query parameter.
- **Mutations** (`task.create`, `task.update`, `task.delete`) use `POST` with the input as the JSON
  body. A `GET` to a mutation returns `405 METHOD_NOT_SUPPORTED`.
- Because the transformer is **superjson**, inputs are wrapped as `{ "json": <input> }` and outputs
  come back as `{ "result": { "data": { "json": <output>, "meta": … } } }`. `meta` tells superjson
  which values to revive (for example `dataCriacao` as `Date`).
- The browser client uses `httpBatchLink`, so calls made in the same tick are batched into one
  request: `/api/trpc/task.list,task.byId?batch=1&input={"0":{"json":…},"1":{"json":…}}`, which
  returns an array of results. The examples below use the non-batched form, which the endpoint also
  accepts.

### `task.list` (query)

Returns one page of tasks, newest first (`dataCriacao` descending, `id` descending as tie-breaker).

| Input field | Type             | Rules                                                                             |
| ----------- | ---------------- | --------------------------------------------------------------------------------- |
| `limit`     | `number`         | Integer, 1 to 50 (`LIST_MAX_LIMIT`). Default `10`.                                |
| `cursor`    | `string \| null` | Optional. Value of `nextCursor` from the previous page, format `<epoch ms>:<id>`. |

The input object itself is required: send at least `{}`.

Output: `{ items: Task[]; nextCursor: string | null }`. `nextCursor` is `null` on the last page.

Errors: `BAD_REQUEST` (400) for an invalid `limit` ("Limit must be an integer.", "Limit must be at
least 1.", "Limit must be at most 50.") or a malformed `cursor` ("Invalid cursor.").

```bash
curl -G http://localhost:3000/api/trpc/task.list \
  --data-urlencode 'input={"json":{"limit":10}}'
```

```json
{
  "result": {
    "data": {
      "json": {
        "items": [
          {
            "id": "4273859b-e449-4495-98a4-2d528ea85cf5",
            "titulo": "Buy milk",
            "descricao": "2 liters",
            "dataCriacao": "2026-12-01T18:29:19.073Z"
          }
        ],
        "nextCursor": null
      },
      "meta": { "values": { "items.0.dataCriacao": ["Date"] }, "v": 1 }
    }
  }
}
```

Next page: `input={"json":{"limit":10,"cursor":"1796149759073:4273859b-e449-4495-98a4-2d528ea85cf5"}}`.

### `task.byId` (query)

| Input field | Type     | Rules                                         |
| ----------- | -------- | --------------------------------------------- |
| `id`        | `string` | Required, non-empty ("Task id is required."). |

Output: `Task`.

Errors: `NOT_FOUND` (404) `Task with id "<id>" was not found.`; `BAD_REQUEST` (400) for an empty id.

```bash
curl -G http://localhost:3000/api/trpc/task.byId \
  --data-urlencode 'input={"json":{"id":"4273859b-e449-4495-98a4-2d528ea85cf5"}}'
```

### `task.create` (mutation)

| Input field | Type     | Rules                                                                                     |
| ----------- | -------- | ----------------------------------------------------------------------------------------- |
| `titulo`    | `string` | Required. Trimmed; must not be empty after trimming; at most 120 characters.              |
| `descricao` | `string` | Optional. Trimmed; at most 1000 characters; empty or whitespace-only is stored as absent. |

Output: the created `Task`, with `id` (`crypto.randomUUID()`) and `dataCriacao` set by the server.

Errors: `BAD_REQUEST` (400) with `data.fieldErrors` (see [Validation](#validation-and-error-handling)).

```bash
curl -X POST http://localhost:3000/api/trpc/task.create \
  -H 'content-type: application/json' \
  -d '{"json":{"titulo":"Buy milk","descricao":"2 liters"}}'
```

```json
{
  "result": {
    "data": {
      "json": {
        "id": "4273859b-e449-4495-98a4-2d528ea85cf5",
        "titulo": "Buy milk",
        "descricao": "2 liters",
        "dataCriacao": "2026-12-01T18:29:19.073Z"
      },
      "meta": { "values": { "dataCriacao": ["Date"] }, "v": 1 }
    }
  }
}
```

### `task.update` (mutation)

Input: `{ id, titulo, descricao? }`, with the same rules as `task.byId` and `task.create`. It
**replaces** `titulo` and `descricao`: omitting `descricao` (or sending blanks) removes the
description. `id` and `dataCriacao` never change.

Output: the updated `Task`.

Errors: `NOT_FOUND` (404) `Task with id "<id>" was not found.`; `BAD_REQUEST` (400) for invalid input.

```bash
curl -X POST http://localhost:3000/api/trpc/task.update \
  -H 'content-type: application/json' \
  -d '{"json":{"id":"4273859b-e449-4495-98a4-2d528ea85cf5","titulo":"Buy oat milk"}}'
```

### `task.delete` (mutation)

Input: `{ id }`. Output: `{ id }` of the deleted task.

Errors: `NOT_FOUND` (404) `Task with id "<id>" was not found.`; `BAD_REQUEST` (400) for an empty id.

```bash
curl -X POST http://localhost:3000/api/trpc/task.delete \
  -H 'content-type: application/json' \
  -d '{"json":{"id":"4273859b-e449-4495-98a4-2d528ea85cf5"}}'
```

### Error response format

```json
{
  "error": {
    "json": {
      "message": "Title is required.",
      "code": -32600,
      "data": {
        "code": "BAD_REQUEST",
        "httpStatus": 400,
        "path": "task.create",
        "fieldErrors": { "titulo": ["Title is required."] },
        "stack": "…"
      }
    }
  }
}
```

| tRPC code               | HTTP | JSON-RPC code | When                                                               |
| ----------------------- | ---- | ------------- | ------------------------------------------------------------------ |
| `BAD_REQUEST`           | 400  | -32600        | Input fails the Zod schema.                                        |
| `NOT_FOUND`             | 404  | -32004        | Unknown task id (`byId`, `update`, `delete`) or unknown procedure. |
| `METHOD_NOT_SUPPORTED`  | 405  | -32005        | `GET` to a mutation.                                               |
| `INTERNAL_SERVER_ERROR` | 500  | -32603        | Unexpected error; also logged on the server by the route handler.  |

`data.fieldErrors` is the Zod `flattenError(...).fieldErrors` object for validation errors (an empty
object when the whole input is invalid, e.g. a missing input) and `null` for non-validation errors.
`data.stack` is included by tRPC only when `NODE_ENV` is not `production`.

## Data model

```ts
interface Task {
  id: string; // crypto.randomUUID(), generated by the server
  titulo: string; // title: required, trimmed, 1..120 characters
  descricao?: string; // description: optional, trimmed, up to 1000 characters
  dataCriacao: Date; // creation date, set by the server, never changes
}
```

| Rule                   | Value / behavior                                                                 |
| ---------------------- | -------------------------------------------------------------------------------- |
| Title required         | Missing, empty or whitespace-only → "Title is required."                         |
| Title max length       | 120 (`TITLE_MAX_LENGTH`) → "Title must be at most 120 characters."               |
| Description max length | 1000 (`DESCRIPTION_MAX_LENGTH`) → "Description must be at most 1000 characters." |
| Trimming               | Title and description are trimmed before validation and storage.                 |
| Empty description      | Stored as `undefined` (no empty strings in the store).                           |
| Page size              | Default 10 (`TASK_LIST_INPUT` in the UI), maximum 50 (`LIST_MAX_LIMIT`).         |
| Ordering               | `dataCriacao` descending, then `id` descending.                                  |

**Why the field names are in Portuguese.** `titulo`, `descricao` and `dataCriacao` are the names given
by the challenge's data contract, so they are kept as-is in the model, the API and the form field
`name`/`id` attributes. Everything else (code, UI text, messages) is in English.

## Validation and error handling

- **One schema, two places.** `src/server/tasks/task.schema.ts` defines `createTaskSchema`,
  `updateTaskSchema`, `taskIdSchema` and `listTasksSchema`. The router uses them as procedure inputs;
  `useTaskForm` runs `createTaskSchema.safeParse` before sending. Client and server rules cannot
  drift apart, and the server still validates every request (client validation is only for UX).
- **Readable server errors.** The `errorFormatter` in `src/server/trpc.ts` detects a `ZodError` cause
  and replaces tRPC's default message (a JSON dump of the issues) with the issue messages joined by
  spaces. It also adds `data.fieldErrors` (`z.flattenError`), which the client maps back to the form
  fields with `getServerFieldErrors` (first message per field).
- **Domain errors.** The repository returns `null`/`false` for unknown ids; the router turns that into
  `NOT_FOUND` with `Task with id "<id>" was not found.`.
- **Client messages** (`src/features/tasks/error-message.ts`):
  - a `TRPCClientError` without `data` means no tRPC response was received (server down, offline) →
    "Could not reach the server. Please check your connection and try again.";
  - a `TRPCClientError` with a response → the server message;
  - other errors → their `message`, or "Something went wrong. Please try again.".
- **Where errors appear.**
  - List load failure: "Could not load tasks. <reason>" with **Retry** (`role="alert"`).
  - Next page failure: "Could not load more tasks. <reason>" with **Retry**, loaded tasks kept.
  - Delete failure: `Could not delete "<title>". <reason>` in the notice banner, item kept.
  - Form: field messages under each field; other errors above the buttons; form re-enabled.
- **Not found.** `/tasks/[id]/edit` renders "Task not found" for an unknown id; any other unknown
  route renders the global "Page not found".
- **Error boundary.** `src/app/error.tsx` catches unexpected render errors in route segments and offers
  **Try again** (`reset()`).
- **Server logging.** The route handler logs `INTERNAL_SERVER_ERROR`s with the procedure path; expected
  errors (validation, not found) are not logged.

## Rendering strategy: CSR, SSR and SSG

**The three strategies in short**

- **Client-side rendering (CSR):** the server sends a minimal HTML document and a JavaScript bundle;
  the browser downloads and runs it, fetches the data and builds the UI. Good for highly interactive
  screens behind a login where SEO does not matter (dashboards, back-office tools). Costs: a blank or
  spinner screen until the bundle and data arrive, weak SEO and link previews, slower on weak devices,
  and data fetching that starts late.
- **Server-side rendering (SSR):** for each request the server fetches the data and renders HTML, so
  the user sees content on the first paint; React then hydrates it to attach event handlers. Good for
  fresh or user-specific data that must be visible immediately (search results, product pages with live
  stock, feeds). Costs: server work and latency (TTFB) on every request, the need for caching to scale,
  and hydration mismatches when server and client render differently (dates and time zones are the
  classic case).
- **Static site generation (SSG):** HTML rendered once at build time and served as a file, usually from
  a CDN; Next.js can also regenerate it in the background (ISR). The fastest and cheapest option for
  content that is the same for everyone and changes rarely (docs, marketing pages). Costs: stale data
  until the next build or revalidation, and unsuitable for personalized or real-time data.

**How this project uses them** (confirmed by the `next build` route table):

| Route              | Strategy                                    | Reason                                                                                                                                                                                                                 |
| ------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                | SSR (`force-dynamic`) + CSR after hydration | Tasks change at runtime and must be visible on the first paint. SSG would freeze the list at build time (when the store is empty). Pure CSR would show a spinner first and start fetching only after the bundle loads. |
| next pages of `/`  | CSR (client fetch)                          | They depend on user interaction (scrolling). Rendering them on the server would mean a navigation per page; fetching on the client appends to the existing list and keeps scroll position and state.                   |
| `/tasks/[id]/edit` | SSR (`force-dynamic`)                       | The form needs the current task before it can render; loading it on the server avoids an empty form flashing and lets an unknown id return the "Task not found" page.                                                  |
| `/tasks/new`       | SSG (prerendered shell) + CSR               | It has no data, so Next.js prerenders it at build time; the form becomes interactive after hydration.                                                                                                                  |

Two details make the SSR + hydration combination work:

- **Same cache key on both sides.** `TASK_LIST_INPUT` and `getNextTaskPageParam` live in
  `task-list.config.ts` and are used by the server prefetch and by the client hook.
- **No hydration mismatch on dates.** `formatTaskDate` uses `Intl.DateTimeFormat("en-US", { timeZone:
"UTC" })` and appends "UTC", so the server and the browser produce the same text regardless of the
  user's time zone. The machine-readable value is in `<time dateTime="…">`.

## Pagination

**Cursor instead of offset.** With offset pagination (`?page=2`), creating a task while the user is
scrolling shifts everything down and the next page repeats an item; deleting one shifts everything up
and an item is skipped. In this app both happen constantly (create redirects back to the list, delete
happens in place). A cursor says "continue after this position", so the next page is the same no matter
what changed before it. It also maps directly to a keyset query (`WHERE (created_at, id) < (?, ?)
ORDER BY created_at DESC, id DESC LIMIT ?`) when a database replaces the in-memory store, which stays
fast on large tables, unlike a large `OFFSET`.

**Cursor format.** `"<dataCriacao in epoch ms>:<id>"`, validated by `cursorSchema`
(a single check for the `/^(\d+):[\w-]+$/` shape and a safe-integer timestamp, so a bad cursor
produces one "Invalid cursor." message). It encodes a **position in the sort order**, not a
reference to a task, so:

- it stays valid if the task it came from is deleted (covered by
  `keeps the cursor valid when the last task of the previous page is deleted`);
- tasks created after the first page was loaded are newer, so they sort before the cursor and do not
  appear in or shift later pages (covered by
  `does not duplicate or skip tasks when a newer task is created between pages`); they show up when the
  list is refreshed, which happens after create because the list is invalidated;
- the `id` tie-breaker makes the order total, so two tasks with the same timestamp are never skipped or
  duplicated.

The repository fetches `limit` items and returns `nextCursor` only when more items remain, so the last
page returns `nextCursor: null` and the client never makes an extra empty request.

**Infinite scroll.** Described in [Flow (b)](#flow-b-loading-the-next-pages): an
`IntersectionObserver` on a sentinel with a 200 px margin, plus a "Load more" button for keyboard
users and as a fallback, plus a retryable error state for failed pages.

## State management and caching

- **Server state lives in React Query.** There is no global client store; tasks are only in the React
  Query cache, keyed by tRPC (`trpc.task.list.pathKey()`, `trpc.task.pathKey()`). Local UI state
  (form values, field errors, notice, pending deletes) is component/hook state.
- **`staleTime: 30_000`** (`src/trpc/query-client.ts`) prevents the browser from refetching the list
  right after hydrating data the server just fetched.
- **One `QueryClient` per request on the server.** `getQueryClient` in `src/trpc/server.tsx` is wrapped
  in React's `cache()`, and `client.tsx` creates a new client on every server render, so data never
  leaks between users or requests. In the browser a single client is reused.
- **Dehydration** uses superjson to keep `Date` values and also includes pending queries, so a
  prefetch that is not awaited could still be streamed.
- **After delete: update the cache in place.** `setQueriesData` removes the item from every loaded
  page. Invalidating would refetch all loaded pages (possibly several requests) just to drop one item
  the client already knows was deleted.
- **After create/update: invalidate.** The result must appear at the right position (newest first),
  with server-generated fields, and the user is navigated back to the list anyway. Invalidating every
  `task.*` query and letting the list render again from the server is simpler and always correct;
  inserting into cached pages would have to replicate the server ordering.

## Backend approaches and why tRPC

**Common ways to implement a web backend**

- **REST:** resources and HTTP verbs, usually JSON. Simple, cacheable by HTTP and CDNs,
  language-agnostic, with mature tooling (OpenAPI).
- **GraphQL:** one endpoint and a typed schema; the client selects the fields it needs. Useful for many
  clients with different data needs, at the cost of complexity (caching, N+1 queries, query cost
  limits).
- **RPC:** the client calls server functions. gRPC (binary, typed, strong for service-to-service) and
  tRPC (TypeScript end-to-end types, no code generation).
- **Backend for Frontend (BFF):** a thin backend per frontend that aggregates internal services.
- **Serverless functions** (Lambda, Azure Functions, Next.js route handlers / server actions): pay per
  use and no servers to manage, but cold starts, execution limits and a stateless design.
- **Monolith vs microservices** is an orthogonal choice; a modular monolith is usually the right
  start.
- **Backend as a Service** (Firebase, Supabase) for simple domains and fast delivery.

**Why tRPC here.** Frontend and backend are one TypeScript codebase deployed together and owned by
one team. In that setting tRPC gives:

- **Typing across the boundary.** The client infers input and output types from `AppRouter`. Renaming
  `titulo` or changing the return of `task.list` breaks the frontend at compile time
  (`npm run typecheck`), with no generated client or OpenAPI spec to keep in sync.
- **Validation at the boundary.** Every procedure declares a Zod input; invalid input is rejected with
  `BAD_REQUEST` before reaching the repository, and the same schema validates the form.
- **Integration with React Query and server components.** Typed query options, infinite queries and
  query keys on the client; on the server, the options proxy and `createCaller` call procedures
  in-process (SSR without an HTTP round trip), and tests use the same mechanism (`localLink`,
  `createCaller`).

**Trade-offs and when I would not use it**

- **Coupling.** It assumes TypeScript on both sides and a shared router type. For a public API, mobile
  native or partner clients, or a backend in another language (.NET, Python), REST with OpenAPI (or
  gRPC between services) is the better contract.
- **Security is still the application's job.** Every procedure is a public HTTP endpoint; tRPC adds no
  authentication, authorization or rate limiting. Type safety is a compile-time guarantee only, which is
  why every input is validated at runtime with Zod. In this project all procedures are
  `publicProcedure` because there are no users (see limitations). Stack traces in error responses are
  only included outside production.
- **Scalability and operations.** Procedures are plain HTTP handlers and scale horizontally like any
  Node.js API. Queries are `GET` requests, so HTTP caching is possible, but batched URLs and the
  absence of per-resource URLs make CDN caching less natural than in REST. There is no contract
  separate from the code, so versioning needs discipline, and very large routers can slow down the
  TypeScript compiler and the editor.

## Testing

Vitest with Testing Library. Server tests run in the Node environment; component tests opt into jsdom
with a `// @vitest-environment jsdom` docblock. Run everything with:

```bash
npm test
```

Current suite: 5 files, 44 tests.

| File                                               | Covers                                                                                                                                                                                                                                                           |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/server/tasks/task.repository.test.ts`         | Create (UUID, trimming, injected clock), blank description stored as `undefined`, ordering with id tie-break, cursor pagination to the end, exact-size last page, cursor stability after delete and after create, update, delete, missing ids, defensive copies. |
| `src/server/tasks/task.router.test.ts`             | Full CRUD through `createCaller`, default page size, missing/empty/whitespace title, blank title on update, clearing the description, max lengths on create and update, invalid `limit`, malformed cursor, `NOT_FOUND` for `byId`/`update`/`delete`.             |
| `src/features/tasks/components/task-form.test.tsx` | Client validation blocks submit and focuses the field, create redirects to `/?notice=created`, server error shown and form re-enabled, edit pre-fills and saves, whitespace title rejected in edit mode.                                                         |
| `src/features/tasks/components/task-list.test.tsx` | Empty state, delete success notice, delete failure keeps the item, notice from the previous page, "Load more", pagination still available when all loaded tasks are deleted, next-page error with retry.                                                         |
| `src/features/tasks/error-message.test.ts`         | Network error message, server message, field error extraction, fallbacks.                                                                                                                                                                                        |

**Component tests use the real router.** `src/test/render-with-providers.tsx` builds a tRPC client
with `localLink`, which runs `appRouter` in the same process (no HTTP, no mocks of tRPC or React
Query), with superjson and a fresh in-memory repository per test. Tests can seed the repository,
change it behind the UI's back (to provoke `NOT_FOUND`), or wrap it to fail once (to test retry), and
then assert on what the user sees and on what was persisted. Only `next/navigation`'s `useRouter` is
mocked in the form tests. Server-side rendering itself (`app/page.tsx`) and real browser behavior
(the `IntersectionObserver`) are not covered by automated tests; see next steps.

## Accessibility

What the code implements:

- The form uses `<label htmlFor>` for each field; the required marker `*` is `aria-hidden`.
- Invalid fields get `aria-invalid="true"` and `aria-describedby` pointing to their error message;
  after a failed submit, focus moves to the first invalid field.
- The form uses `noValidate` so the app's own messages are shown, and `maxLength` attributes mirror
  the server limits.
- Success and error notices are rendered inside an always-mounted `role="status"` / `aria-live="polite"`
  region, so screen readers announce them. The form's server error container (`role="alert"`) is also
  always mounted.
- Loading messages ("Loading tasks…", "Loading more tasks…") are `aria-live="polite"`; error states use
  `role="alert"`.
- The list has `aria-label="Tasks"`. Edit and Delete have accessible names that include the task
  title (`Edit <title>`, `Delete <title>`), so they are distinguishable out of context.
- An item being deleted and a form being submitted are marked with `aria-busy`.
- The "Load more" button makes pagination reachable without scrolling or a pointer.
- Visible focus style on `:focus-visible`, `lang="en"` on the document, and dates in `<time dateTime>`.

## Design decisions, limitations and next steps

### Decisions and trade-offs

- **In-memory repository behind an interface.** The challenge needs no database; a `Map` behind
  `TaskRepository` keeps the code focused while leaving a single replacement point. The instance is
  stored on `globalThis` so hot reloads in development do not wipe the data.
- **Repository injected through the tRPC context.** Tests get isolated instances without module mocks.
- **The repository returns copies.** Callers cannot mutate stored state by accident (tested).
- **Feature folder with components/hooks split.** Components are presentational; hooks hold behavior,
  which keeps components small and the behavior testable through the UI.
- **Cursor pagination** over offset, for stability under concurrent create/delete (see
  [Pagination](#pagination)).
- **Delete updates the cache, create/update invalidates** (see
  [State management](#state-management-and-caching)).
- **Delete has no confirmation dialog.** It acts immediately with clear feedback; a confirmation or an
  undo would be the next UX step.
- **Success notice via `?notice=` query flag**, read by the server page and removed from the URL on the
  client, instead of a global store.
- **Dates displayed in UTC** to avoid hydration mismatches; showing the user's local time would require
  formatting only after hydration.

### Limitations

- Data is lost whenever the server restarts.
- State lives in a single Node.js process. On serverless or multi-instance deployments each instance
  would have its own list; a shared database is required there.
- No authentication or authorization: every visitor sees and changes the same list.
- No rate limiting or request size limits beyond the field length validation.
- No end-to-end tests in a real browser.

### Next steps

- **Database behind `TaskRepository`** (for example PostgreSQL with Prisma or Drizzle), with an index on
  `(dataCriacao DESC, id DESC)` so `list` becomes a keyset query; only `task.repository.ts` and the
  context wiring change.
- **Authentication** (for example Auth.js) with a `protectedProcedure` middleware and tasks scoped per
  user.
- **Rate limiting** on the API route and request body size limits.
- **End-to-end tests** (Playwright) for SSR output, infinite scroll in a real browser and the full
  create/edit/delete flow.
- **Optimistic updates** for edit and delete, and a confirmation or undo for delete.
- **Observability:** structured logging and error tracking for `INTERNAL_SERVER_ERROR`s.
- **CI pipeline** running `lint`, `typecheck`, `format:check`, `test` and `build`.
