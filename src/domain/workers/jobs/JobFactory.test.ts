import { getJobForTaskType } from "./JobFactory";
import { DataAnalysisJob } from "./DataAnalysisJob";
import { EmailNotificationJob } from "./EmailNotificationJob";
import { PolygonAreaJob } from "./PolygonAreaJob";
import { ReportGenerationJob } from "./ReportGenerationJob";

describe("JobFactory", () => {
  it("returns PolygonAreaJob for polygonArea task type", () => {
    const job = getJobForTaskType("polygonArea");

    expect(job).toBeInstanceOf(PolygonAreaJob);
  });

  it("returns DataAnalysisJob for analysis task type", () => {
    const job = getJobForTaskType("analysis");

    expect(job).toBeInstanceOf(DataAnalysisJob);
  });

  it("returns EmailNotificationJob for notification task type", () => {
    const job = getJobForTaskType("notification");

    expect(job).toBeInstanceOf(EmailNotificationJob);
  });

  it("returns ReportGenerationJob when dependencies are provided", () => {
    const job = getJobForTaskType("reportGeneration", {
      taskRepository: {} as any,
      resultRepository: {} as any,
    });

    expect(job).toBeInstanceOf(ReportGenerationJob);
  });

  it("throws for unknown task type", () => {
    expect(() => getJobForTaskType("unknown")).toThrow(
      "No job found for task type: unknown",
    );
  });
});
