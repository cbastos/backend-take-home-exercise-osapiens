import { Job } from "./Job";
import { TaskStatus } from "../taskRunner";
import { TaskRepository } from "../../../repositories/TaskRepository";
import { ResultRepository } from "../../../repositories/ResultRepository";
import { TaskModel, TaskState } from "../../../repositories/models";

interface ReportTaskEntry {
  taskId: string;
  type: string;
  status: TaskState;
  output?: unknown;
  error?: string;
}

export class ReportGenerationJob implements Job {
  constructor(
    private taskRepository: TaskRepository,
    private resultRepository: ResultRepository,
  ) {}

  async run(
    task: TaskModel,
    _dependencyOutput?: unknown,
  ): Promise<{
    workflowId: string;
    tasks: ReportTaskEntry[];
    finalReport: string;
  }> {
    const workflowTasks = await this.taskRepository.findByWorkflowIdOrdered(
      task.workflowId,
    );

    const tasksBeforeReport = workflowTasks.filter(
      (workflowTask) => workflowTask.stepNumber < task.stepNumber,
    );

    const taskIds = tasksBeforeReport.map((item) => item.taskId);
    const resultRows = await this.resultRepository.findByTaskIds(taskIds);

    const resultsByTaskId = new Map(
      resultRows.map((row) => [row.taskId, row]),
    );

    const reportTasks: ReportTaskEntry[] = tasksBeforeReport.map(
      (workflowTask) => {
        const result = resultsByTaskId.get(workflowTask.taskId);
        const parsedOutput = result?.data ? JSON.parse(result.data) : undefined;

        if (workflowTask.status === TaskStatus.Failed) {
          return {
            taskId: workflowTask.taskId,
            type: workflowTask.taskType,
            status: workflowTask.status,
            output: parsedOutput,
            error: "Task failed",
          };
        }

        return {
          taskId: workflowTask.taskId,
          type: workflowTask.taskType,
          status: workflowTask.status,
          output: parsedOutput,
        };
      },
    );

    return {
      workflowId: task.workflowId,
      tasks: reportTasks,
      finalReport: "Aggregated data and results",
    };
  }
}
