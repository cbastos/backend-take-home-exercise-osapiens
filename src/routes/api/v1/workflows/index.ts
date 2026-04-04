import { Router } from "express";
import { AppDataSource } from "../../../../db/data-source";
import { Workflow } from "../../../../db/Workflow";
import { TaskStatus } from "../../../../workflows/workers/taskRunner";
import { WorkflowStatus } from "../../../../workflows/WorkflowFactory";
import path from "path";
import { WorkflowFactory } from "../../../../workflows/WorkflowFactory";

const router = Router();
const workflowFactory = new WorkflowFactory(AppDataSource);
const workflowFiles: Record<string, string> = {
  fullPipeline: path.join(
    __dirname,
    "../../../../workflows/specs/full_pipeline.yml",
  ),
  dependencyChain: path.join(
    __dirname,
    "../../../../workflows/specs/dependency_chain.yml",
  ),
  polygonOnly: path.join(
    __dirname,
    "../../../../workflows/specs/polygon_only.yml",
  ),
};

router.post("/", async (req, res) => {
  const { clientId, geoJson, type = "fullPipeline" } = req.body ?? {};
  const workflowFile = workflowFiles[type];

  if (!clientId || geoJson === undefined) {
    res
      .status(400)
      .json({ message: "clientId and geoJson are required fields" });
    return;
  }

  if (!workflowFile) {
    res.status(400).json({
      message:
        "Invalid workflow type. Allowed values: polygonOnly, dependencyChain, fullPipeline",
    });
    return;
  }

  try {
    const workflow = await workflowFactory.createWorkflowFromYAML(
      workflowFile,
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
  const workflowRepository = AppDataSource.getRepository(Workflow);
  const workflow = await workflowRepository.findOne({
    where: { workflowId: req.params.id },
    relations: ["tasks"],
  });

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
