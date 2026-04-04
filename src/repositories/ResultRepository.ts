import { DataSource, In, Repository } from "typeorm";
import { Result } from "../db/Result";

export class ResultRepository {
  private readonly repository: Repository<Result>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(Result);
  }

  async create(taskId: string, data: string): Promise<Result> {
    const result = new Result();
    result.taskId = taskId;
    result.data = data;
    return this.repository.save(result);
  }

  async findByTaskId(taskId: string): Promise<Result | null> {
    return this.repository.findOne({
      where: { taskId },
    });
  }

  async findByTaskIds(taskIds: string[]): Promise<Result[]> {
    if (taskIds.length === 0) {
      return [];
    }

    return this.repository.find({
      where: { taskId: In(taskIds) },
    });
  }
}
