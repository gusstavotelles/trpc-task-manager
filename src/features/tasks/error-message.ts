import { TRPCClientError } from "@trpc/client";
import type { AppRouter } from "@/server/root";

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

function isAppError(error: unknown): error is TRPCClientError<AppRouter> {
  return error instanceof TRPCClientError;
}

export function getErrorMessage(error: unknown): string {
  if (isAppError(error)) {
    // Without `data` the request never got a tRPC response (offline, server down...).
    if (!error.data)
      return "Could not reach the server. Please check your connection and try again.";
    return error.message || FALLBACK_MESSAGE;
  }
  return error instanceof Error && error.message ? error.message : FALLBACK_MESSAGE;
}

export function getServerFieldErrors(error: unknown): Record<string, string | undefined> {
  if (!isAppError(error) || !error.data?.fieldErrors) return {};
  return Object.fromEntries(
    Object.entries(error.data.fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
  );
}
