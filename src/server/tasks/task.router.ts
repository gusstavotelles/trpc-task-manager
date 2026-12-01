import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../trpc";
import { createTaskSchema, listTasksSchema, taskIdSchema, updateTaskSchema } from "./task.schema";

function taskNotFound(id: string): never {
  throw new TRPCError({ code: "NOT_FOUND", message: `Task with id "${id}" was not found.` });
}

export const taskRouter = router({
  list: publicProcedure
    .input(listTasksSchema)
    .query(({ ctx, input }) => ctx.taskRepository.list(input)),

  byId: publicProcedure
    .input(taskIdSchema)
    .query(({ ctx, input }) => ctx.taskRepository.getById(input.id) ?? taskNotFound(input.id)),

  create: publicProcedure
    .input(createTaskSchema)
    .mutation(({ ctx, input }) => ctx.taskRepository.create(input)),

  update: publicProcedure.input(updateTaskSchema).mutation(({ ctx, input }) => {
    const { id, ...changes } = input;
    return ctx.taskRepository.update(id, changes) ?? taskNotFound(id);
  }),

  delete: publicProcedure.input(taskIdSchema).mutation(({ ctx, input }) => {
    if (!ctx.taskRepository.delete(input.id)) taskNotFound(input.id);
    return { id: input.id };
  }),
});
