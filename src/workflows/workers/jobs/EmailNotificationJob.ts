import { Job } from "./Job";
import { TaskModel } from "../../../repositories/models";

export class EmailNotificationJob implements Job {
  async run(task: TaskModel, _dependencyOutput?: unknown): Promise<void> {
    console.log(`Sending email notification for task ${task.taskId}...`);
    // Perform notification work
    await new Promise((resolve) => setTimeout(resolve, 500));
    console.log("Email sent!");
  }
}
