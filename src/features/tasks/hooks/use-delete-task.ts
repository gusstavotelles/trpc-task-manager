"use client";

import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Task, TaskPage } from "@/server/tasks/task.schema";
import { useTRPC } from "@/trpc/client";
import { getErrorMessage } from "../error-message";

interface DeleteTaskCallbacks {
  onDeleted?: (task: Task) => void;
  onError?: (task: Task, message: string) => void;
}

export function useDeleteTask({ onDeleted, onError }: DeleteTaskCallbacks = {}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation(trpc.task.delete.mutationOptions());
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set());
  const inFlightRef = useRef(new Set<string>());
  const callbacksRef = useRef({ onDeleted, onError });

  useEffect(() => {
    callbacksRef.current = { onDeleted, onError };
  }, [onDeleted, onError]);

  const deleteTask = useCallback(
    async (task: Task) => {
      if (inFlightRef.current.has(task.id)) return;
      inFlightRef.current.add(task.id);
      setPendingIds((ids) => new Set(ids).add(task.id));
      // mutateAsync (instead of mutate callbacks) keeps the outcome of every click when
      // several deletes run at the same time.
      try {
        await mutateAsync({ id: task.id });
        // Removing the item from the cached pages avoids refetching every loaded page.
        queryClient.setQueriesData<InfiniteData<TaskPage>>(
          { queryKey: trpc.task.list.pathKey() },
          (data) =>
            data && {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.filter((item) => item.id !== task.id),
              })),
            },
        );
        callbacksRef.current.onDeleted?.(task);
      } catch (error) {
        callbacksRef.current.onError?.(task, getErrorMessage(error));
      } finally {
        inFlightRef.current.delete(task.id);
        setPendingIds((ids) => {
          const next = new Set(ids);
          next.delete(task.id);
          return next;
        });
      }
    },
    [mutateAsync, queryClient, trpc],
  );

  const isDeleting = useCallback((id: string) => pendingIds.has(id), [pendingIds]);

  return { deleteTask, isDeleting };
}
