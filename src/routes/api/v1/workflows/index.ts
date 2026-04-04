import { Router } from "express";
import { AppDataSource } from "../../../../db/data-source";
import { TaskStatus } from "../../../../workflows/workers/taskRunner";
import { WorkflowStatus } from "../../../../workflows/WorkflowFactory";
import { WorkflowFactory } from "../../../../workflows/WorkflowFactory";
import { WorkflowRepository } from "../../../../repositories/WorkflowRepository";
import { TaskRepository } from "../../../../repositories/TaskRepository";
import { WorkflowTemplateRepository } from "../../../../repositories/WorkflowTemplateRepository";

const router = Router();
const workflowRepository = new WorkflowRepository(AppDataSource);
const taskRepository = new TaskRepository(AppDataSource);
const workflowTemplateRepository = new WorkflowTemplateRepository();
const workflowFactory = new WorkflowFactory(workflowRepository, taskRepository);

router.post("/", async (req, res) => {
  const { clientId, geoJson, type = "fullPipeline" } = req.body ?? {};
  const workflowTemplate = workflowTemplateRepository.find(type);

  if (!clientId || geoJson === undefined) {
    res
      .status(400)
      .json({ message: "clientId and geoJson are required fields" });
    return;
  }

  if (!workflowTemplate) {
    res.status(400).json({
      message:
        "Invalid workflow type. Allowed values: polygonOnly, dependencyChain, fullPipeline",
    });
    return;
  }

  try {
    const workflow = await workflowFactory.createWorkflowFromTemplate(
      workflowTemplate,
      clientId,
      JSON.stringify(geoJson),
    );
    const location = `/api/v1/workflows/${workflow.workflowId}`;
    res.setHeader("Location", location);
    res.status(202).json({ workflowId: workflow.workflowId });
  } catch (error: any) {
    console.error("Error creating workflow:", error);
    res.status(500).json({ message: "Failed to create workflow" });
  }
});

router.get("/:id", async (req, res) => {
  const workflow = await workflowRepository.findByIdWithTasks(req.params.id);

  if (!workflow) {
    res.status(404).json({ message: "Workflow not found" });
    return;
  }

  const completedTasks = workflow.tasks.filter(
    (task) => task.status === TaskStatus.Completed,
  ).length;

  let result: unknown = null;
  if (workflow.status === WorkflowStatus.Completed && workflow.finalResult) {
    try {
      result = JSON.parse(workflow.finalResult);
    } catch {
      result = workflow.finalResult;
    }
  }

  const error =
    workflow.status === WorkflowStatus.Failed ? "Workflow execution failed" : null;

  res.status(200).json({
    workflowId: workflow.workflowId,
    status: workflow.status,
    completedTasks,
    totalTasks: workflow.tasks.length,
    result,
    error,
  });
});

export default router;
