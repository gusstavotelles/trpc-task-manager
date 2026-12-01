"use client";

import Link from "next/link";
import type { Task } from "@/server/tasks/task.schema";
import { formatTaskDate } from "../format-date";

interface TaskItemProps {
  task: Task;
  isDeleting: boolean;
  onDelete: (task: Task) => void;
}

export function TaskItem({ task, isDeleting, onDelete }: TaskItemProps) {
  return (
    <li className="task" aria-busy={isDeleting}>
      <div className="task__body">
        <h2 className="task__title">{task.titulo}</h2>
        {task.descricao && <p className="task__description">{task.descricao}</p>}
        <time className="task__date" dateTime={task.dataCriacao.toISOString()}>
          {formatTaskDate(task.dataCriacao)}
        </time>
      </div>
      <div className="task__actions">
        <Link
          href={`/tasks/${task.id}/edit`}
          className="button button--secondary"
          aria-label={`Edit ${task.titulo}`}
        >
          Edit
        </Link>
        <button
          type="button"
          className="button button--danger"
          onClick={() => onDelete(task)}
          disabled={isDeleting}
          aria-label={`Delete ${task.titulo}`}
        >
          {isDeleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </li>
  );
}
