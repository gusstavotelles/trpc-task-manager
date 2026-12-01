import { TRPCError } from "@trpc/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaskForm } from "@/features/tasks/components/task-form";
import { getServerCaller } from "@/trpc/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Edit task" };

interface EditTaskPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditTaskPage({ params }: EditTaskPageProps) {
  const { id } = await params;
  const caller = await getServerCaller();
  const task = await caller.task.byId({ id }).catch((error: unknown) => {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
    throw error;
  });

  return (
    <>
      <div className="page-header">
        <h1>Edit task</h1>
      </div>
      <TaskForm key={task.id} task={task} />
    </>
  );
}
