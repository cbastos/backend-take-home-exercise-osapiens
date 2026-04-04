import { Task } from "../entities";

const runMock = jest.fn();
const taskRunnerCtorMock = jest.fn(() => ({ run: runMock }));
const createTaskRepositoryMock = jest.fn();
const createWorkflowRepositoryMock = jest.fn(() => ({}));
const createResultRepositoryMock = jest.fn(() => ({}));

jest.mock("./taskRunner", () => ({
  TaskRunner: taskRunnerCtorMock,
  TaskStatus: {
    Completed: "completed",
    Failed: "failed",
  },
}));

jest.mock("../../repositories", () => ({
  createTaskRepository: createTaskRepositoryMock,
  createWorkflowRepository: createWorkflowRepositoryMock,
  createResultRepository: createResultRepositoryMock,
}));

describe("taskWorker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("runs next queued task when it has no dependency", async () => {
    const task = new Task(
      "task-1",
      "client-1",
      "{}",
      "queued",
      "analysis",
      1,
      "workflow-1",
    );
    const taskRepository = {
      findQueuedWithWorkflowOrdered: jest.fn().mockResolvedValue([task]),
      findById: jest.fn(),
    };
    createTaskRepositoryMock.mockReturnValue(taskRepository);

    let ticks = 0;
    const shouldContinue = () => ticks++ === 0;
    const { taskWorker } = await import("./taskWorker");

    await taskWorker({ shouldContinue, pollIntervalMs: 0 });

    expect(runMock).toHaveBeenCalledWith(task);
  });

  it("does not run task when dependency is still pending", async () => {
    const queuedTask = new Task(
      "task-2",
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
    const dependencyTask = new Task(
      "dep-1",
      "client-1",
      "{}",
      "in_progress",
      "polygonArea",
      1,
      "workflow-1",
    );
    const taskRepository = {
      findQueuedWithWorkflowOrdered: jest.fn().mockResolvedValue([queuedTask]),
      findById: jest.fn().mockResolvedValue(dependencyTask),
    };
    createTaskRepositoryMock.mockReturnValue(taskRepository);

    let ticks = 0;
    const shouldContinue = () => ticks++ === 0;
    const { taskWorker } = await import("./taskWorker");

    await taskWorker({ shouldContinue, pollIntervalMs: 0 });

    expect(runMock).not.toHaveBeenCalled();
  });
});
