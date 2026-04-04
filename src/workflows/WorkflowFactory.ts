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

  /**
   * Creates a workflow by using a workflow template and constructing the Workflow and Task entities.
   * @param workflowDef - Parsed workflow definition template.
   * @param clientId - Client identifier for the workflow.
   * @param geoJson - The geoJson data string for tasks (customize as needed).
   * @returns A promise that resolves to the created Workflow.
   */
  async createWorkflowFromTemplate(
    workflowDef: WorkflowDefinition,
    clientId: string,
    geoJson: string,
  ): Promise<WorkflowModel> {
    const savedWorkflow = await this.workflowRepository.create(
      clientId,
      WorkflowStatus.Initial,
    );

    const sortedSteps = [...workflowDef.steps].sort(
      (a, b) => a.stepNumber - b.stepNumber,
    );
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
