import type { Task } from "./task.schema";

const SAMPLE_TITLES = [
  "Plan sprint backlog",
  "Review pull requests",
  "Update project README",
  "Fix flaky integration test",
  "Write release notes",
  "Refactor settings page",
  "Prepare demo for stakeholders",
  "Clean up feature flags",
  "Upgrade dependencies",
  "Design onboarding flow",
];

// Fictional demo data, only loaded when SEED_TASKS=true.
export function buildSeedTasks(count = 25, now = Date.now()): Task[] {
  return Array.from({ length: count }, (_, index) => ({
    id: crypto.randomUUID(),
    titulo: `${SAMPLE_TITLES[index % SAMPLE_TITLES.length]} #${index + 1}`,
    descricao: index % 3 === 0 ? undefined : "Sample task created to demonstrate pagination.",
    dataCriacao: new Date(now - (count - index) * 60_000),
  }));
}
