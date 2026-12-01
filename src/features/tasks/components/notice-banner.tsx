"use client";

import type { Notice } from "../task-list.config";

interface NoticeBannerProps {
  notice: Notice | null;
  onDismiss: () => void;
}

export function NoticeBanner({ notice, onDismiss }: NoticeBannerProps) {
  // The live region is always mounted so screen readers announce messages added to it.
  return (
    <div aria-live="polite" role="status" className="notice-region">
      {notice && (
        <p className={`notice notice--${notice.kind}`}>
          <span>{notice.message}</span>
          <button type="button" className="notice__dismiss" onClick={onDismiss}>
            Dismiss
          </button>
        </p>
      )}
    </div>
  );
}
