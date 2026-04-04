import express from "express";
import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import swaggerUi from "swagger-ui-express";

const router = express.Router();
const staticPath = path.join(__dirname, "../../public");
router.use("/public", express.static(staticPath));

const openApiPath = path.join(__dirname, "../../docs/openapi.yaml");
const openApiDocument = yaml.load(
  fs.readFileSync(openApiPath, "utf8"),
) as object;

router.use(
  "/",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    explorer: true,
    swaggerOptions: {
      displayRequestDuration: true,
    },
  }),
);

export default router;
