import { Task } from "./Task";
import { Workflow } from "./Workflow";

describe("Workflow entity", () => {
  it("sets status to failed when any task has failed", () => {
    const workflow = new Workflow("w-1", "c-1", "in_progress", null, [
      new Task("t-1", "c-1", "{}", "completed", "polygonArea", 1, "w-1"),
      new Task("t-2", "c-1", "{}", "failed", "analysis", 2, "w-1"),
    ]);

    workflow.updateStatusFromTasks();

    expect(workflow.status).toBe("failed");
  });

  it("sets status to completed when all tasks are completed", () => {
    const workflow = new Workflow("w-1", "c-1", "in_progress", null, [
      new Task("t-1", "c-1", "{}", "completed", "polygonArea", 1, "w-1"),
      new Task("t-2", "c-1", "{}", "completed", "analysis", 2, "w-1"),
    ]);

    workflow.updateStatusFromTasks();

    expect(workflow.status).toBe("completed");
  });

  it("returns parsed final result when finished with json payload", () => {
    const workflow = new Workflow(
      "w-1",
      "c-1",
      "completed",
      JSON.stringify({ ok: true }),
      [],
    );

    expect(workflow.getFinalResult()).toEqual({ ok: true });
  });

  it("returns summary with computed fields", () => {
    const workflow = new Workflow("w-1", "c-1", "failed", null, [
      new Task("t-1", "c-1", "{}", "completed", "polygonArea", 1, "w-1"),
      new Task("t-2", "c-1", "{}", "failed", "analysis", 2, "w-1"),
    ]);

    expect(workflow.getSummary()).toEqual({
      workflowId: "w-1",
      status: "failed",
      completedTasks: 1,
      totalTasks: 2,
      result: null,
      error: "Workflow execution failed",
    });
  });
});
