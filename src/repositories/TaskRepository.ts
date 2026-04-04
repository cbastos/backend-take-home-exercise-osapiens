import { DataSource, Repository } from "typeorm";
import { Task } from "../db/Task";
import { Workflow } from "../db/Workflow";
import { TaskStatus } from "../workflows/workers/taskRunner";
import { TaskModel, TaskState } from "./models";

interface CreateTaskInput {
  clientId: string;
  geoJson: string;
  status: TaskState;
  taskType: string;
  stepNumber: number;
  workflowId: string;
  dependencyTaskId?: string | null;
}

function toTaskModel(task: Task): TaskModel {
  const workflowId = task.workflow?.workflowId;
  if (!workflowId) {
    throw new Error(`Task ${task.taskId} is missing workflow relation.`);
  }

  return new TaskModel(
    task.taskId,
    task.clientId,
    task.geoJson,
    task.status as TaskState,
    task.taskType,
    task.stepNumber,
    workflowId,
    task.progress ?? null,
    task.resultId ?? null,
    task.dependencyTaskId ?? null,
  );
}

export class TaskRepository {
  private readonly repository: Repository<Task>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(Task);
  }

  async create(input: CreateTaskInput): Promise<TaskModel> {
    const task = new Task();
    task.clientId = input.clientId;
    task.geoJson = input.geoJson;
    task.status = input.status as TaskStatus;
    task.taskType = input.taskType;
    task.stepNumber = input.stepNumber;
    task.workflow = { workflowId: input.workflowId } as Workflow;
    task.dependencyTaskId = input.dependencyTaskId ?? null;
    const saved = await this.repository.save(task);
    return new TaskModel(
      saved.taskId,
      saved.clientId,
      saved.geoJson,
      saved.status as TaskState,
      saved.taskType,
      saved.stepNumber,
      input.workflowId,
      saved.progress ?? null,
      saved.resultId ?? null,
      saved.dependencyTaskId ?? null,
    );
  }

  async save(task: TaskModel): Promise<TaskModel> {
    await this.repository.save({
      taskId: task.taskId,
      clientId: task.clientId,
      geoJson: task.geoJson,
      status: task.status as TaskStatus,
      progress: task.progress,
      resultId: task.resultId ?? undefined,
      taskType: task.taskType,
      stepNumber: task.stepNumber,
      dependencyTaskId: task.dependencyTaskId,
      workflow: { workflowId: task.workflowId } as Workflow,
    });
    const reloaded = await this.findById(task.taskId);
    if (!reloaded) {
      throw new Error(`Task ${task.taskId} not found after save.`);
    }
    return reloaded;
  }

  async findById(taskId: string): Promise<TaskModel | null> {
    const task = await this.repository.findOne({
      where: { taskId },
      relations: ["workflow"],
    });
    return task ? toTaskModel(task) : null;
  }

  async findQueuedWithWorkflowOrdered(): Promise<TaskModel[]> {
    const tasks = await this.repository.find({
      where: { status: TaskStatus.Queued },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });
    return tasks.map(toTaskModel);
  }

  async findByWorkflowIdOrdered(workflowId: string): Promise<TaskModel[]> {
    const tasks = await this.repository.find({
      where: { workflow: { workflowId } },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });
    return tasks.map(toTaskModel);
  }
}
