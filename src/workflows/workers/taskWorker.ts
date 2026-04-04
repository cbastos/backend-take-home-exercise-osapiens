import { TaskRunner, TaskStatus } from "./taskRunner";
import { TaskModel } from "../../repositories/models";
import {
  createResultRepository,
  createTaskRepository,
  createWorkflowRepository,
} from "../../repositories";

interface TaskWorkerOptions {
  pollIntervalMs?: number;
  shouldContinue?: () => boolean;
}

export async function taskWorker(options: TaskWorkerOptions = {}) {
  const pollIntervalMs = options.pollIntervalMs ?? 5000;
  const shouldContinue = options.shouldContinue ?? (() => true);
  const taskRepository = createTaskRepository();
  const workflowRepository = createWorkflowRepository();
  const resultRepository = createResultRepository();
  const taskRunner = new TaskRunner(
    taskRepository,
    workflowRepository,
    resultRepository,
  );

  while (shouldContinue()) {
    const queuedTasks = await taskRepository.findQueuedWithWorkflowOrdered();

    let task: TaskModel | undefined;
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
