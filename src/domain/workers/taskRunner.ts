import { getJobForTaskType } from "./jobs/JobFactory";
import { TaskRepository } from "../../repositories/TaskRepository";
import { WorkflowRepository } from "../../repositories/WorkflowRepository";
import { ResultRepository } from "../../repositories/ResultRepository";
import { Task, Workflow } from "../entities";

export enum TaskStatus {
  Queued = "queued",
  InProgress = "in_progress",
  Completed = "completed",
  Failed = "failed",
}

export class TaskRunner {
  constructor(
    private taskRepository: TaskRepository,
    private workflowRepository: WorkflowRepository,
    private resultRepository: ResultRepository,
  ) {}

  private async buildFinalResultPayload(workflow: Workflow): Promise<string> {
    const taskIds = workflow.tasks.map((task) => task.taskId);
    const resultRows = await this.resultRepository.findByTaskIds(taskIds);

    const resultsByTaskId = new Map(resultRows.map((row) => [row.taskId, row]));

    const taskSummaries = workflow.tasks
      .slice()
      .sort((left, right) => left.stepNumber - right.stepNumber)
      .map((task) => {
        const resultRow = resultsByTaskId.get(task.taskId);
        const parsedOutput = resultRow?.data
          ? JSON.parse(resultRow.data)
          : null;
        return {
          taskId: task.taskId,
          type: task.taskType,
          status: task.status,
          output: parsedOutput,
          error: task.status === TaskStatus.Failed ? "Task failed" : null,
        };
      });

    return JSON.stringify({
      workflowId: workflow.workflowId,
      status: workflow.status,
      tasks: taskSummaries,
    });
  }

  private async updateWorkflowStatus(workflowId: string): Promise<void> {
    const currentWorkflow =
      await this.workflowRepository.findByIdWithTasks(workflowId);

    if (!currentWorkflow) {
      return;
    }

    currentWorkflow.updateStatusFromTasks();
    const finalResult = currentWorkflow.isFinished()
      ? await this.buildFinalResultPayload(currentWorkflow)
      : null;
    currentWorkflow.updateFinalResult(finalResult);

    await this.workflowRepository.save(currentWorkflow);
  }

  async run(task: Task): Promise<void> {
    let dependencyOutput: unknown = undefined;

    if (task.dependencyTaskId) {
      const dependencyTask = await this.taskRepository.findById(
        task.dependencyTaskId,
      );

      if (!dependencyTask) {
        throw new Error(`Dependency task ${task.dependencyTaskId} not found.`);
      }

      if (dependencyTask.isPending()) {
        // Dependency is still running, so this task must wait.
        return;
      }

      if (dependencyTask.hasFailed()) {
        task.update({
          status: TaskStatus.Failed,
          description: "dependency task failed",
        });
        await this.taskRepository.save(task);
        await this.updateWorkflowStatus(task.workflowId);
        return;
      }

      const dependencyResult = await this.resultRepository.findByTaskId(
        dependencyTask.taskId,
      );

      dependencyOutput = dependencyResult?.data
        ? JSON.parse(dependencyResult.data)
        : undefined;
    }

    task.update({
      status: TaskStatus.InProgress,
      description: "starting job...",
    });
    await this.taskRepository.save(task);
    const job = getJobForTaskType(task.taskType, {
      taskRepository: this.taskRepository,
      resultRepository: this.resultRepository,
    });

    try {
      console.log(`Starting job ${task.taskType} for task ${task.taskId}...`);
      const taskResult = await job.run(task, dependencyOutput);
      console.log(
        `Job ${task.taskType} for task ${task.taskId} completed successfully.`,
      );
      const result = await this.resultRepository.create(
        task.taskId,
        JSON.stringify(taskResult || {}),
      );
      task.resultId = result.resultId;
      task.update({ status: TaskStatus.Completed, description: null });
      await this.taskRepository.save(task);
    } catch (error: any) {
      console.error(
        `Error running job ${task.taskType} for task ${task.taskId}:`,
        error,
      );

      task.update({ status: TaskStatus.Failed, description: null });
      await this.taskRepository.save(task);

      throw error;
    }

    await this.updateWorkflowStatus(task.workflowId);
  }
}
