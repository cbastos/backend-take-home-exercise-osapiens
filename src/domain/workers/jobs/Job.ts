import { Task } from "../../entities";

export interface Job {
  run(task: Task, dependencyOutput?: unknown): Promise<any>;
}
