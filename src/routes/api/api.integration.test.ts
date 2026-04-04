import "reflect-metadata";
import request from "supertest";
import { jest } from "@jest/globals";
import { createApp } from "../../routes";
import { AppDataSource } from "../../db/data-source";
import { taskWorker } from "../../workflows/workers/taskWorker";
import { Workflow } from "../../db/Workflow";
import { Task } from "../../db/Task";
import { Result } from "../../db/Result";
import { WorkflowStatus } from "../../workflows/WorkflowFactory";
import { TaskStatus } from "../../workflows/workers/taskRunner";

const app = createApp();

jest.setTimeout(60000);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForWorkflowToFinish(
  workflowId: string,
  timeoutMs = 12000,
): Promise<Workflow> {
  const workflowRepository = AppDataSource.getRepository(Workflow);
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const workflow = await workflowRepository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });

    if (
      workflow &&
      (workflow.status === WorkflowStatus.Completed ||
        workflow.status === WorkflowStatus.Failed)
    ) {
      return workflow;
    }

    await sleep(100);
  }

  throw new Error(`Timed out waiting for workflow ${workflowId} to finish`);
}

async function waitForTaskByTypeToFinish(
  workflowId: string,
  taskType: string,
  timeoutMs = 12000,
): Promise<Task> {
  const taskRepository = AppDataSource.getRepository(Task);
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const task = await taskRepository.findOne({
      where: { taskType, workflow: { workflowId } },
      relations: ["workflow"],
    });

    if (
      task &&
      (task.status === TaskStatus.Completed ||
        task.status === TaskStatus.Failed)
    ) {
      return task;
    }

    await sleep(100);
  }

  throw new Error(
    `Timed out waiting for task type ${taskType} in workflow ${workflowId} to finish`,
  );
}

describe("API integration tests", () => {
  let keepWorkerRunning = false;
  let workerPromise: Promise<void> | null = null;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
  });

  beforeEach(async () => {
    keepWorkerRunning = true;
    workerPromise = taskWorker({
      pollIntervalMs: 50,
      shouldContinue: () => keepWorkerRunning,
    });
  });

  afterEach(async () => {
    keepWorkerRunning = false;
    await workerPromise;
    workerPromise = null;

    await AppDataSource.getRepository(Result).clear();
    await AppDataSource.getRepository(Task).clear();
    await AppDataSource.getRepository(Workflow).clear();
  });

  afterAll(async () => {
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

  it("GET /workflow/:id/status returns counts for a completed workflow", async () => {
    const createResponse = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-status-completed",
        workflowName: "polygonOnly",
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

    expect(createResponse.status).toBe(202);
    const workflow = await waitForWorkflowToFinish(
      createResponse.body.workflowId,
      30000,
    );
    expect(workflow.status).toBe(WorkflowStatus.Completed);

    const statusResponse = await request(app).get(
      `/workflow/${createResponse.body.workflowId}/status`,
    );

    expect(statusResponse.status).toBe(200);
    expect(statusResponse.body).toEqual({
      workflowId: createResponse.body.workflowId,
      status: WorkflowStatus.Completed,
      completedTasks: 1,
      totalTasks: 1,
    });
  });

  it("GET /workflow/:id/status returns counts for a failed workflow", async () => {
    const createResponse = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-status-failed",
        workflowName: "dependencyChain",
        geoJson: {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [-63.624885020050996, -10.311050368263523],
          },
          properties: {},
        },
      });

    expect(createResponse.status).toBe(202);
    const workflow = await waitForWorkflowToFinish(
      createResponse.body.workflowId,
      30000,
    );
    expect(workflow.status).toBe(WorkflowStatus.Failed);

    const statusResponse = await request(app).get(
      `/workflow/${createResponse.body.workflowId}/status`,
    );

    expect(statusResponse.status).toBe(200);
    expect(statusResponse.body.workflowId).toBe(createResponse.body.workflowId);
    expect(statusResponse.body.status).toBe(WorkflowStatus.Failed);
    expect(statusResponse.body.completedTasks).toBe(0);
    expect(statusResponse.body.totalTasks).toBe(3);
  });

  it("GET /workflow/:id/status returns 404 for unknown workflow", async () => {
    const response = await request(app).get(
      "/workflow/00000000-0000-0000-0000-000000000000/status",
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Workflow not found");
  });

  it("GET /workflow/:id/results returns finalResult for completed workflow", async () => {
    const createResponse = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-results-completed",
        workflowName: "fullPipeline",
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

    expect(createResponse.status).toBe(202);
    const workflow = await waitForWorkflowToFinish(
      createResponse.body.workflowId,
      45000,
    );
    expect(workflow.status).toBe(WorkflowStatus.Completed);

    const resultsResponse = await request(app).get(
      `/workflow/${createResponse.body.workflowId}/results`,
    );

    expect(resultsResponse.status).toBe(200);
    expect(resultsResponse.body.workflowId).toBe(
      createResponse.body.workflowId,
    );
    expect(resultsResponse.body.status).toBe(WorkflowStatus.Completed);
    expect(resultsResponse.body.finalResult).toEqual(expect.any(String));
  });

  it("GET /workflow/:id/results returns 400 when workflow is not completed", async () => {
    const createResponse = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-results-not-completed",
        workflowName: "dependencyChain",
        geoJson: {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [-63.624885020050996, -10.311050368263523],
          },
          properties: {},
        },
      });

    expect(createResponse.status).toBe(202);
    const workflow = await waitForWorkflowToFinish(
      createResponse.body.workflowId,
      45000,
    );
    expect(workflow.status).toBe(WorkflowStatus.Failed);

    const resultsResponse = await request(app).get(
      `/workflow/${createResponse.body.workflowId}/results`,
    );

    expect(resultsResponse.status).toBe(400);
    expect(resultsResponse.body.message).toBe("Workflow is not completed yet");
  });

  it("GET /workflow/:id/results returns 404 for unknown workflow", async () => {
    const response = await request(app).get(
      "/workflow/00000000-0000-0000-0000-000000000000/results",
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Workflow not found");
  });

  it("POST /analysis creates and completes a workflow with results", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-1",
        workflowName: "fullPipeline",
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

    await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "polygonArea",
      18000,
    );
    await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "analysis",
      18000,
    );
    await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "notification",
      18000,
    );
    await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "reportGeneration",
      18000,
    );

    const workflowRepository = AppDataSource.getRepository(Workflow);
    const workflow = await workflowRepository.findOne({
      where: { workflowId: response.body.workflowId },
      relations: ["tasks"],
    });

    expect(workflow).toBeDefined();
    expect(workflow!.status).toBe(WorkflowStatus.Completed);
    expect(workflow!.tasks).toHaveLength(4);
    expect(
      workflow!.tasks.every((task) => task.status === TaskStatus.Completed),
    ).toBe(true);
    const taskIds = workflow!.tasks.map((task) => task.taskId);
    const results = await AppDataSource.getRepository(Result)
      .createQueryBuilder("result")
      .where("result.taskId IN (:...taskIds)", { taskIds })
      .getMany();
    expect(results).toHaveLength(4);
    expect(results.every((result) => result.data !== null)).toBe(true);
    const polygonTask = workflow!.tasks.find(
      (task) => task.taskType === "polygonArea",
    );
    expect(polygonTask).toBeDefined();
    const polygonResult = results.find(
      (result) => result.taskId === polygonTask?.taskId,
    );
    expect(polygonResult).toBeDefined();
    expect(polygonResult?.data).not.toBeNull();
    const polygonOutput = JSON.parse(polygonResult!.data as string) as {
      areaSquareMeters: number;
    };
    expect(polygonOutput.areaSquareMeters).toEqual(expect.any(Number));
    expect(polygonOutput.areaSquareMeters).toBeGreaterThan(0);
  });

  it("POST /analysis marks polygonArea task as failed for invalid polygon GeoJSON", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-invalid-polygon",
        workflowName: "dependencyChain",
        geoJson: {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [-63.624885020050996, -10.311050368263523],
          },
          properties: {},
        },
      });

    expect(response.status).toBe(202);
    expect(response.body.workflowId).toEqual(expect.any(String));
    const polygonTask = await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "polygonArea",
    );
    expect(polygonTask.status).toBe(TaskStatus.Failed);
  });

  it("POST /analysis persists polygonArea output in database on success", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-polygon-output-db",
        workflowName: "polygonOnly",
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
    expect(workflow.tasks).toHaveLength(1);

    const polygonTask = await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "polygonArea",
    );
    expect(polygonTask.status).toBe(TaskStatus.Completed);
    expect(polygonTask.resultId).toEqual(expect.any(String));

    const persistedResult = await AppDataSource.getRepository(Result).findOne({
      where: { taskId: polygonTask.taskId },
    });

    expect(persistedResult).toBeDefined();
    expect(persistedResult?.data).not.toBeNull();

    const output = JSON.parse(persistedResult!.data as string) as {
      areaSquareMeters: number;
    };
    expect(output.areaSquareMeters).toEqual(expect.any(Number));
    expect(output.areaSquareMeters).toBeGreaterThan(0);
  });

  it("POST /analysis persists reportGeneration output in database on success", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-report-success",
        workflowName: "fullPipeline",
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

    const reportTask = await waitForTaskByTypeToFinish(
      response.body.workflowId,
      "reportGeneration",
      45000,
    );
    expect(reportTask.status).toBe(TaskStatus.Completed);

    const persistedReport = await AppDataSource.getRepository(Result).findOne({
      where: { taskId: reportTask.taskId },
    });

    expect(persistedReport).toBeDefined();
    expect(persistedReport?.data).not.toBeNull();

    const reportOutput = JSON.parse(persistedReport!.data as string) as {
      workflowId: string;
      tasks: Array<{
        taskId: string;
        type: string;
        status: string;
        output?: unknown;
      }>;
      finalReport: string;
    };

    expect(reportOutput.workflowId).toBe(response.body.workflowId);
    expect(reportOutput.tasks).toHaveLength(3);
    expect(reportOutput.finalReport).toBe("Aggregated data and results");
  }, 60000);

  it("POST /analysis creates chained dependencies between tasks", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-dependency-chain",
        workflowName: "dependencyChain",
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

    await waitForTaskByTypeToFinish(response.body.workflowId, "notification");
    const workflowRepository = AppDataSource.getRepository(Workflow);
    const workflow = await workflowRepository.findOne({
      where: { workflowId: response.body.workflowId },
      relations: ["tasks"],
    });
    expect(workflow).toBeDefined();
    const orderedTasks = [...workflow!.tasks].sort(
      (left, right) => left.stepNumber - right.stepNumber,
    );

    expect(orderedTasks[0].dependencyTaskId ?? null).toBeNull();
    expect(orderedTasks[1].dependencyTaskId).toBe(orderedTasks[0].taskId);
    expect(orderedTasks[2].dependencyTaskId).toBe(orderedTasks[1].taskId);
    expect(orderedTasks).toHaveLength(3);
  });

  it("POST /analysis marks dependent tasks as failed when dependency fails", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-report-failed-task",
        workflowName: "dependencyChain",
        geoJson: {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [-63.624885020050996, -10.311050368263523],
          },
          properties: {},
        },
      });

    expect(response.status).toBe(202);
    expect(response.body.workflowId).toEqual(expect.any(String));

    await waitForTaskByTypeToFinish(response.body.workflowId, "notification");

    const workflowRepository = AppDataSource.getRepository(Workflow);
    const workflow = await workflowRepository.findOne({
      where: { workflowId: response.body.workflowId },
      relations: ["tasks"],
    });

    expect(workflow).toBeDefined();
    const tasksByType = new Map(
      workflow!.tasks.map((workflowTask) => [
        workflowTask.taskType,
        workflowTask,
      ]),
    );

    expect(tasksByType.get("polygonArea")?.status).toBe(TaskStatus.Failed);
    expect(tasksByType.get("analysis")?.status).toBe(TaskStatus.Failed);
    expect(tasksByType.get("notification")?.status).toBe(TaskStatus.Failed);
  });

  it("POST /analysis saves workflow.finalResult with all task outputs on success", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-final-result-success",
        workflowName: "fullPipeline",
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

    const workflow = await waitForWorkflowToFinish(
      response.body.workflowId,
      30000,
    );
    expect(workflow.status).toBe(WorkflowStatus.Completed);
    expect(workflow.finalResult).toEqual(expect.any(String));

    const finalResult = JSON.parse(workflow.finalResult as string) as {
      workflowId: string;
      status: string;
      tasks: Array<{
        taskId: string;
        type: string;
        status: string;
        output: unknown;
        error: string | null;
      }>;
    };

    expect(finalResult.workflowId).toBe(workflow.workflowId);
    expect(finalResult.status).toBe(WorkflowStatus.Completed);
    expect(finalResult.tasks).toHaveLength(4);
    expect(
      finalResult.tasks.every((task) => task.status === TaskStatus.Completed),
    ).toBe(true);
  });

  it("POST /analysis saves workflow.finalResult including failure information", async () => {
    const response = await request(app)
      .post("/analysis")
      .send({
        clientId: "client-test-final-result-failed",
        workflowName: "dependencyChain",
        geoJson: {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [-63.624885020050996, -10.311050368263523],
          },
          properties: {},
        },
      });

    expect(response.status).toBe(202);
    expect(response.body.workflowId).toEqual(expect.any(String));

    const workflow = await waitForWorkflowToFinish(
      response.body.workflowId,
      30000,
    );
    expect(workflow.status).toBe(WorkflowStatus.Failed);
    expect(workflow.finalResult).toEqual(expect.any(String));

    const finalResult = JSON.parse(workflow.finalResult as string) as {
      workflowId: string;
      status: string;
      tasks: Array<{
        type: string;
        status: string;
        error: string | null;
      }>;
    };

    expect(finalResult.workflowId).toBe(workflow.workflowId);
    expect(finalResult.status).toBe(WorkflowStatus.Failed);
    const failedTasks = finalResult.tasks.filter(
      (task) => task.status === TaskStatus.Failed,
    );
    expect(failedTasks.length).toBeGreaterThan(0);
    expect(failedTasks.every((task) => task.error === "Task failed")).toBe(
      true,
    );
  });

  test.each([["dependencyChain"], ["fullPipeline"]])(
    "POST /analysis executes a random batch (2-10) in parallel for %s",
    async (workflowName: string) => {
      const workflowCount = Math.floor(Math.random() * 9) + 2; // 2..10
      const payload = {
        workflowName,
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
      };

      const responses = await Promise.all(
        Array.from({ length: workflowCount }, (_, index) =>
          request(app)
            .post("/analysis")
            .send({
              clientId: `client-parallel-${workflowName}-${index + 1}`,
              ...payload,
            }),
        ),
      );

      expect(responses.every((response) => response.status === 202)).toBe(true);

      const workflowIds = responses.map(
        (response) => response.body.workflowId as string,
      );
      const workflowRepository = AppDataSource.getRepository(Workflow);
      const seenCompletedTaskIds = new Set<string>();
      const completionSequence: Array<{
        workflowId: string;
        taskId: string;
        stepNumber: number;
      }> = [];
      const start = Date.now();

      let allCompleted = false;
      let allTerminal = false;
      while (Date.now() - start < 30000) {
        const workflows = await Promise.all(
          workflowIds.map((workflowId) =>
            workflowRepository.findOne({
              where: { workflowId },
              relations: ["tasks"],
            }),
          ),
        );

        for (const workflow of workflows) {
          if (!workflow) {
            continue;
          }

          const completedTasks = workflow.tasks
            .filter((task) => task.status === TaskStatus.Completed)
            .sort((left, right) => left.stepNumber - right.stepNumber);

          for (const completedTask of completedTasks) {
            if (!seenCompletedTaskIds.has(completedTask.taskId)) {
              seenCompletedTaskIds.add(completedTask.taskId);
              completionSequence.push({
                workflowId: workflow.workflowId,
                taskId: completedTask.taskId,
                stepNumber: completedTask.stepNumber,
              });
            }
          }
        }

        allCompleted = workflows.every(
          (workflow) => workflow?.status === WorkflowStatus.Completed,
        );
        allTerminal = workflows.every(
          (workflow) =>
            workflow?.status === WorkflowStatus.Completed ||
            workflow?.status === WorkflowStatus.Failed,
        );
        if (allCompleted) {
          break;
        }
        if (allTerminal) {
          break;
        }

        await sleep(100);
      }

      if (!allCompleted) {
        // Give each workflow a final chance to reach terminal state.
        await Promise.all(
          workflowIds.map((workflowId) =>
            waitForWorkflowToFinish(workflowId, 15000),
          ),
        );
      }

      const finalWorkflows = await Promise.all(
        workflowIds.map((workflowId) =>
          workflowRepository.findOne({
            where: { workflowId },
            relations: ["tasks"],
          }),
        ),
      );

      expect(
        finalWorkflows.every(
          (workflow) => workflow?.status === WorkflowStatus.Completed,
        ),
      ).toBe(true);
      expect(
        finalWorkflows.every((workflow) =>
          workflow?.tasks.every((task) => task.status === TaskStatus.Completed),
        ),
      ).toBe(true);

      expect(completionSequence.length).toBeGreaterThanOrEqual(2);
      const uniqueWorkflowIdsInCompletion = new Set(
        completionSequence.map((entry) => entry.workflowId),
      );
      expect(uniqueWorkflowIdsInCompletion.size).toBeGreaterThan(1);

      const hasWorkflowSwitch = completionSequence.some(
        (entry, index) =>
          index > 0 &&
          entry.workflowId !== completionSequence[index - 1].workflowId,
      );
      expect(hasWorkflowSwitch).toBe(true);
    },
    60000,
  );
});
