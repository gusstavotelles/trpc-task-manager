import Link from "next/link";
import { TaskList } from "@/features/tasks/components/task-list";
import {
  TASK_LIST_INPUT,
  getNextTaskPageParam,
  type Notice,
} from "@/features/tasks/task-list.config";
import { HydrateClient, getQueryClient, trpc } from "@/trpc/server";

// The data lives in server memory and changes at runtime, so this page must never be prerendered.
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  created: "Task created successfully.",
  updated: "Task updated successfully.",
};

interface HomePageProps {
  searchParams: Promise<{ notice?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { notice } = await searchParams;
  const noticeMessage = typeof notice === "string" ? NOTICES[notice] : undefined;
  const initialNotice: Notice | null = noticeMessage
    ? { kind: "success", message: noticeMessage }
    : null;

  // The first page is fetched here and handed to React Query through HydrateClient,
  // so the list renders with data on the first paint and the client only fetches next pages.
  await getQueryClient().prefetchInfiniteQuery(
    trpc.task.list.infiniteQueryOptions(TASK_LIST_INPUT, {
      getNextPageParam: getNextTaskPageParam,
    }),
  );

  return (
    <>
      <div className="page-header">
        <h1>Tasks</h1>
        <Link href="/tasks/new" className="button">
          New task
        </Link>
      </div>
      <HydrateClient>
        <TaskList initialNotice={initialNotice} />
      </HydrateClient>
    </>
  );
}
