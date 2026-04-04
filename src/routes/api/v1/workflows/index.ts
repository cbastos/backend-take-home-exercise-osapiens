import { Router } from "express";
import { WorkflowFactory } from "../../../../workflows/WorkflowFactory";
import {
  createTaskRepository,
  createWorkflowRepository,
  createWorkflowTemplateRepository,
} from "../../../../repositories";

const router = Router();
const workflowRepository = createWorkflowRepository();
const taskRepository = createTaskRepository();
const workflowTemplateRepository = createWorkflowTemplateRepository();
const workflowFactory = new WorkflowFactory(workflowRepository, taskRepository);

router.post("/", async (req, res) => {
  const { clientId, geoJson, type = "fullPipeline" } = req.body ?? {};

  if (!clientId || geoJson === undefined) {
    res
      .status(400)
      .json({ message: "clientId and geoJson are required fields" });
    return;
  }

  const workflowTemplate = workflowTemplateRepository.find(type);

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
    res.setHeader("Location", `/api/v1/workflows/${workflow.workflowId}`);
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

  res.status(200).json(workflow.getSummary());
});

export default router;
