import { Job } from "./Job";
import { Task } from "../../../db/Task";
import { Result } from "../../../db/Result";
import { TaskStatus } from "../taskRunner";
import { AppDataSource } from "../../../db/data-source";
import { In } from "typeorm";

interface ReportTaskEntry {
  taskId: string;
  type: string;
  status: TaskStatus;
  output?: unknown;
  error?: string;
}

export class ReportGenerationJob implements Job {
  async run(
    task: Task,
    _dependencyOutput?: unknown,
  ): Promise<{
    workflowId: string;
    tasks: ReportTaskEntry[];
    finalReport: string;
  }> {
    const taskRepository = AppDataSource.getRepository(Task);
    const resultRepository = AppDataSource.getRepository(Result);

    const workflowTasks = await taskRepository.find({
      where: { workflow: { workflowId: task.workflow.workflowId } },
      order: { stepNumber: "ASC" },
    });

    const tasksBeforeReport = workflowTasks.filter(
      (workflowTask) => workflowTask.stepNumber < task.stepNumber,
    );

    const taskIds = tasksBeforeReport.map((item) => item.taskId);
    const resultRows = taskIds.length
      ? await resultRepository.find({
          where: { taskId: In(taskIds) },
        })
      : [];

    const resultsByTaskId = new Map(
      resultRows.map((row: Result) => [row.taskId, row]),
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
      workflowId: task.workflow.workflowId,
      tasks: reportTasks,
      finalReport: "Aggregated data and results",
    };
  }
}
