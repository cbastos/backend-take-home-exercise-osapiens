import express from "express";
import analysisRoutes from "./routes/analysisRoutes";
import defaultRoute from "./routes/defaultRoute";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/analysis", analysisRoutes);
  app.use("/", defaultRoute);
  return app;
}
