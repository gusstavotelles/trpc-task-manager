# tRPC Task Manager

A small task manager built with **Next.js 15 (App Router)**, **tRPC v11** and **TanStack Query v5**.
Tasks are kept in server memory (no database) and exposed through a type-safe tRPC API.

Features:

- List tasks (server-side rendered first page + infinite scroll)
- Create, edit and delete tasks
- Shared validation between client and server (zod)
- Clear loading, empty, success and error states, including retry

## Getting started

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev        # http://localhost:3000
```

Optional: copy `.env.example` to `.env.local` and set `SEED_TASKS=true` to start with 25 sample
tasks, which is handy to try the infinite scroll. By default the store starts empty.

| Command                | What it does                                |
| ---------------------- | ------------------------------------------- |
| `npm run dev`          | Starts the development server               |
| `npm run build`        | Creates a production build                  |
| `npm start`            | Serves the production build                 |
| `npm test`             | Runs the test suite (Vitest)                |
| `npm run lint`         | Lints the project (ESLint, Next.js config)  |
| `npm run typecheck`    | Type-checks the project (TypeScript strict) |
| `npm run format`       | Formats the code (Prettier)                 |
| `npm run format:check` | Checks formatting without writing           |

## Project structure

```
src/
├── app/                          # Routes (App Router)
│   ├── page.tsx                  # "/" task list (SSR prefetch + hydration)
│   ├── tasks/new/page.tsx        # "/tasks/new" create form
│   ├── tasks/[id]/edit/          # "/tasks/:id/edit" edit form + "Task not found" state
│   └── api/trpc/[trpc]/route.ts  # tRPC HTTP endpoint (fetch adapter)
├── server/
│   ├── trpc.ts                   # tRPC init, context, superjson, error formatter
│   ├── root.ts                   # App router + server-side caller
│   └── tasks/
│       ├── task.schema.ts        # Task model and zod schemas (shared with the client)
│       ├── task.repository.ts    # In-memory store
│       ├── task.router.ts        # list, byId, create, update, delete procedures
│       └── task.seed.ts          # Optional sample data
├── trpc/
│   ├── client.tsx                # React Query + tRPC provider for client components
│   ├── server.tsx                # Prefetch/hydration helpers for server components
│   └── query-client.ts           # Shared QueryClient factory
├── features/tasks/
│   ├── components/               # Presentational components (list, item, form, notice)
│   └── hooks/                    # State and logic (useTaskList, useTaskForm, useDeleteTask...)
└── test/                         # Test helpers
```

The layers have a single direction: components render, hooks own state and side effects, and all API
access goes through the tRPC client. The router only validates input and maps "not found" results to
errors; the repository knows nothing about tRPC.

## Data model

| Field         | Type     | Notes                                      |
| ------------- | -------- | ------------------------------------------ |
| `id`          | `string` | Generated with `crypto.randomUUID()`       |
| `titulo`      | `string` | Required, trimmed, up to 120 chars         |
| `descricao`   | `string` | Optional, trimmed, up to 1000 chars        |
| `dataCriacao` | `Date`   | Set by the server when the task is created |

## Key decisions

- **In-memory store.** A `Map` behind a small repository interface. The instance lives on
  `globalThis` so it survives hot reloads in development. Because the repository is injected through
  the tRPC context, tests run against isolated instances and swapping it for a database later only
  touches one file.
- **Why tRPC.** Client and server live in the same codebase, so tRPC gives end-to-end types with no
  code generation or duplicated DTOs. `superjson` is used as the transformer so `dataCriacao` arrives
  in the browser as a real `Date`.
- **SSR + hydration.** The list page is a server component that prefetches the first page through
  `createTRPCOptionsProxy` (calling the router directly, without HTTP) and passes the dehydrated cache
  to the client via `HydrationBoundary`. The list is visible on first paint, and the client takes over
  from the same cache for pagination and mutations. The page is `force-dynamic` because the data
  changes at runtime.
- **Cursor pagination.** `task.list` takes `{ cursor?, limit }` and returns `{ items, nextCursor }`,
  ordered by `dataCriacao` (newest first) with the `id` as tie-breaker. The cursor encodes a position
  in that order (`<timestamp>:<id>`) rather than a task, so it stays valid even when the task it came
  from is deleted. The client uses `useInfiniteQuery` and an `IntersectionObserver` sentinel, with a
  "Load more" button as fallback.
- **Shared validation with zod.** The same schemas validate the form on the client and the procedure
  input on the server. The error formatter turns zod issues into a readable message plus per-field
  errors, so server-side validation errors can be shown next to the right field.
- **Errors.** Updating, deleting or fetching an unknown id throws `NOT_FOUND`; invalid input
  (e.g. an empty or whitespace-only title, an out-of-range limit) results in `BAD_REQUEST`.
- **Mutations.** After creating or editing, task queries are invalidated and the user is redirected to
  the list with a success message. After deleting, the item is removed from the cached pages (no
  refetch of every loaded page); on failure the item stays and an error message is shown.
- **Dates.** Displayed with `Intl.DateTimeFormat` (`en-US`) in UTC, so server and client render the
  same text and there is no hydration mismatch.

## Testing

Vitest + Testing Library. Server tests run in Node; component tests run in jsdom against the real
router through tRPC's `localLink` (in-process, no HTTP and no API mocks).

- Repository: creation, ordering, cursor pagination (including concurrent creates and deletes), update, delete, missing ids
- Router (`createCaller`): CRUD, `BAD_REQUEST` and `NOT_FOUND` cases, length limits, invalid limit/cursor
- Form: client validation (create and edit), create, edit (pre-filled), server error display
- List & errors: empty state, delete success/failure, pagination ("Load more", empty loaded page, next-page retry), network/field error helpers

## Limitations

- Data is lost whenever the server restarts.
- The state lives in a single Node.js process. On serverless or multi-instance deployments each
  instance would have its own, different list of tasks; a real database would be needed there.
- No authentication: every visitor shares the same task list.
