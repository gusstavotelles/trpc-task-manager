import Link from "next/link";

export default function TaskNotFound() {
  return (
    <div className="state card">
      <h1>Task not found</h1>
      <p>The task you are looking for does not exist or has been deleted.</p>
      <Link href="/" className="button">
        Back to tasks
      </Link>
    </div>
  );
}
