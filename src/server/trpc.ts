import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import { ZodError, z } from "zod";
import { taskRepository, type TaskRepository } from "./tasks/task.repository";

export interface Context {
  taskRepository: TaskRepository;
}

// The repository is injected through the context so tests can use an isolated instance.
export async function createTRPCContext(): Promise<Context> {
  return { taskRepository };
}

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const zodError = error.cause instanceof ZodError ? error.cause : null;
    const fieldErrors: Record<string, string[] | undefined> | null = zodError
      ? z.flattenError(zodError).fieldErrors
      : null;

    return {
      ...shape,
      // Zod's default message is a JSON dump of the issues; join them into readable text instead.
      message: zodError ? zodError.issues.map((issue) => issue.message).join(" ") : shape.message,
      data: {
        ...shape.data,
        fieldErrors,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const createCallerFactory = t.createCallerFactory;
