import { Task } from "../entities";
import { TaskRunner, TaskStatus } from "./taskRunner";
import { getJobForTaskType } from "./jobs/JobFactory";

jest.mock("./jobs/JobFactory", () => ({
  getJobForTaskType: jest.fn(),
}));

describe("TaskRunner", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns early when dependency task is pending", async () => {
    const taskRepository = {
      findById: jest.fn().mockResolvedValue(
        new Task(
          "dep-1",
          "client-1",
          "{}",
          "queued",
          "polygonArea",
          1,
          "workflow-1",
        ),
      ),
      save: jest.fn(),
    };
    const workflowRepository = {
      findByIdWithTasks: jest.fn(),
      save: jest.fn(),
    };
    const resultRepository = {
      findByTaskId: jest.fn(),
      findByTaskIds: jest.fn(),
      create: jest.fn(),
    };
    const taskRunner = new TaskRunner(
      taskRepository as any,
      workflowRepository as any,
      resultRepository as any,
    );
    const task = new Task(
      "task-1",
      "client-1",
      "{}",
      "queued",
      "analysis",
      2,
      "workflow-1",
      null,
      null,
      "dep-1",
    );

    await taskRunner.run(task);

    expect(taskRepository.save).not.toHaveBeenCalled();
  });

  it("marks task as failed when dependency task has failed", async () => {
    const taskRepository = {
      findById: jest.fn().mockResolvedValue(
        new Task(
          "dep-1",
          "client-1",
          "{}",
          "failed",
          "polygonArea",
          1,
          "workflow-1",
        ),
      ),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const workflowRepository = {
      findByIdWithTasks: jest.fn().mockResolvedValue({
        workflowId: "workflow-1",
        status: "failed",
        tasks: [
          new Task(
            "task-1",
            "client-1",
            "{}",
            "failed",
            "analysis",
            2,
            "workflow-1",
          ),
        ],
        updateStatusFromTasks: jest.fn(),
        isFinished: jest.fn().mockReturnValue(true),
        updateFinalResult: jest.fn(),
      }),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const resultRepository = {
      findByTaskId: jest.fn(),
      findByTaskIds: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    };
    const taskRunner = new TaskRunner(
      taskRepository as any,
      workflowRepository as any,
      resultRepository as any,
    );
    const task = new Task(
      "task-1",
      "client-1",
      "{}",
      "queued",
      "analysis",
      2,
      "workflow-1",
      null,
      null,
      "dep-1",
    );

    await taskRunner.run(task);

    expect(task.status).toBe(TaskStatus.Failed);
    expect(task.progress).toBe("dependency task failed");
    expect(taskRepository.save).toHaveBeenCalledWith(task);
  });

  it("runs job and completes task when execution succeeds", async () => {
    const job = { run: jest.fn().mockResolvedValue({ ok: true }) };
    (getJobForTaskType as jest.Mock).mockReturnValue(job);

    const taskRepository = {
      findById: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const workflowRepository = {
      findByIdWithTasks: jest.fn().mockResolvedValue({
        workflowId: "workflow-1",
        status: "completed",
        tasks: [
          new Task(
            "task-1",
            "client-1",
            "{}",
            "completed",
            "analysis",
            1,
            "workflow-1",
          ),
        ],
        updateStatusFromTasks: jest.fn(),
        isFinished: jest.fn().mockReturnValue(true),
        updateFinalResult: jest.fn(),
      }),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const resultRepository = {
      findByTaskId: jest.fn(),
      findByTaskIds: jest
        .fn()
        .mockResolvedValue([{ taskId: "task-1", data: "{}" }]),
      create: jest.fn().mockResolvedValue({ resultId: "result-1" }),
    };
    const taskRunner = new TaskRunner(
      taskRepository as any,
      workflowRepository as any,
      resultRepository as any,
    );
    const task = new Task(
      "task-1",
      "client-1",
      "{}",
      "queued",
      "analysis",
      1,
      "workflow-1",
    );

    await taskRunner.run(task);

    expect(getJobForTaskType).toHaveBeenCalledWith("analysis", {
      taskRepository,
      resultRepository,
    });
    expect(job.run).toHaveBeenCalledWith(task, undefined);
    expect(task.status).toBe(TaskStatus.Completed);
    expect(task.resultId).toBe("result-1");
  });
});
