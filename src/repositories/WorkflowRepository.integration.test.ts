import "reflect-metadata";
import { DataSource } from "typeorm";
import { WorkflowRepository } from "./WorkflowRepository";
import { TaskRepository } from "./TaskRepository";
import { Task as TaskEntity } from "./db/Task";
import { Workflow as WorkflowEntity } from "./db/Workflow";
import { Result as ResultEntity } from "./db/Result";

describe("WorkflowRepository integration", () => {
  let dataSource: DataSource;
  let workflowRepository: WorkflowRepository;
  let taskRepository: TaskRepository;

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
    workflowRepository = new WorkflowRepository(dataSource);
    taskRepository = new TaskRepository(dataSource);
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

  it("creates a workflow and persists initial values", async () => {
    const workflow = await workflowRepository.create("client-1", "initial");

    expect(workflow.workflowId).toBeDefined();
    expect(workflow.clientId).toBe("client-1");
    expect(workflow.status).toBe("initial");
  });

  it("finds workflow by id with tasks", async () => {
    const workflow = await workflowRepository.create("client-1", "initial");
    await taskRepository.create({
      clientId: "client-1",
      geoJson: "{}",
      status: "queued",
      taskType: "polygonArea",
      stepNumber: 1,
      workflowId: workflow.workflowId,
      dependencyTaskId: null,
    });

    const foundWorkflow = await workflowRepository.findByIdWithTasks(
      workflow.workflowId,
    );

    expect(foundWorkflow).not.toBeNull();
    expect(foundWorkflow?.tasks).toHaveLength(1);
    expect(foundWorkflow?.tasks[0].workflowId).toBe(workflow.workflowId);
  });

  it("saves workflow updates and returns persisted workflow", async () => {
    const workflow = await workflowRepository.create("client-1", "initial");
    workflow.status = "completed";
    workflow.updateFinalResult('{"ok":true}');

    const savedWorkflow = await workflowRepository.save(workflow);

    expect(savedWorkflow.status).toBe("completed");
    expect(savedWorkflow.finalResult).toBe('{"ok":true}');
  });
});
