import { TaskModel } from "../../../repositories/models";

export interface Job {
  run(task: TaskModel, dependencyOutput?: unknown): Promise<any>;
}
