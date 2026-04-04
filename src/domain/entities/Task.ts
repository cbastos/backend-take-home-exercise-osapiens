export type TaskState = "queued" | "in_progress" | "completed" | "failed";

export class Task {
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

  isFinished(): boolean {
    return this.status === "completed" || this.status === "failed";
  }

  isPending(): boolean {
    return this.status === "queued" || this.status === "in_progress";
  }

  hasFailed(): boolean {
    return this.status === "failed";
  }

  update(input: { status: TaskState; description: string | null }): void {
    this.status = input.status;
    this.progress = input.description;
  }
}
