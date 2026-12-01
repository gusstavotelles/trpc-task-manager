import { buildSeedTasks } from "./task.seed";
import type { ListTasksInput, Task, TaskInput, TaskPage } from "./task.schema";

export interface TaskRepository {
  list(input: ListTasksInput): TaskPage;
  getById(id: string): Task | null;
  create(input: TaskInput): Task;
  update(id: string, input: TaskInput): Task | null;
  delete(id: string): boolean;
}

interface RepositoryOptions {
  seed?: Task[];
  now?: () => Date;
}

interface Position {
  time: number;
  id: string;
}

const toPosition = (task: Task): Position => ({ time: task.dataCriacao.getTime(), id: task.id });

// Newest first; the id breaks ties so the order (and therefore the cursor) is deterministic.
function comparePositions(a: Position, b: Position): number {
  if (a.time !== b.time) return b.time - a.time;
  if (a.id === b.id) return 0;
  return a.id < b.id ? 1 : -1;
}

const encodeCursor = (task: Task) => `${task.dataCriacao.getTime()}:${task.id}`;

function decodeCursor(cursor: string): Position {
  const separator = cursor.indexOf(":");
  return { time: Number(cursor.slice(0, separator)), id: cursor.slice(separator + 1) };
}

// Callers get copies so they can never mutate the stored state by accident.
const clone = (task: Task): Task => ({ ...task, dataCriacao: new Date(task.dataCriacao) });

const normalizeDescription = (value?: string) => value?.trim() || undefined;

export function createTaskRepository({
  seed = [],
  now = () => new Date(),
}: RepositoryOptions = {}): TaskRepository {
  const tasks = new Map<string, Task>(seed.map((task) => [task.id, clone(task)]));

  return {
    list({ cursor, limit }) {
      const after = cursor ? decodeCursor(cursor) : null;
      const candidates = after
        ? [...tasks.values()].filter((task) => comparePositions(toPosition(task), after) > 0)
        : [...tasks.values()];
      const remaining = candidates.sort((a, b) => comparePositions(toPosition(a), toPosition(b)));
      const items = remaining.slice(0, limit);
      const hasMore = remaining.length > limit;

      return {
        items: items.map(clone),
        nextCursor: hasMore ? encodeCursor(items[items.length - 1]) : null,
      };
    },

    getById(id) {
      const task = tasks.get(id);
      return task ? clone(task) : null;
    },

    create({ titulo, descricao }) {
      const task: Task = {
        id: crypto.randomUUID(),
        titulo: titulo.trim(),
        descricao: normalizeDescription(descricao),
        dataCriacao: new Date(now()),
      };
      tasks.set(task.id, task);
      return clone(task);
    },

    update(id, { titulo, descricao }) {
      const existing = tasks.get(id);
      if (!existing) return null;

      const updated: Task = {
        ...existing,
        titulo: titulo.trim(),
        descricao: normalizeDescription(descricao),
      };
      tasks.set(id, updated);
      return clone(updated);
    },

    delete(id) {
      return tasks.delete(id);
    },
  };
}

// Kept on globalThis so the data survives module reloads (HMR) during development.
const globalStore = globalThis as typeof globalThis & { taskRepository?: TaskRepository };

export const taskRepository: TaskRepository = (globalStore.taskRepository ??= createTaskRepository({
  seed: process.env.SEED_TASKS === "true" ? buildSeedTasks() : [],
}));
