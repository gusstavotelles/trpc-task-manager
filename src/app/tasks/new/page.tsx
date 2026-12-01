import type { Metadata } from "next";
import { TaskForm } from "@/features/tasks/components/task-form";

export const metadata: Metadata = { title: "New task" };

export default function NewTaskPage() {
  return (
    <>
      <div className="page-header">
        <h1>New task</h1>
      </div>
      <TaskForm />
    </>
  );
}
