import { Router } from "express";
import { AppDataSource } from "../../../../db/data-source";
import { WorkflowFactory } from "../../../../workflows/WorkflowFactory"; // Create a folder for factories if you prefer
import path from "path";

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
  const { clientId, geoJson, workflowName = "fullPipeline" } = req.body;
  const workflowFile = workflowFiles[workflowName];

  if (!workflowFile) {
    res.status(400).json({ message: `Unknown workflowName: ${workflowName}` });
    return;
  }

  try {
    const workflow = await workflowFactory.createWorkflowFromYAML(
      workflowFile,
      clientId,
      JSON.stringify(geoJson),
    );

    res.status(202).json({
      workflowId: workflow.workflowId,
      message: "Workflow created and tasks queued from YAML definition.",
    });
  } catch (error: any) {
    console.error("Error creating workflow:", error);
    res.status(500).json({ message: "Failed to create workflow" });
  }
});

export default router;
