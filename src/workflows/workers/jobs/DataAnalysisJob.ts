import { Job } from "./Job";
import { TaskModel } from "../../../repositories/models";
import booleanWithin from "@turf/boolean-within";
import { Feature, Polygon } from "geojson";
import countryMapping from "./world_data.json";

export class DataAnalysisJob implements Job {
  async run(task: TaskModel, _dependencyOutput?: unknown): Promise<string> {
    console.log(`Running data analysis for task ${task.taskId}...`);

    const inputGeometry: Feature<Polygon> = JSON.parse(task.geoJson);

    for (const countryFeature of countryMapping.features) {
      if (
        countryFeature.geometry.type === "Polygon" ||
        countryFeature.geometry.type === "MultiPolygon"
      ) {
        const isWithin = booleanWithin(
          inputGeometry,
          countryFeature as Feature<Polygon>,
        );
        if (isWithin) {
          console.log(
            `The polygon is within ${countryFeature.properties?.name}`,
          );
          return countryFeature.properties?.name;
        }
      }
    }
    return "No country found";
  }
}
