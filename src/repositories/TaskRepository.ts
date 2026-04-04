import { DataSource, Repository } from "typeorm";
import { Task as TaskEntity } from "./db/Task";
import { Workflow } from "./db/Workflow";
import { TaskStatus } from "../domain/workers/taskRunner";
import { Task, TaskState } from "../domain/entities";

interface CreateTaskInput {
  clientId: string;
  geoJson: string;
  status: TaskState;
  taskType: string;
  stepNumber: number;
  workflowId: string;
  dependencyTaskId?: string | null;
}

function toTaskModel(task: TaskEntity): Task {
  const workflowId = task.workflow?.workflowId;
  if (!workflowId) {
    throw new Error(`Task ${task.taskId} is missing workflow relation.`);
  }

  return new Task(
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
  private readonly repository: Repository<TaskEntity>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(TaskEntity);
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const task = new TaskEntity();
    task.clientId = input.clientId;
    task.geoJson = input.geoJson;
    task.status = input.status as TaskStatus;
    task.taskType = input.taskType;
    task.stepNumber = input.stepNumber;
    task.workflow = { workflowId: input.workflowId } as Workflow;
    task.dependencyTaskId = input.dependencyTaskId ?? null;
    const saved = await this.repository.save(task);
    return new Task(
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

  async save(task: Task): Promise<Task> {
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

  async findById(taskId: string): Promise<Task | null> {
    const task = await this.repository.findOne({
      where: { taskId },
      relations: ["workflow"],
    });
    return task ? toTaskModel(task) : null;
  }

  async findQueuedWithWorkflowOrdered(): Promise<Task[]> {
    const tasks = await this.repository.find({
      where: { status: TaskStatus.Queued },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });
    return tasks.map(toTaskModel);
  }

  async findByWorkflowIdOrdered(workflowId: string): Promise<Task[]> {
    const tasks = await this.repository.find({
      where: { workflow: { workflowId } },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });
    return tasks.map(toTaskModel);
  }
}
