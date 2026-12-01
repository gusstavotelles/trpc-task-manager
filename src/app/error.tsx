"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="state state--error card" role="alert">
      <h1>Something went wrong</h1>
      <p>An unexpected error occurred while loading this page.</p>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
