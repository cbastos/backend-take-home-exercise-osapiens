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
}
