import { Task } from "../../../db/Task";

export interface Job {
  run(task: Task, dependencyOutput?: unknown): Promise<any>;
}
