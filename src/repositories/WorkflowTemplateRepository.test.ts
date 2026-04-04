import { WorkflowTemplateRepository } from "./WorkflowTemplateRepository";

describe("WorkflowTemplateRepository", () => {
  describe("when the workflow template type exists", () => {
    it("returns the parsed workflow definition from yaml files", () => {
      const repository = new WorkflowTemplateRepository();

      const definition = repository.find("fullPipeline");

      expect(definition).not.toBeNull();
      expect(definition?.name).toBe("full_pipeline");
      expect(definition?.steps.length).toBeGreaterThan(0);
    });

    it("returns steps sorted by step number using getSortedSteps()", () => {
      const repository = new WorkflowTemplateRepository();

      const definition = repository.find("fullPipeline");
      const sortedSteps = definition?.getSortedSteps() ?? [];

      expect(sortedSteps.map((step) => step.stepNumber)).toEqual([1, 2, 3, 4]);
    });
  });

  describe("when the workflow template type does not exist", () => {
    it("returns null", () => {
      const repository = new WorkflowTemplateRepository();

      const definition = repository.find("missingType");

      expect(definition).toBeNull();
    });
  });
});
