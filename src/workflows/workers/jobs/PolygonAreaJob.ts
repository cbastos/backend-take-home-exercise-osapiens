import area from "@turf/area";
import {
  Feature,
  GeoJsonProperties,
  Geometry,
  MultiPolygon,
  Polygon,
} from "geojson";
import { Job } from "./Job";
import { TaskModel } from "../../../repositories/models";

type PolygonLikeFeature = Feature<Polygon | MultiPolygon, GeoJsonProperties>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPolygonLikeGeometry(
  geometry: unknown,
): geometry is Polygon | MultiPolygon {
  return (
    isObject(geometry) &&
    typeof geometry.type === "string" &&
    (geometry.type === "Polygon" || geometry.type === "MultiPolygon")
  );
}

function toPolygonFeature(geoJson: unknown): PolygonLikeFeature {
  if (!isObject(geoJson) || typeof geoJson.type !== "string") {
    throw new Error("GeoJSON payload must be an object with a valid type.");
  }

  if (geoJson.type !== "Feature") {
    throw new Error("GeoJSON payload must be a Feature.");
  }

  const feature = geoJson as unknown as Feature<Geometry, GeoJsonProperties>;
  if (!isPolygonLikeGeometry(feature.geometry)) {
    throw new Error(
      "GeoJSON Feature geometry must be Polygon or MultiPolygon.",
    );
  }
  return feature as PolygonLikeFeature;
}

export class PolygonAreaJob implements Job {
  async run(
    task: TaskModel,
    _dependencyOutput?: unknown,
  ): Promise<{ areaSquareMeters: number }> {
    console.log(`Calculating polygon area for task ${task.taskId}...`);

    let parsedGeoJson: unknown;
    try {
      parsedGeoJson = JSON.parse(task.geoJson);
    } catch {
      throw new Error("Task geoJson is not valid JSON.");
    }

    const polygonFeature = toPolygonFeature(parsedGeoJson);
    const areaSquareMeters = area(polygonFeature);

    if (!Number.isFinite(areaSquareMeters) || areaSquareMeters < 0) {
      throw new Error("Calculated area is invalid.");
    }

    return { areaSquareMeters };
  }
}
