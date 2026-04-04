import { WorkflowFactory, WorkflowStatus } from "./WorkflowFactory";
import { Task } from "./entities";

describe("WorkflowFactory", () => {
  it("creates tasks in sorted order and links dependencies", async () => {
    const workflowRepository = {
      create: jest.fn().mockResolvedValue({
        workflowId: "workflow-1",
        clientId: "client-1",
        status: WorkflowStatus.Initial,
      }),
    };

    const createdTasks: Task[] = [];
    const taskRepository = {
      create: jest.fn().mockImplementation(async (input) => {
        const task = new Task(
          `task-${input.stepNumber}`,
          input.clientId,
          input.geoJson,
          input.status,
          input.taskType,
          input.stepNumber,
          input.workflowId,
          null,
          null,
          input.dependencyTaskId ?? null,
        );
        createdTasks.push(task);
        return task;
      }),
    };

    const workflowDef = {
      name: "test",
      getSortedSteps: () => [
        { taskType: "polygonArea", stepNumber: 1 },
        { taskType: "analysis", stepNumber: 2, dependsOn: 1 },
      ],
    };

    const factory = new WorkflowFactory(
      workflowRepository as any,
      taskRepository as any,
    );

    await factory.createWorkflowFromTemplate(
      workflowDef as any,
      "client-1",
      '{"type":"Feature"}',
    );

    expect(taskRepository.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        stepNumber: 1,
        dependencyTaskId: null,
      }),
    );
    expect(taskRepository.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        stepNumber: 2,
        dependencyTaskId: "task-1",
      }),
    );
    expect(createdTasks).toHaveLength(2);
  });
});
