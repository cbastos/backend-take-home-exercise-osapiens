import { AppDataSource } from "../db/data-source";
import { ResultRepository } from "./ResultRepository";
import { TaskRepository } from "./TaskRepository";
import { WorkflowRepository } from "./WorkflowRepository";
import { WorkflowTemplateRepository } from "./WorkflowTemplateRepository";

export function createWorkflowRepository(): WorkflowRepository {
  return new WorkflowRepository(AppDataSource);
}

export function createTaskRepository(): TaskRepository {
  return new TaskRepository(AppDataSource);
}

export function createResultRepository(): ResultRepository {
  return new ResultRepository(AppDataSource);
}

export function createWorkflowTemplateRepository(): WorkflowTemplateRepository {
  return new WorkflowTemplateRepository();
}
