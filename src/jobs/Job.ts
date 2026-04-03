import {Task} from "../models/Task";


export interface Job {
    run(task: Task, dependencyOutput?: unknown): Promise<any>;
}