import "reflect-metadata";
import { DataSource } from "typeorm";
import { ResultRepository } from "./ResultRepository";
import { Task as TaskEntity } from "./db/Task";
import { Workflow as WorkflowEntity } from "./db/Workflow";
import { Result as ResultEntity } from "./db/Result";

describe("ResultRepository integration", () => {
  let dataSource: DataSource;
  let resultRepository: ResultRepository;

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
    resultRepository = new ResultRepository(dataSource);
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    await dataSource.getRepository(ResultEntity).clear();
  });

  it("creates a result and finds it by task id", async () => {
    const createdResult = await resultRepository.create("task-1", '{"ok":true}');
    const foundResult = await resultRepository.findByTaskId("task-1");

    expect(createdResult.resultId).toBeDefined();
    expect(foundResult).not.toBeNull();
    expect(foundResult?.taskId).toBe("task-1");
    expect(foundResult?.data).toBe('{"ok":true}');
  });

  it("returns empty array when findByTaskIds receives empty input", async () => {
    const foundResults = await resultRepository.findByTaskIds([]);

    expect(foundResults).toEqual([]);
  });

  it("returns only results that match provided task ids", async () => {
    await resultRepository.create("task-1", '{"value":1}');
    await resultRepository.create("task-2", '{"value":2}');

    const foundResults = await resultRepository.findByTaskIds(["task-2"]);

    expect(foundResults).toHaveLength(1);
    expect(foundResults[0].taskId).toBe("task-2");
  });
});
