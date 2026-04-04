import { DataSource, Repository } from "typeorm";
import { Workflow } from "./db/Workflow";
import { TaskModel, TaskState, WorkflowModel, WorkflowState } from "./models";
import { WorkflowStatus } from "../workflows/WorkflowFactory";

function toTaskModel(
  task: Workflow["tasks"][number],
  workflowId: string,
): TaskModel {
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

function toWorkflowModel(workflow: Workflow): WorkflowModel {
  return new WorkflowModel(
    workflow.workflowId,
    workflow.clientId,
    workflow.status,
    workflow.finalResult ?? null,
    (workflow.tasks ?? []).map((task) =>
      toTaskModel(task, workflow.workflowId),
    ),
  );
}

export class WorkflowRepository {
  private readonly repository: Repository<Workflow>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(Workflow);
  }

  async create(
    clientId: string,
    status: WorkflowState,
  ): Promise<WorkflowModel> {
    const workflow = new Workflow();
    workflow.clientId = clientId;
    workflow.status = status as WorkflowStatus;
    const saved = await this.repository.save(workflow);
    return toWorkflowModel(saved);
  }

  async findByIdWithTasks(workflowId: string): Promise<WorkflowModel | null> {
    const workflow = await this.repository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });
    return workflow ? toWorkflowModel(workflow) : null;
  }

  async save(workflow: WorkflowModel): Promise<WorkflowModel> {
    const partialWorkflow: Partial<Workflow> = {
      workflowId: workflow.workflowId,
      clientId: workflow.clientId,
      status: workflow.status as WorkflowStatus,
      finalResult: workflow.finalResult,
    };
    await this.repository.save(partialWorkflow);

    const reloaded = await this.findByIdWithTasks(workflow.workflowId);
    if (!reloaded) {
      throw new Error(`Workflow ${workflow.workflowId} not found after save.`);
    }
    return reloaded;
  }
}
