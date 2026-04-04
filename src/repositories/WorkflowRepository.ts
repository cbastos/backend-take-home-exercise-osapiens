import { DataSource, Repository } from "typeorm";
import { Workflow as WorkflowEntity } from "./db/Workflow";
import {
  Task,
  TaskState,
  Workflow,
  WorkflowState,
} from "../domain/entities";
import { WorkflowStatus } from "../domain/WorkflowFactory";

function toTaskModel(
  task: WorkflowEntity["tasks"][number],
  workflowId: string,
): Task {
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

function toWorkflowModel(workflow: WorkflowEntity): Workflow {
  return new Workflow(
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
  private readonly repository: Repository<WorkflowEntity>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(WorkflowEntity);
  }

  async create(
    clientId: string,
    status: WorkflowState,
  ): Promise<Workflow> {
    const workflow = new WorkflowEntity();
    workflow.clientId = clientId;
    workflow.status = status as WorkflowStatus;
    const saved = await this.repository.save(workflow);
    return toWorkflowModel(saved);
  }

  async findByIdWithTasks(workflowId: string): Promise<Workflow | null> {
    const workflow = await this.repository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });
    return workflow ? toWorkflowModel(workflow) : null;
  }

  async save(workflow: Workflow): Promise<Workflow> {
    const partialWorkflow: Partial<WorkflowEntity> = {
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
