import { TaskStatus } from "./workers/taskRunner";
import { WorkflowRepository } from "../repositories/WorkflowRepository";
import { TaskRepository } from "../repositories/TaskRepository";
import { WorkflowDefinition } from "../repositories/WorkflowTemplateRepository";
import { TaskModel, WorkflowModel } from "../repositories/models";

export enum WorkflowStatus {
  Initial = "initial",
  InProgress = "in_progress",
  Completed = "completed",
  Failed = "failed",
}

export class WorkflowFactory {
  constructor(
    private workflowRepository: WorkflowRepository,
    private taskRepository: TaskRepository,
  ) {}

  async createWorkflowFromTemplate(
    workflowDef: WorkflowDefinition,
    clientId: string,
    geoJson: string,
  ): Promise<WorkflowModel> {
    const savedWorkflow = await this.workflowRepository.create(
      clientId,
      WorkflowStatus.Initial,
    );

    const sortedSteps = workflowDef.getSortedSteps();
    const tasksByStepNumber = new Map<number, TaskModel>();

    for (const step of sortedSteps) {
      let dependencyTask: TaskModel | null | undefined;

      if (step.dependsOn !== undefined) {
        dependencyTask = tasksByStepNumber.get(step.dependsOn);
        if (!dependencyTask) {
          throw new Error(
            `Dependency step ${step.dependsOn} not found for step ${step.stepNumber}`,
          );
        }
      }

      const savedTask = await this.taskRepository.create({
        clientId,
        geoJson,
        status: TaskStatus.Queued,
        taskType: step.taskType,
        stepNumber: step.stepNumber,
        workflowId: savedWorkflow.workflowId,
        dependencyTaskId: dependencyTask?.taskId ?? null,
      });
      tasksByStepNumber.set(step.stepNumber, savedTask);
    }

    return savedWorkflow;
  }
}
