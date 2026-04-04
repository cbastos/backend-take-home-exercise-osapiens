import { DataSource, Repository } from "typeorm";
import { Workflow } from "../db/Workflow";

export class WorkflowRepository {
  private readonly repository: Repository<Workflow>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(Workflow);
  }

  async create(clientId: string, status: Workflow["status"]): Promise<Workflow> {
    const workflow = new Workflow();
    workflow.clientId = clientId;
    workflow.status = status;
    return this.repository.save(workflow);
  }

  async findByIdWithTasks(workflowId: string): Promise<Workflow | null> {
    return this.repository.findOne({
      where: { workflowId },
      relations: ["tasks"],
    });
  }

  async save(workflow: Workflow): Promise<Workflow> {
    return this.repository.save(workflow);
  }
}
