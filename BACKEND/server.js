import "./config.js";
import cors from "cors";
import express from "express";
import { connectionDB } from "./database/db.js";
import authRoutes from "./routes/user.auth.routes.js";
import workspaceRoutes from "./routes/user.workspace.js";
import collectionRoutes from "./routes/collection.routes.js";
import apiRequestRoutes from "./routes/apiRequest.routes.js";
import testRoutes from "./routes/test.routes.js";

const app = express();
const port = process.env.PORT || 5005;

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api", workspaceRoutes);
app.use("/api", collectionRoutes);
app.use("/api", apiRequestRoutes);
app.use("/api", testRoutes);
////////
try{
  await connectionDB();
  console.log("database connection established");
}catch(err){
  console.log("error in connecting to database");
  console.log(err);
}
//////
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.listen(port, () => console.log(`Backend running at http://localhost:${port}`));
