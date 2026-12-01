"use client";

import Link from "next/link";
import { useDeleteTask } from "../hooks/use-delete-task";
import { useInfiniteScroll } from "../hooks/use-infinite-scroll";
import { useNotice } from "../hooks/use-notice";
import { useTaskList } from "../hooks/use-task-list";
import { getErrorMessage } from "../error-message";
import type { Notice } from "../task-list.config";
import { NoticeBanner } from "./notice-banner";
import { TaskItem } from "./task-item";

interface TaskListProps {
  initialNotice?: Notice | null;
}

export function TaskList({ initialNotice = null }: TaskListProps) {
  const { notice, showNotice, clearNotice } = useNotice(initialNotice);
  const list = useTaskList();
  const { deleteTask, isDeleting } = useDeleteTask({
    onDeleted: (task) => showNotice({ kind: "success", message: `Task "${task.titulo}" deleted.` }),
    onError: (task, message) =>
      showNotice({ kind: "error", message: `Could not delete "${task.titulo}". ${message}` }),
  });
  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError,
    onLoadMore: list.fetchNextPage,
  });

  return (
    <>
      <NoticeBanner notice={notice} onDismiss={clearNotice} />

      {list.status === "pending" && (
        <p className="state" aria-live="polite">
          Loading tasks…
        </p>
      )}

      {list.status === "error" && !list.isFetchNextPageError && (
        <div className="state state--error" role="alert">
          <p>Could not load tasks. {getErrorMessage(list.error)}</p>
          <button type="button" className="button" onClick={() => list.refetch()}>
            Retry
          </button>
        </div>
      )}

      {list.status === "success" &&
        list.tasks.length === 0 &&
        !list.hasNextPage &&
        !list.isFetchingNextPage &&
        !list.isFetchNextPageError && (
          <div className="state">
            <p>No tasks yet.</p>
            <Link href="/tasks/new" className="button">
              Create your first task
            </Link>
          </div>
        )}

      {list.tasks.length > 0 && (
        <ul className="task-list" aria-label="Tasks">
          {list.tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              isDeleting={isDeleting(task.id)}
              onDelete={deleteTask}
            />
          ))}
        </ul>
      )}

      {(list.hasNextPage || list.isFetchingNextPage || list.isFetchNextPageError) && (
        <div ref={sentinelRef} className="list-footer">
          {list.isFetchingNextPage && (
            <p className="state" aria-live="polite">
              Loading more tasks…
            </p>
          )}
          {list.isFetchNextPageError && (
            <div className="state state--error" role="alert">
              <p>Could not load more tasks. {getErrorMessage(list.error)}</p>
              <button type="button" className="button" onClick={() => list.fetchNextPage()}>
                Retry
              </button>
            </div>
          )}
          {/* Fallback for when the observer can't fire (e.g. keyboard-only users). */}
          {list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError && (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => list.fetchNextPage()}
            >
              Load more
            </button>
          )}
        </div>
      )}
    </>
  );
}
