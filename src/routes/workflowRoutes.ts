import { Router } from "express";
import { AppDataSource } from "../data-source";
import { Workflow } from "../models/Workflow";
import { TaskStatus } from "../workers/taskRunner";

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

export default router;
