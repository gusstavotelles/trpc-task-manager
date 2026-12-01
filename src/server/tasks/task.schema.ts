import { z } from "zod";

export const TITLE_MAX_LENGTH = 120;
export const DESCRIPTION_MAX_LENGTH = 1000;
export const LIST_MAX_LIMIT = 50;

export interface Task {
  id: string;
  titulo: string;
  descricao?: string;
  dataCriacao: Date;
}

const titulo = z
  .string({ error: "Title is required." })
  .trim()
  .min(1, "Title is required.")
  .max(TITLE_MAX_LENGTH, `Title must be at most ${TITLE_MAX_LENGTH} characters.`);

// An empty description is stored as "no description" instead of an empty string.
const descricao = z
  .string()
  .trim()
  .max(DESCRIPTION_MAX_LENGTH, `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters.`)
  .optional()
  .transform((value) => value || undefined);

export const taskIdSchema = z.object({
  id: z.string().min(1, "Task id is required."),
});

export const createTaskSchema = z.object({ titulo, descricao });

export const updateTaskSchema = taskIdSchema.extend({ titulo, descricao });

// Opaque cursor "<dataCriacao in ms>:<id>": it points to a position in the sort order rather
// than to a task, so it stays valid even if that task is deleted between page requests.
export const cursorSchema = z
  .string()
  .regex(/^\d+:[\w-]+$/, "Invalid cursor.")
  .refine(
    (value) => Number.isSafeInteger(Number(value.slice(0, value.indexOf(":")))),
    "Invalid cursor.",
  );

export const listTasksSchema = z.object({
  cursor: cursorSchema.nullish(),
  limit: z
    .number()
    .int("Limit must be an integer.")
    .min(1, "Limit must be at least 1.")
    .max(LIST_MAX_LIMIT, `Limit must be at most ${LIST_MAX_LIMIT}.`)
    .default(10),
});

export type TaskInput = Pick<Task, "titulo" | "descricao">;
export type ListTasksInput = z.output<typeof listTasksSchema>;

export interface TaskPage {
  items: Task[];
  nextCursor: string | null;
}
