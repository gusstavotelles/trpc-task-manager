// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createTaskRepository, type TaskRepository } from "@/server/tasks/task.repository";
import { renderWithProviders } from "@/test/render-with-providers";
import { TaskList } from "./task-list";

function repositoryWith(...titles: string[]) {
  const repository = createTaskRepository();
  const tasks = titles.map((titulo) => repository.create({ titulo }));
  return { repository, tasks };
}

function sequentialRepository(count: number) {
  let minute = 0;
  const repository = createTaskRepository({
    now: () => new Date(Date.UTC(2026, 0, 1, 0, minute++)),
  });
  const tasks = Array.from({ length: count }, (_, index) =>
    repository.create({ titulo: `Task ${index + 1}` }),
  );
  return { repository, tasks };
}

describe("TaskList", () => {
  it("shows the empty state when there are no tasks", async () => {
    renderWithProviders(<TaskList />);

    expect(await screen.findByText("No tasks yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create your first task" })).toHaveAttribute(
      "href",
      "/tasks/new",
    );
  });

  it("deletes a task from the list and shows a success message", async () => {
    const { repository } = repositoryWith("Keep me", "Remove me");
    const { user } = renderWithProviders(<TaskList />, { repository });

    await user.click(await screen.findByRole("button", { name: "Delete Remove me" }));

    expect(await screen.findByRole("status")).toHaveTextContent('Task "Remove me" deleted.');
    const list = screen.getByRole("list", { name: "Tasks" });
    expect(within(list).queryByText("Remove me")).not.toBeInTheDocument();
    expect(within(list).getByText("Keep me")).toBeInTheDocument();
  });

  it("keeps the task and shows an error message when deleting fails", async () => {
    const { repository, tasks } = repositoryWith("Already gone");
    const { user } = renderWithProviders(<TaskList />, { repository });
    const deleteButton = await screen.findByRole("button", { name: "Delete Already gone" });

    // Removed behind the UI's back, so the server responds with NOT_FOUND.
    repository.delete(tasks[0].id);
    await user.click(deleteButton);

    expect(await screen.findByRole("status")).toHaveTextContent(
      /Could not delete "Already gone"\. Task with id ".+" was not found\./,
    );
    expect(screen.getByText("Already gone")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Already gone" })).toBeEnabled();
  });

  it("shows the success notice passed by the previous page", async () => {
    renderWithProviders(
      <TaskList initialNotice={{ kind: "success", message: "Task created successfully." }} />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Task created successfully.");
  });

  it("loads the next page when clicking Load more", async () => {
    const { repository } = sequentialRepository(12);
    const { user } = renderWithProviders(<TaskList />, { repository });

    const list = await screen.findByRole("list", { name: "Tasks" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(10);

    await user.click(screen.getByRole("button", { name: "Load more" }));

    await vi.waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(12));
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("keeps pagination available instead of showing empty state when all loaded tasks are deleted", async () => {
    const { repository } = sequentialRepository(11);
    const { user } = renderWithProviders(<TaskList />, { repository });

    await screen.findByRole("list", { name: "Tasks" });
    for (let index = 11; index >= 2; index--) {
      await user.click(screen.getByRole("button", { name: `Delete Task ${index}` }));
      await vi.waitFor(() =>
        expect(
          screen.queryByRole("button", { name: `Delete Task ${index}` }),
        ).not.toBeInTheDocument(),
      );
    }

    expect(screen.queryByText("No tasks yet.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Task 1")).toBeInTheDocument();
  });

  it("shows an error with retry when loading the next page fails", async () => {
    const { repository } = sequentialRepository(12);
    let failOnce = true;
    const flakyRepository: TaskRepository = {
      ...repository,
      list(input) {
        if (input.cursor && failOnce) {
          failOnce = false;
          throw new Error("Temporary failure.");
        }
        return repository.list(input);
      },
    };
    const { user } = renderWithProviders(<TaskList />, { repository: flakyRepository });

    await user.click(await screen.findByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not load more tasks\. Temporary failure\./,
    );
    expect(screen.queryByText(/Could not load tasks\./)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));

    const list = screen.getByRole("list", { name: "Tasks" });
    await vi.waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(12));
  });
});
