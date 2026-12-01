import "server-only";

import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { cache, type ReactNode } from "react";
import { appRouter, createCaller } from "@/server/root";
import { createTRPCContext } from "@/server/trpc";
import { makeQueryClient } from "./query-client";

// cache() scopes the QueryClient to a single server request.
export const getQueryClient = cache(makeQueryClient);

// Server components call the router directly, without an HTTP round trip.
export const trpc = createTRPCOptionsProxy({
  ctx: createTRPCContext,
  router: appRouter,
  queryClient: getQueryClient,
});

export const getServerCaller = cache(async () => createCaller(await createTRPCContext()));

export function HydrateClient({ children }: { children: ReactNode }) {
  return <HydrationBoundary state={dehydrate(getQueryClient())}>{children}</HydrationBoundary>;
}
