"use client";

import { useCallback, useEffect, useState } from "react";
import type { Notice } from "../task-list.config";

export function useNotice(initialNotice: Notice | null = null) {
  const [notice, setNotice] = useState<Notice | null>(initialNotice);
  const hasInitialNotice = initialNotice !== null;

  useEffect(() => {
    // Drop only the ?notice= flag from the URL so a page refresh doesn't show the message again.
    if (!hasInitialNotice) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("notice");
    window.history.replaceState(window.history.state, "", url);
  }, [hasInitialNotice]);

  const showNotice = useCallback((next: Notice) => setNotice(next), []);
  const clearNotice = useCallback(() => setNotice(null), []);

  return { notice, showNotice, clearNotice };
}
