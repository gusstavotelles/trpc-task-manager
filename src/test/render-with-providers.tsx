import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, localLink } from "@trpc/client";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import superjson from "superjson";
import { appRouter, type AppRouter } from "@/server/root";
import { createTaskRepository, type TaskRepository } from "@/server/tasks/task.repository";
import { TRPCProvider } from "@/trpc/client";

// Renders with the real router running in-process (no HTTP, no mocks of tRPC itself),
// backed by an isolated in-memory repository.
export function renderWithProviders(
  ui: ReactElement,
  { repository = createTaskRepository() }: { repository?: TaskRepository } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const trpcClient = createTRPCClient<AppRouter>({
    links: [
      localLink({
        router: appRouter,
        createContext: async () => ({ taskRepository: repository }),
        transformer: superjson,
      }),
    ],
  });

  const user = userEvent.setup();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {ui}
      </TRPCProvider>
    </QueryClientProvider>,
  );

  return { ...result, user, repository, queryClient };
}
