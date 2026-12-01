import { TRPCClientError } from "@trpc/client";
import { describe, expect, it } from "vitest";
import { getErrorMessage, getServerFieldErrors } from "./error-message";

describe("error-message", () => {
  it("returns a friendly network error when a tRPC error has no server payload", () => {
    const error = new TRPCClientError("fetch failed");

    expect(getErrorMessage(error)).toBe(
      "Could not reach the server. Please check your connection and try again.",
    );
  });

  it("returns the server message when a tRPC response is present", () => {
    const error = new TRPCClientError('Task with id "1" was not found.', {
      result: { error: { code: -32004, message: 'Task with id "1" was not found.', data: {} } },
    });

    expect(getErrorMessage(error)).toBe('Task with id "1" was not found.');
  });

  it("extracts the first validation error per field from tRPC fieldErrors", () => {
    const error = new TRPCClientError("Title is required.", {
      result: {
        error: {
          code: -32600,
          message: "Title is required.",
          data: { fieldErrors: { titulo: ["Title is required.", "Too short"], descricao: [] } },
        },
      },
    });

    expect(getServerFieldErrors(error)).toEqual({
      titulo: "Title is required.",
      descricao: undefined,
    });
  });

  it("falls back for unknown error values", () => {
    expect(getErrorMessage(new Error("Boom"))).toBe("Boom");
    expect(getErrorMessage("unexpected")).toBe("Something went wrong. Please try again.");
    expect(getServerFieldErrors(new Error("Boom"))).toEqual({});
  });
});
