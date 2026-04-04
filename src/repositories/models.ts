export type WorkflowState =
  | "initial"
  | "in_progress"
  | "completed"
  | "failed";

export type TaskState = "queued" | "in_progress" | "completed" | "failed";

export interface WorkflowSummary {
  workflowId: string;
  status: WorkflowState;
  completedTasks: number;
  totalTasks: number;
  result: unknown | null;
  error: string | null;
}

export class TaskModel {
  constructor(
    public taskId: string,
    public clientId: string,
    public geoJson: string,
    public status: TaskState,
    public taskType: string,
    public stepNumber: number,
    public workflowId: string,
    public progress: string | null = null,
    public resultId: string | null = null,
    public dependencyTaskId: string | null = null,
  ) {}
}

export class WorkflowModel {
  constructor(
    public workflowId: string,
    public clientId: string,
    public status: WorkflowState,
    public finalResult: string | null = null,
    public tasks: TaskModel[] = [],
  ) {}

  getNumberOfCompletedTasks(): number {
    return this.tasks.filter((task) => task.status === "completed").length;
  }

  isFinishedWithResult(): boolean {
    return this.status === "completed" && Boolean(this.finalResult);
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

export class ResultModel {
  constructor(
    public resultId: string,
    public taskId: string,
    public data: string | null,
  ) {}
}
