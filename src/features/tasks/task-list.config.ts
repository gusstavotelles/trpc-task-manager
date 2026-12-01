import type { TaskPage } from "@/server/tasks/task.schema";

// Shared by the server prefetch and the client query so both resolve to the same cache key.
export const TASK_LIST_INPUT = { limit: 10 };

export const getNextTaskPageParam = (page: TaskPage) => page.nextCursor;

export type NoticeKind = "success" | "error";

export interface Notice {
  kind: NoticeKind;
  message: string;
}
