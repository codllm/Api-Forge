import { Router } from "express";
import { authentication } from "../middleware/auth.js";
import {
  createWorkspace,
  deleteWorkspace,
  getAllWorkspaces,
  getWorkspaceById,
  updateWorkspace,
} from "../controllers/workspace.controller.js";

const router = Router();

router.use(authentication);
router.get("/workspaces", getAllWorkspaces);
router.get("/workspaces/:id", getWorkspaceById);
router.post("/workspaces", createWorkspace);
router.patch("/workspaces/:id", updateWorkspace);
router.delete("/workspaces/:id", deleteWorkspace);

export default router;
