import fs from "fs";
import path from "path";
import yaml from "js-yaml";

export interface WorkflowStep {
  taskType: string;
  stepNumber: number;
  dependsOn?: number;
}

export interface WorkflowDefinition {
  name: string;
  steps: WorkflowStep[];
}

const workflowTemplateFiles: Record<string, string> = {
  fullPipeline: "full_pipeline.yml",
  dependencyChain: "dependency_chain.yml",
  polygonOnly: "polygon_only.yml",
};

export class WorkflowTemplateRepository {
  constructor(
    private specsDirectory = path.join(__dirname, "./workflowSpecs"),
  ) {}

  find(type: string): WorkflowDefinition | null {
    const fileName = workflowTemplateFiles[type];
    if (!fileName) {
      return null;
    }

    const templatePath = path.join(this.specsDirectory, fileName);
    const fileContent = fs.readFileSync(templatePath, "utf8");
    return yaml.load(fileContent) as WorkflowDefinition;
  }
}
