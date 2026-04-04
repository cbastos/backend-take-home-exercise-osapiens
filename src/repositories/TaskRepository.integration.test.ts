import "reflect-metadata";
import { DataSource } from "typeorm";
import { TaskRepository } from "./TaskRepository";
import { WorkflowRepository } from "./WorkflowRepository";
import { Task as TaskEntity } from "./db/Task";
import { Workflow as WorkflowEntity } from "./db/Workflow";
import { Result as ResultEntity } from "./db/Result";

describe("TaskRepository integration", () => {
  let dataSource: DataSource;
  let taskRepository: TaskRepository;
  let workflowRepository: WorkflowRepository;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: "sqlite",
      database: ":memory:",
      dropSchema: true,
      entities: [TaskEntity, WorkflowEntity, ResultEntity],
      synchronize: true,
      logging: false,
    });
    await dataSource.initialize();
    taskRepository = new TaskRepository(dataSource);
    workflowRepository = new WorkflowRepository(dataSource);
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    await dataSource.getRepository(ResultEntity).clear();
    await dataSource.getRepository(TaskEntity).clear();
    await dataSource.getRepository(WorkflowEntity).clear();
  });

  it("creates a task and finds it by id", async () => {
    const workflow = await workflowRepository.create("client-1", "initial");

    const createdTask = await taskRepository.create({
      clientId: "client-1",
      geoJson: '{"type":"Feature"}',
      status: "queued",
      taskType: "polygonArea",
      stepNumber: 1,
      workflowId: workflow.workflowId,
      dependencyTaskId: null,
    });
    const foundTask = await taskRepository.findById(createdTask.taskId);

    expect(foundTask).not.toBeNull();
    expect(foundTask?.taskId).toBe(createdTask.taskId);
    expect(foundTask?.workflowId).toBe(workflow.workflowId);
    expect(foundTask?.status).toBe("queued");
  });

  it("saves task updates and returns persisted values", async () => {
    const workflow = await workflowRepository.create("client-1", "initial");
    const createdTask = await taskRepository.create({
      clientId: "client-1",
      geoJson: '{"type":"Feature"}',
      status: "queued",
      taskType: "analysis",
      stepNumber: 1,
      workflowId: workflow.workflowId,
      dependencyTaskId: null,
    });

    createdTask.update({ status: "in_progress", description: "running..." });
    createdTask.resultId = "result-123";
    const savedTask = await taskRepository.save(createdTask);

    expect(savedTask.status).toBe("in_progress");
    expect(savedTask.progress).toBe("running...");
    expect(savedTask.resultId).toBe("result-123");
  });

  it("returns queued tasks ordered by step number", async () => {
    const workflow = await workflowRepository.create("client-1", "initial");
    await taskRepository.create({
      clientId: "client-1",
      geoJson: "{}",
      status: "queued",
      taskType: "analysis",
      stepNumber: 2,
      workflowId: workflow.workflowId,
      dependencyTaskId: null,
    });
    await taskRepository.create({
      clientId: "client-1",
      geoJson: "{}",
      status: "queued",
      taskType: "polygonArea",
      stepNumber: 1,
      workflowId: workflow.workflowId,
      dependencyTaskId: null,
    });
    await taskRepository.create({
      clientId: "client-1",
      geoJson: "{}",
      status: "completed",
      taskType: "notification",
      stepNumber: 3,
      workflowId: workflow.workflowId,
      dependencyTaskId: null,
    });

    const queuedTasks = await taskRepository.findQueuedWithWorkflowOrdered();

    expect(queuedTasks.map((task) => task.stepNumber)).toEqual([1, 2]);
  });
});
