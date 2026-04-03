import { Repository } from 'typeorm';
import { Task } from '../models/Task';
import { getJobForTaskType } from '../jobs/JobFactory';
import {WorkflowStatus} from "../workflows/WorkflowFactory";
import {Workflow} from "../models/Workflow";
import {Result} from "../models/Result";

export enum TaskStatus {
    Queued = 'queued',
    InProgress = 'in_progress',
    Completed = 'completed',
    Failed = 'failed'
}

export class TaskRunner {
    constructor(
        private taskRepository: Repository<Task>,
    ) {}

    private async buildFinalResultPayload(workflow: Workflow): Promise<string> {
        const resultRepository = this.taskRepository.manager.getRepository(Result);
        const taskIds = workflow.tasks.map(task => task.taskId);
        const resultRows = taskIds.length
            ? await resultRepository
                .createQueryBuilder('result')
                .where('result.taskId IN (:...taskIds)', { taskIds })
                .getMany()
            : [];

        const resultsByTaskId = new Map(resultRows.map(row => [row.taskId, row]));

        const taskSummaries = workflow.tasks
            .slice()
            .sort((left, right) => left.stepNumber - right.stepNumber)
            .map(task => {
                const resultRow = resultsByTaskId.get(task.taskId);
                const parsedOutput = resultRow?.data ? JSON.parse(resultRow.data) : null;
                return {
                    taskId: task.taskId,
                    type: task.taskType,
                    status: task.status,
                    output: parsedOutput,
                    error: task.status === TaskStatus.Failed ? 'Task failed' : null,
                };
            });

        return JSON.stringify({
            workflowId: workflow.workflowId,
            status: workflow.status,
            tasks: taskSummaries,
        });
    }

    private async updateWorkflowStatus(workflowId: string): Promise<void> {
        const workflowRepository = this.taskRepository.manager.getRepository(Workflow);
        const currentWorkflow = await workflowRepository.findOne({
            where: { workflowId },
            relations: ['tasks'],
        });

        if (!currentWorkflow) {
            return;
        }

        const allCompleted = currentWorkflow.tasks.every(t => t.status === TaskStatus.Completed);
        const anyFailed = currentWorkflow.tasks.some(t => t.status === TaskStatus.Failed);

        if (anyFailed) {
            currentWorkflow.status = WorkflowStatus.Failed;
        } else if (allCompleted) {
            currentWorkflow.status = WorkflowStatus.Completed;
        } else {
            currentWorkflow.status = WorkflowStatus.InProgress;
        }

        if (
            currentWorkflow.status === WorkflowStatus.Completed ||
            currentWorkflow.status === WorkflowStatus.Failed
        ) {
            currentWorkflow.finalResult = await this.buildFinalResultPayload(currentWorkflow);
        } else {
            currentWorkflow.finalResult = null;
        }

        await workflowRepository.save(currentWorkflow);
    }

    /**
     * Runs the appropriate job based on the task's type, managing the task's status.
     * @param task - The task entity that determines which job to run.
     * @throws If the job fails, it rethrows the error.
     */
    async run(task: Task): Promise<void> {
        let dependencyOutput: unknown = undefined;
        const resultRepository = this.taskRepository.manager.getRepository(Result);

        if (task.dependencyTaskId) {
            const dependencyTask = await this.taskRepository.findOne({
                where: { taskId: task.dependencyTaskId },
            });

            if (!dependencyTask) {
                throw new Error(`Dependency task ${task.dependencyTaskId} not found.`);
            }

            if (
                dependencyTask.status === TaskStatus.Queued ||
                dependencyTask.status === TaskStatus.InProgress
            ) {
                // Dependency is still running, so this task must wait.
                return;
            }

            if (dependencyTask.status === TaskStatus.Failed) {
                task.status = TaskStatus.Failed;
                task.progress = 'dependency task failed';
                await this.taskRepository.save(task);
                await this.updateWorkflowStatus(task.workflow.workflowId);
                return;
            }

            const dependencyResult = await resultRepository.findOne({
                where: { taskId: dependencyTask.taskId },
            });

            dependencyOutput = dependencyResult?.data
                ? JSON.parse(dependencyResult.data)
                : undefined;
        }

        task.status = TaskStatus.InProgress;
        task.progress = 'starting job...';
        await this.taskRepository.save(task);
        const job = getJobForTaskType(task.taskType);

        try {
            console.log(`Starting job ${task.taskType} for task ${task.taskId}...`);
            const taskResult = await job.run(task, dependencyOutput);
            console.log(`Job ${task.taskType} for task ${task.taskId} completed successfully.`);
            const result = new Result();
            result.taskId = task.taskId!;
            result.data = JSON.stringify(taskResult || {});
            await resultRepository.save(result);
            task.resultId = result.resultId!;
            task.status = TaskStatus.Completed;
            task.progress = null;
            await this.taskRepository.save(task);

        } catch (error: any) {
            console.error(`Error running job ${task.taskType} for task ${task.taskId}:`, error);

            task.status = TaskStatus.Failed;
            task.progress = null;
            await this.taskRepository.save(task);

            throw error;
        }

        await this.updateWorkflowStatus(task.workflow.workflowId);
    }
}