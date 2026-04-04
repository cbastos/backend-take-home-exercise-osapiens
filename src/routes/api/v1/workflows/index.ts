import { Router } from "express";
import { AppDataSource } from "../../../../db/data-source";
import { Workflow } from "../../../../db/Workflow";
import { TaskStatus } from "../../../../workflows/workers/taskRunner";
import { WorkflowStatus } from "../../../../workflows/WorkflowFactory";

const router = Router();

router.get("/:id/status", async (req, res) => {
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

  res.status(200).json({
    workflowId: workflow.workflowId,
    status: workflow.status,
    completedTasks,
    totalTasks: workflow.tasks.length,
  });
});

router.get("/:id/results", async (req, res) => {
  const workflowRepository = AppDataSource.getRepository(Workflow);
  const workflow = await workflowRepository.findOne({
    where: { workflowId: req.params.id },
  });

  if (!workflow) {
    res.status(404).json({ message: "Workflow not found" });
    return;
  }

  if (workflow.status !== WorkflowStatus.Completed) {
    res.status(400).json({ message: "Workflow is not completed yet" });
    return;
  }

  res.status(200).json({
    workflowId: workflow.workflowId,
    status: workflow.status,
    finalResult: workflow.finalResult,
  });
});

export default router;
