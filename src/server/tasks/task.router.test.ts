import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it } from "vitest";
import { createCaller } from "../root";
import { createTaskRepository, type TaskRepository } from "./task.repository";
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH } from "./task.schema";

let repository: TaskRepository;
let caller: ReturnType<typeof createCaller>;

beforeEach(() => {
  repository = createTaskRepository();
  caller = createCaller({ taskRepository: repository });
});

async function expectTRPCError(
  promise: Promise<unknown>,
  code: TRPCError["code"],
  message?: RegExp,
) {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(TRPCError);
  expect((error as TRPCError).code).toBe(code);
  if (message) expect((error as TRPCError).message).toMatch(message);
}

describe("task router", () => {
  it("runs the full CRUD flow", async () => {
    const created = await caller.task.create({ titulo: "Write tests", descricao: "Router level" });
    expect(created).toMatchObject({ titulo: "Write tests", descricao: "Router level" });
    expect(created.dataCriacao).toBeInstanceOf(Date);

    expect(await caller.task.byId({ id: created.id })).toEqual(created);
    expect(await caller.task.list({ limit: 10 })).toEqual({ items: [created], nextCursor: null });

    const updated = await caller.task.update({ id: created.id, titulo: "Write more tests" });
    expect(updated).toEqual({ ...created, titulo: "Write more tests", descricao: undefined });

    expect(await caller.task.delete({ id: created.id })).toEqual({ id: created.id });
    expect((await caller.task.list({ limit: 10 })).items).toEqual([]);
  });

  it("uses a default page size when no limit is given", async () => {
    for (let index = 0; index < 12; index++) await caller.task.create({ titulo: `Task ${index}` });

    const page = await caller.task.list({});

    expect(page.items).toHaveLength(10);
    expect(page.nextCursor).not.toBeNull();
  });

  it.each([
    ["missing", {}],
    ["empty", { titulo: "" }],
    ["whitespace only", { titulo: "   " }],
  ])("rejects a %s title with BAD_REQUEST", async (_case, input) => {
    await expectTRPCError(
      caller.task.create(input as { titulo: string }),
      "BAD_REQUEST",
      /Title is required/,
    );
    expect(repository.list({ limit: 10 }).items).toHaveLength(0);
  });

  it("rejects a blank title on update with BAD_REQUEST", async () => {
    const task = await caller.task.create({ titulo: "Valid" });
    await expectTRPCError(caller.task.update({ id: task.id, titulo: " " }), "BAD_REQUEST");
    expect(repository.getById(task.id)?.titulo).toBe("Valid");
  });

  it("clears description when updated with whitespace only", async () => {
    const task = await caller.task.create({ titulo: "Valid", descricao: "Initial" });
    const updated = await caller.task.update({ id: task.id, titulo: "Valid", descricao: "   " });
    expect(updated.descricao).toBeUndefined();
  });

  it("enforces maximum title and description lengths on create and update", async () => {
    const maxTitle = "a".repeat(TITLE_MAX_LENGTH);
    const maxDescription = "b".repeat(DESCRIPTION_MAX_LENGTH);
    const created = await caller.task.create({ titulo: maxTitle, descricao: maxDescription });
    expect(created).toMatchObject({ titulo: maxTitle, descricao: maxDescription });

    await expectTRPCError(
      caller.task.create({ titulo: `${maxTitle}x` }),
      "BAD_REQUEST",
      /at most 120/,
    );
    await expectTRPCError(
      caller.task.create({ titulo: "Valid", descricao: `${maxDescription}x` }),
      "BAD_REQUEST",
      /at most 1000/,
    );
    await expectTRPCError(
      caller.task.update({ id: created.id, titulo: `${maxTitle}x` }),
      "BAD_REQUEST",
      /at most 120/,
    );
    await expectTRPCError(
      caller.task.update({ id: created.id, titulo: "Valid", descricao: `${maxDescription}x` }),
      "BAD_REQUEST",
      /at most 1000/,
    );
  });

  it.each([0, 51, 2.5])("rejects an invalid limit (%s) with BAD_REQUEST", async (limit) => {
    await expectTRPCError(caller.task.list({ limit }), "BAD_REQUEST", /Limit/);
  });

  it.each(["nope", `${"9".repeat(30)}:task-1`])(
    "rejects a malformed cursor (%s) with BAD_REQUEST",
    async (cursor) => {
      await expectTRPCError(caller.task.list({ limit: 5, cursor }), "BAD_REQUEST", /cursor/);
    },
  );

  it.each([
    ["byId", () => caller.task.byId({ id: "missing" })],
    ["update", () => caller.task.update({ id: "missing", titulo: "Title" })],
    ["delete", () => caller.task.delete({ id: "missing" })],
  ])("returns NOT_FOUND from %s for an unknown id", async (_name, call) => {
    await expectTRPCError(call(), "NOT_FOUND", /Task with id "missing" was not found/);
  });
});
