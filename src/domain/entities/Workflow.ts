import { Task } from "./Task";

export type WorkflowState =
  | "initial"
  | "in_progress"
  | "completed"
  | "failed";

export interface WorkflowSummary {
  workflowId: string;
  status: WorkflowState;
  completedTasks: number;
  totalTasks: number;
  result: unknown | null;
  error: string | null;
}

export class Workflow {
  constructor(
    public workflowId: string,
    public clientId: string,
    public status: WorkflowState,
    public finalResult: string | null = null,
    public tasks: Task[] = [],
  ) {}

  getNumberOfCompletedTasks(): number {
    return this.tasks.filter((task) => task.status === "completed").length;
  }

  isFinishedWithResult(): boolean {
    return this.status === "completed" && Boolean(this.finalResult);
  }

  isFinished(): boolean {
    return this.status === "completed" || this.status === "failed";
  }

  updateStatusFromTasks(): void {
    const allCompleted = this.tasks.every((task) => task.status === "completed");
    const anyFailed = this.tasks.some((task) => task.status === "failed");

    if (anyFailed) {
      this.status = "failed";
      return;
    }

    if (allCompleted) {
      this.status = "completed";
      return;
    }

    this.status = "in_progress";
  }

  updateFinalResult(finalResult: string | null): void {
    this.finalResult = finalResult;
  }

  getFinalResult(): unknown | null {
    if (!this.isFinishedWithResult()) {
      return null;
    }

    const finalResult = this.finalResult as string;
    try {
      return JSON.parse(finalResult);
    } catch {
      return finalResult;
    }
  }

  getExecutionError(): string | null {
    return this.status === "failed" ? "Workflow execution failed" : null;
  }

  getSummary(): WorkflowSummary {
    return {
      workflowId: this.workflowId,
      status: this.status,
      completedTasks: this.getNumberOfCompletedTasks(),
      totalTasks: this.tasks.length,
      result: this.getFinalResult(),
      error: this.getExecutionError(),
    };
  }
}
