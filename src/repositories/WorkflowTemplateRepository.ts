import fs from "fs";
import path from "path";
import yaml from "js-yaml";

export interface WorkflowStep {
  taskType: string;
  stepNumber: number;
  dependsOn?: number;
}

interface WorkflowDefinitionData {
  name: string;
  steps: WorkflowStep[];
}

export class WorkflowDefinition {
  constructor(
    public name: string,
    public steps: WorkflowStep[],
  ) {}

  getSortedSteps(): WorkflowStep[] {
    return [...this.steps].sort((a, b) => a.stepNumber - b.stepNumber);
  }
}

const workflowTemplateFiles: Record<string, string> = {
  fullPipeline: "full_pipeline.yml",
  dependencyChain: "dependency_chain.yml",
  polygonOnly: "polygon_only.yml",
};

export class WorkflowTemplateRepository {
  constructor(private specsDirectory = path.join(__dirname, "./files")) {}

  find(type: string): WorkflowDefinition | null {
    const fileName = workflowTemplateFiles[type];
    if (!fileName) {
      return null;
    }

    const templatePath = path.join(this.specsDirectory, fileName);
    const fileContent = fs.readFileSync(templatePath, "utf8");
    const rawDefinition = yaml.load(fileContent) as WorkflowDefinitionData;
    return new WorkflowDefinition(rawDefinition.name, rawDefinition.steps);
  }
}
