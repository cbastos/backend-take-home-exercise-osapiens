import { DataSource, In, Repository } from "typeorm";
import { Result as ResultEntity } from "./db/Result";
import { Result } from "../domain/entities";

function toResultModel(result: ResultEntity): Result {
  return new Result(result.resultId, result.taskId, result.data);
}

export class ResultRepository {
  private readonly repository: Repository<ResultEntity>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(ResultEntity);
  }

  async create(taskId: string, data: string): Promise<Result> {
    const result = new ResultEntity();
    result.taskId = taskId;
    result.data = data;
    const saved = await this.repository.save(result);
    return toResultModel(saved);
  }

  async findByTaskId(taskId: string): Promise<Result | null> {
    const result = await this.repository.findOne({
      where: { taskId },
    });
    return result ? toResultModel(result) : null;
  }

  async findByTaskIds(taskIds: string[]): Promise<Result[]> {
    if (taskIds.length === 0) {
      return [];
    }

    const results = await this.repository.find({
      where: { taskId: In(taskIds) },
    });
    return results.map(toResultModel);
  }
}
