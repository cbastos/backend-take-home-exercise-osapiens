import express from "express";
import analysisRoutes from "./routes/api/v1/analysis/index";
import defaultRoute from "./routes/api/index";
import workflowsRoutes from "./routes/api/v1/workflows/index";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/", defaultRoute);
  app.use("/analysis", analysisRoutes);
  app.use("/workflow", workflowsRoutes);
  return app;
}
