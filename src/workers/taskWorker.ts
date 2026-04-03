import { AppDataSource } from "../data-source";
import { Task } from "../models/Task";
import { TaskRunner, TaskStatus } from "./taskRunner";

interface TaskWorkerOptions {
  pollIntervalMs?: number;
  shouldContinue?: () => boolean;
}

export async function taskWorker(options: TaskWorkerOptions = {}) {
  const pollIntervalMs = options.pollIntervalMs ?? 5000;
  const shouldContinue = options.shouldContinue ?? (() => true);
  const taskRepository = AppDataSource.getRepository(Task);
  const taskRunner = new TaskRunner(taskRepository);

  while (shouldContinue()) {
    const queuedTasks = await taskRepository.find({
      where: { status: TaskStatus.Queued },
      relations: ["workflow"],
      order: { stepNumber: "ASC" },
    });

    let task: Task | null = null;

    for (const queuedTask of queuedTasks) {
      if (queuedTask.taskType !== "reportGeneration") {
        task = queuedTask;
        break;
      }

      const previousTasks = await taskRepository.find({
        where: { workflow: { workflowId: queuedTask.workflow.workflowId } },
      });

      const allPreviousTasksFinished = previousTasks
        .filter(
          (previousTask) => previousTask.stepNumber < queuedTask.stepNumber,
        )
        .every(
          (previousTask) =>
            previousTask.status === TaskStatus.Completed ||
            previousTask.status === TaskStatus.Failed,
        );

      if (allPreviousTasksFinished) {
        task = queuedTask;
        break;
      }
    }

    if (task) {
      try {
        await taskRunner.run(task);
      } catch (error) {
        console.error(
          "Task execution failed. Task status has already been updated by TaskRunner.",
        );
        console.error(error);
      }
    }

    // Wait before checking for the next task again
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
}
