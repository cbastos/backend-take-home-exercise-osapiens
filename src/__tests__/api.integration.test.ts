import "reflect-metadata";
import request from "supertest";
import { createApp } from "../app";
import { AppDataSource } from "../data-source";
import { taskWorker } from "../workers/taskWorker";
import { Workflow } from "../models/Workflow";
import { Task } from "../models/Task";
import { Result } from "../models/Result";
import { WorkflowStatus } from "../workflows/WorkflowFactory";
import { TaskStatus } from "../workers/taskRunner";

const app = createApp();

jest.setTimeout(20000);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForWorkflowToFinish(workflowId: string, timeoutMs = 12000): Promise<Workflow> {
  const workflowRepository = AppDataSource.getRepository(Workflow);
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const workflow = await workflowRepository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });

    if (
      workflow &&
      (workflow.status === WorkflowStatus.Completed || workflow.status === WorkflowStatus.Failed)
    ) {
      return workflow;
    }

    await sleep(100);
  }

  throw new Error(`Timed out waiting for workflow ${workflowId} to finish`);
}

describe("API integration tests", () => {
  let keepWorkerRunning = true;
  let workerPromise: Promise<void>;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    workerPromise = taskWorker({
      pollIntervalMs: 50,
      shouldContinue: () => keepWorkerRunning,
    });
  });

  beforeEach(async () => {
    await AppDataSource.getRepository(Result).clear();
    await AppDataSource.getRepository(Task).clear();
    await AppDataSource.getRepository(Workflow).clear();
  });

  afterAll(async () => {
    keepWorkerRunning = false;
    await workerPromise;

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("GET / returns rendered README HTML", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.text).toContain("Backend Coding Challenge");
  });

  it("POST /analysis creates and completes a workflow with results", async () => {
    const response = await request(app).post("/analysis").send({
      clientId: "client-test-1",
      geoJson: {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [-63.624885020050996, -10.311050368263523],
              [-63.624885020050996, -10.367865108370523],
              [-63.61278302732815, -10.367865108370523],
              [-63.61278302732815, -10.311050368263523],
              [-63.624885020050996, -10.311050368263523],
            ],
          ],
        },
        properties: {},
      },
    });

    expect(response.status).toBe(202);
    expect(response.body.workflowId).toEqual(expect.any(String));

    const workflow = await waitForWorkflowToFinish(response.body.workflowId);
    expect(workflow.status).toBe(WorkflowStatus.Completed);
    expect(workflow.tasks).toHaveLength(2);
    expect(workflow.tasks.every((task) => task.status === TaskStatus.Completed)).toBe(true);

    const taskIds = workflow.tasks.map((task) => task.taskId);
    const results = await AppDataSource.getRepository(Result)
      .createQueryBuilder("result")
      .where("result.taskId IN (:...taskIds)", { taskIds })
      .getMany();

    expect(results).toHaveLength(2);
    expect(results.every((result) => result.data !== null)).toBe(true);
  });
});
