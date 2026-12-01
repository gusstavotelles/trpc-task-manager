// A fixed time zone keeps the server-rendered text identical to the client render (no hydration mismatch).
const formatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function formatTaskDate(date: Date): string {
  return `${formatter.format(date)} UTC`;
}
