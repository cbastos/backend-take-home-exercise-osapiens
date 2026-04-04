import { DataSource, Repository } from "typeorm";
import { Task } from "../db/Task";
import { Workflow } from "../db/Workflow";
import { TaskStatus } from "../workflows/workers/taskRunner";

interface CreateTaskInput {
  clientId: string;
  geoJson: string;
  status: TaskStatus;
  taskType: string;
  stepNumber: number;
  workflow: Workflow;
  dependency?: Task | null;
}

export class TaskRepository {
  private readonly repository: Repository<Task>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(Task);
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const task = new Task();
    task.clientId = input.clientId;
    task.geoJson = input.geoJson;
    task.status = input.status;
    task.taskType = input.taskType;
    task.stepNumber = input.stepNumber;
    task.workflow = input.workflow;
    task.dependency = input.dependency ?? null;
    return this.repository.save(task);
  }

  async save(task: Task): Promise<Task> {
    return this.repository.save(task);
  }

  async findById(taskId: string): Promise<Task | null> {
    return this.repository.findOne({
      where: { taskId },
    });
  }

  async findQueuedWithWorkflowOrdered(): Promise<Task[]> {
    return this.repository.find({
      where: { status: TaskStatus.Queued },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });
  }

  async findByWorkflowIdOrdered(workflowId: string): Promise<Task[]> {
    return this.repository.find({
      where: { workflow: { workflowId } },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });
  }
}
