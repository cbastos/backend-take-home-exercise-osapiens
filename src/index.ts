import "reflect-metadata";
import { taskWorker } from "./workflows/workers/taskWorker";
import { AppDataSource } from "./repositories/db/data-source"; // Import the DataSource instance
import { createApp } from "./routes";

const app = createApp();

AppDataSource.initialize()
  .then(() => {
    // Start the worker after successful DB connection
    void taskWorker();

    app.listen(3000, () => {
      console.log("Server is running at http://localhost:3000");
    });
  })
  .catch((error) => console.log(error));
