import { Task } from "./Task";

describe("Task entity", () => {
  it("returns true from isPending() when task is queued", () => {
    const task = new Task(
      "task-1",
      "client-1",
      "{}",
      "queued",
      "polygonArea",
      1,
      "workflow-1",
    );

    expect(task.isPending()).toBe(true);
  });

  it("returns true from hasFailed() when task is failed", () => {
    const task = new Task(
      "task-2",
      "client-1",
      "{}",
      "failed",
      "analysis",
      2,
      "workflow-1",
    );

    expect(task.hasFailed()).toBe(true);
  });

  it("updates status and progress through update()", () => {
    const task = new Task(
      "task-3",
      "client-1",
      "{}",
      "queued",
      "notification",
      3,
      "workflow-1",
    );

    task.update({ status: "in_progress", description: "running..." });

    expect(task.status).toBe("in_progress");
    expect(task.progress).toBe("running...");
  });
});
