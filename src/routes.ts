import express from "express";
import defaultRoute from "./routes/api/index";
import workflowsRoutes from "./routes/api/v1/workflows/index";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/", defaultRoute);
  app.use("/api/v1/workflows", workflowsRoutes);
  return app;
}
