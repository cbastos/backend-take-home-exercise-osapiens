import { AppDataSource } from "../../db/data-source";
import { Task } from "../../db/Task";
import { TaskRunner, TaskStatus } from "./taskRunner";
import { TaskRepository } from "../../repositories/TaskRepository";
import { WorkflowRepository } from "../../repositories/WorkflowRepository";
import { ResultRepository } from "../../repositories/ResultRepository";

interface TaskWorkerOptions {
  pollIntervalMs?: number;
  shouldContinue?: () => boolean;
}

export async function taskWorker(options: TaskWorkerOptions = {}) {
  const pollIntervalMs = options.pollIntervalMs ?? 5000;
  const shouldContinue = options.shouldContinue ?? (() => true);
  const taskRepository = new TaskRepository(AppDataSource);
  const workflowRepository = new WorkflowRepository(AppDataSource);
  const resultRepository = new ResultRepository(AppDataSource);
  const taskRunner = new TaskRunner(
    taskRepository,
    workflowRepository,
    resultRepository,
  );

  while (shouldContinue()) {
    const queuedTasks = await taskRepository.findQueuedWithWorkflowOrdered();

    let task: Task | undefined;
    for (const queuedTask of queuedTasks) {
      if (!queuedTask.dependencyTaskId) {
        task = queuedTask;
        break;
      }

      const dependencyTask = await taskRepository.findById(
        queuedTask.dependencyTaskId,
      );

      if (
        !dependencyTask ||
        dependencyTask.status === TaskStatus.Completed ||
        dependencyTask.status === TaskStatus.Failed
      ) {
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

      // A task was handled; check next queued task immediately.
      continue;
    }

    // Wait before checking for the next task again
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
}
