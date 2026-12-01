"use client";

import Link from "next/link";
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH, type Task } from "@/server/tasks/task.schema";
import { useTaskForm } from "../hooks/use-task-form";

interface TaskFormProps {
  task?: Task;
}

export function TaskForm({ task }: TaskFormProps) {
  const {
    values,
    fieldErrors,
    serverError,
    isSubmitting,
    isEditing,
    titleRef,
    descriptionRef,
    setField,
    handleSubmit,
  } = useTaskForm(task);

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
      <div className="field">
        <label htmlFor="titulo">
          Title <span aria-hidden="true">*</span>
        </label>
        <input
          ref={titleRef}
          id="titulo"
          name="titulo"
          value={values.titulo}
          onChange={(event) => setField("titulo", event.target.value)}
          maxLength={TITLE_MAX_LENGTH}
          required
          aria-invalid={Boolean(fieldErrors.titulo)}
          aria-describedby={fieldErrors.titulo ? "titulo-error" : undefined}
        />
        {fieldErrors.titulo && (
          <p id="titulo-error" className="field__error">
            {fieldErrors.titulo}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor="descricao">Description (optional)</label>
        <textarea
          ref={descriptionRef}
          id="descricao"
          name="descricao"
          rows={5}
          value={values.descricao}
          onChange={(event) => setField("descricao", event.target.value)}
          maxLength={DESCRIPTION_MAX_LENGTH}
          aria-invalid={Boolean(fieldErrors.descricao)}
          aria-describedby={fieldErrors.descricao ? "descricao-error" : undefined}
        />
        {fieldErrors.descricao && (
          <p id="descricao-error" className="field__error">
            {fieldErrors.descricao}
          </p>
        )}
      </div>

      <div role="alert">{serverError && <p className="notice notice--error">{serverError}</p>}</div>

      <div className="form__actions">
        <Link href="/" className="button button--secondary">
          Cancel
        </Link>
        <button type="submit" className="button" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : isEditing ? "Save changes" : "Create task"}
        </button>
      </div>
    </form>
  );
}
