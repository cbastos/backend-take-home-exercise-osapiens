import express from "express";
import analysisRoutes from "./routes/analysisRoutes";
import defaultRoute from "./routes/defaultRoute";
import workflowRoutes from "./routes/workflowRoutes";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/analysis", analysisRoutes);
  app.use("/workflow", workflowRoutes);
  app.use("/", defaultRoute);
  return app;
}
