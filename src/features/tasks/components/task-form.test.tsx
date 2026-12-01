// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTaskRepository } from "@/server/tasks/task.repository";
import { renderWithProviders } from "@/test/render-with-providers";
import { TaskForm } from "./task-form";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  push.mockReset();
});

describe("TaskForm", () => {
  it("does not submit an empty title and shows a validation error", async () => {
    const { user, repository } = renderWithProviders(<TaskForm />);

    await user.type(screen.getByLabelText(/title/i), "   ");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    expect(await screen.findByText("Title is required.")).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/title/i)).toHaveFocus();
    expect(repository.list({ limit: 10 }).items).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
  });

  it("creates a task and goes back to the list with a success flag", async () => {
    const { user, repository } = renderWithProviders(<TaskForm />);

    await user.type(screen.getByLabelText(/title/i), "Buy groceries");
    await user.type(screen.getByLabelText(/description/i), "Milk and eggs");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/?notice=created"));
    expect(repository.list({ limit: 10 }).items).toMatchObject([
      { titulo: "Buy groceries", descricao: "Milk and eggs" },
    ]);
  });

  it("shows the server error and re-enables the form when saving fails", async () => {
    // The task only exists on the client, so the server answers NOT_FOUND.
    const ghost = { id: "ghost", titulo: "Ghost", dataCriacao: new Date() };
    const { user } = renderWithProviders(<TaskForm task={ghost} />);

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText('Task with id "ghost" was not found.')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("pre-fills the fields in edit mode and saves the changes", async () => {
    const repository = createTaskRepository();
    const task = repository.create({ titulo: "Old title", descricao: "Old description" });
    const { user } = renderWithProviders(<TaskForm task={task} />, { repository });

    const title = screen.getByLabelText(/title/i);
    expect(title).toHaveValue("Old title");
    expect(screen.getByLabelText(/description/i)).toHaveValue("Old description");

    await user.clear(title);
    await user.type(title, "New title");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/?notice=updated"));
    expect(repository.getById(task.id)).toMatchObject({
      titulo: "New title",
      descricao: "Old description",
    });
  });

  it("rejects a whitespace-only title in edit mode without updating the task", async () => {
    const repository = createTaskRepository();
    const task = repository.create({ titulo: "Original title" });
    const { user } = renderWithProviders(<TaskForm task={task} />, { repository });

    const title = screen.getByLabelText(/title/i);
    await user.clear(title);
    await user.type(title, "   ");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Title is required.")).toBeInTheDocument();
    expect(title).toHaveFocus();
    expect(repository.getById(task.id)?.titulo).toBe("Original title");
    expect(push).not.toHaveBeenCalled();
  });
});
