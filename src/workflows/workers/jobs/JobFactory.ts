import { Job } from './Job';
import { DataAnalysisJob } from './DataAnalysisJob';
import { EmailNotificationJob } from './EmailNotificationJob';
import { PolygonAreaJob } from './PolygonAreaJob';
import { ReportGenerationJob } from './ReportGenerationJob';
import { TaskRepository } from "../../../repositories/TaskRepository";
import { ResultRepository } from "../../../repositories/ResultRepository";

interface JobDependencies {
    taskRepository: TaskRepository;
    resultRepository: ResultRepository;
}

const jobMap: Record<string, (dependencies?: JobDependencies) => Job> = {
    'polygonArea': () => new PolygonAreaJob(),
    'analysis': () => new DataAnalysisJob(),
    'notification': () => new EmailNotificationJob(),
    'reportGeneration': (dependencies?: JobDependencies) => {
        if (!dependencies) {
            throw new Error("Missing dependencies for reportGeneration job.");
        }
        return new ReportGenerationJob(
            dependencies.taskRepository,
            dependencies.resultRepository,
        );
    },
};

export function getJobForTaskType(taskType: string, dependencies?: JobDependencies): Job {
    const jobFactory = jobMap[taskType];
    if (!jobFactory) {
        throw new Error(`No job found for task type: ${taskType}`);
    }
    return jobFactory(dependencies);
}