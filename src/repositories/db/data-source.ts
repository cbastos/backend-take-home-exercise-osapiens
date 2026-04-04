import { DataSource } from "typeorm";
import { Task } from "./Task";
import { Result } from "./Result";
import { Workflow } from "./Workflow";

export const AppDataSource = new DataSource({
  type: "sqlite",
  database: "src/repositories/db/database.sqlite",
  dropSchema: true,
  entities: [Task, Result, Workflow],
  synchronize: true,
  logging: false,
});
