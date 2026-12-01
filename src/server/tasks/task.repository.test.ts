import { describe, expect, it } from "vitest";
import { createTaskRepository } from "./task.repository";
import type { Task } from "./task.schema";

function makeTask(overrides: Partial<Task> & Pick<Task, "id">): Task {
  return { titulo: `Task ${overrides.id}`, dataCriacao: new Date(0), ...overrides };
}

// Five tasks, one minute apart: "task-5" is the newest.
const seed = Array.from({ length: 5 }, (_, index) =>
  makeTask({ id: `task-${index + 1}`, dataCriacao: new Date(Date.UTC(2026, 0, 1, 0, index)) }),
);

describe("taskRepository", () => {
  it("creates a task with a generated id, trimmed fields and a creation date", () => {
    const now = new Date("2026-03-10T12:00:00Z");
    const repository = createTaskRepository({ now: () => now });

    const task = repository.create({ titulo: "  Buy milk  ", descricao: "  2 liters " });

    expect(task.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(task).toMatchObject({ titulo: "Buy milk", descricao: "2 liters", dataCriacao: now });
    expect(repository.getById(task.id)).toEqual(task);
  });

  it("stores a blank description as undefined", () => {
    const task = createTaskRepository().create({ titulo: "Task", descricao: "   " });
    expect(task.descricao).toBeUndefined();
  });

  it("lists tasks newest first, breaking ties by id", () => {
    const sameTime = new Date("2026-01-02T00:00:00Z");
    const repository = createTaskRepository({
      seed: [
        ...seed,
        makeTask({ id: "a", dataCriacao: sameTime }),
        makeTask({ id: "b", dataCriacao: sameTime }),
      ],
    });

    const { items } = repository.list({ limit: 50 });

    expect(items.map((task) => task.id)).toEqual([
      "b",
      "a",
      "task-5",
      "task-4",
      "task-3",
      "task-2",
      "task-1",
    ]);
  });

  it("paginates with a cursor until nextCursor is null", () => {
    const repository = createTaskRepository({ seed });

    const first = repository.list({ limit: 2 });
    expect(first.items.map((task) => task.id)).toEqual(["task-5", "task-4"]);
    expect(first.nextCursor).toEqual(expect.any(String));

    const second = repository.list({ limit: 2, cursor: first.nextCursor });
    expect(second.items.map((task) => task.id)).toEqual(["task-3", "task-2"]);

    const last = repository.list({ limit: 2, cursor: second.nextCursor });
    expect(last.items.map((task) => task.id)).toEqual(["task-1"]);
    expect(last.nextCursor).toBeNull();
  });

  it("returns a null cursor when the page holds exactly the remaining tasks", () => {
    const page = createTaskRepository({ seed }).list({ limit: 5 });
    expect(page.items).toHaveLength(5);
    expect(page.nextCursor).toBeNull();
  });

  it("keeps the cursor valid when the last task of the previous page is deleted", () => {
    const repository = createTaskRepository({ seed });
    const first = repository.list({ limit: 2 });

    repository.delete("task-4");

    const second = repository.list({ limit: 2, cursor: first.nextCursor });
    expect(second.items.map((task) => task.id)).toEqual(["task-3", "task-2"]);
  });

  it("does not duplicate or skip tasks when a newer task is created between pages", () => {
    const repository = createTaskRepository({
      seed,
      now: () => new Date(Date.UTC(2026, 0, 2)),
    });
    const first = repository.list({ limit: 2 });

    repository.create({ titulo: "Brand new task" });

    const second = repository.list({ limit: 2, cursor: first.nextCursor });
    expect(second.items.map((task) => task.id)).toEqual(["task-3", "task-2"]);
  });

  it("returns an empty page when there are no tasks", () => {
    expect(createTaskRepository().list({ limit: 10 })).toEqual({ items: [], nextCursor: null });
  });

  it("updates title and description but keeps id and creation date", () => {
    const repository = createTaskRepository({ seed });

    const updated = repository.update("task-1", { titulo: " New title ", descricao: undefined });

    expect(updated).toEqual({ ...seed[0], titulo: "New title", descricao: undefined });
    expect(repository.getById("task-1")).toEqual(updated);
  });

  it("deletes a task", () => {
    const repository = createTaskRepository({ seed });

    expect(repository.delete("task-1")).toBe(true);
    expect(repository.getById("task-1")).toBeNull();
    expect(repository.list({ limit: 50 }).items).toHaveLength(4);
  });

  it("reports missing tasks without throwing", () => {
    const repository = createTaskRepository();

    expect(repository.getById("missing")).toBeNull();
    expect(repository.update("missing", { titulo: "Title" })).toBeNull();
    expect(repository.delete("missing")).toBe(false);
  });

  it("returns copies so callers cannot mutate the store", () => {
    const repository = createTaskRepository({ seed });

    repository.getById("task-1")!.titulo = "Mutated";

    expect(repository.getById("task-1")?.titulo).toBe("Task task-1");
  });
});
