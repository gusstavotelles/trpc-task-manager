"use client";

import { useEffect, useRef, useState } from "react";

interface InfiniteScrollOptions {
  enabled: boolean;
  onLoadMore: () => void;
  rootMargin?: string;
}

export function useInfiniteScroll<T extends Element>({
  enabled,
  onLoadMore,
  rootMargin = "200px",
}: InfiniteScrollOptions) {
  // Callback ref state ensures the observer attaches even when the sentinel mounts after `enabled` turns true.
  const [node, setNode] = useState<T | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return;

    // Re-created whenever `enabled` flips back to true, so a sentinel that is still visible
    // after a short page triggers the next load right away.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMoreRef.current();
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, enabled, rootMargin]);

  return setNode;
}
