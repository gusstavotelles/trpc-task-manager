"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { createTaskSchema, type Task } from "@/server/tasks/task.schema";
import { useTRPC } from "@/trpc/client";
import { getErrorMessage, getServerFieldErrors } from "../error-message";

interface FormValues {
  titulo: string;
  descricao: string;
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

function pickFieldErrors(errors: Record<string, string[] | string | undefined>): FieldErrors {
  const first = (value: string[] | string | undefined) => (Array.isArray(value) ? value[0] : value);
  return { titulo: first(errors.titulo), descricao: first(errors.descricao) };
}

export function useTaskForm(task?: Task) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const createTask = useMutation(trpc.task.create.mutationOptions());
  const updateTask = useMutation(trpc.task.update.mutationOptions());

  const [values, setValues] = useState<FormValues>({
    titulo: task?.titulo ?? "",
    descricao: task?.descricao ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  // Separate from the mutation state so the button stays disabled until the redirect happens.
  const [isSubmitting, setIsSubmitting] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  function focusFirstInvalid(errors: FieldErrors) {
    if (errors.titulo) titleRef.current?.focus();
    else if (errors.descricao) descriptionRef.current?.focus();
  }

  function setField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    // Same zod schema the server uses, so client and server validation can't drift apart.
    const parsed = createTaskSchema.safeParse(values);
    if (!parsed.success) {
      const errors = pickFieldErrors(z.flattenError(parsed.error).fieldErrors);
      setFieldErrors(errors);
      focusFirstInvalid(errors);
      return;
    }

    setServerError(null);
    setIsSubmitting(true);
    try {
      if (task) {
        await updateTask.mutateAsync({ id: task.id, ...parsed.data });
      } else {
        await createTask.mutateAsync(parsed.data);
      }
      await queryClient.invalidateQueries({ queryKey: trpc.task.pathKey() });
      router.push(`/?notice=${task ? "updated" : "created"}`);
    } catch (error) {
      const nextFieldErrors = pickFieldErrors(getServerFieldErrors(error));
      const hasFieldErrors = Boolean(nextFieldErrors.titulo || nextFieldErrors.descricao);
      setFieldErrors(nextFieldErrors);
      setServerError(hasFieldErrors ? null : getErrorMessage(error));
      if (hasFieldErrors) focusFirstInvalid(nextFieldErrors);
      setIsSubmitting(false);
    }
  }

  return {
    values,
    fieldErrors,
    serverError,
    isSubmitting,
    isEditing: Boolean(task),
    titleRef,
    descriptionRef,
    setField,
    handleSubmit,
  };
}
