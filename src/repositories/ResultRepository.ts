import { DataSource, In, Repository } from "typeorm";
import { Result } from "../db/Result";
import { ResultModel } from "./models";

function toResultModel(result: Result): ResultModel {
  return new ResultModel(result.resultId, result.taskId, result.data);
}

export class ResultRepository {
  private readonly repository: Repository<Result>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(Result);
  }

  async create(taskId: string, data: string): Promise<ResultModel> {
    const result = new Result();
    result.taskId = taskId;
    result.data = data;
    const saved = await this.repository.save(result);
    return toResultModel(saved);
  }

  async findByTaskId(taskId: string): Promise<ResultModel | null> {
    const result = await this.repository.findOne({
      where: { taskId },
    });
    return result ? toResultModel(result) : null;
  }

  async findByTaskIds(taskIds: string[]): Promise<ResultModel[]> {
    if (taskIds.length === 0) {
      return [];
    }

    const results = await this.repository.find({
      where: { taskId: In(taskIds) },
    });
    return results.map(toResultModel);
  }
}
