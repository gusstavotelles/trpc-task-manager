import Link from "next/link";

export default function NotFound() {
  return (
    <div className="state card">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link href="/" className="button">
        Back to tasks
      </Link>
    </div>
  );
}
