import { Router } from "express";
import { authentication } from "../middleware/auth.js";
import {
  createApiRequest,
  deleteApiRequest,
  executeSavedRequest,
  executeUnsavedRequest,
  getApiRequestById,
  getApiRequests,
  getExecutions,
  updateApiRequest,
} from "../controllers/apiRequestController.js";

const router = Router();

router.use(authentication);

router.post("/workspaces/:workspaceId/collections/:collectionId/requests", createApiRequest);
router.get("/workspaces/:workspaceId/collections/:collectionId/requests", getApiRequests);
router.post("/workspaces/:workspaceId/collections/:collectionId/requests/execute", executeUnsavedRequest);
router.post("/workspaces/:workspaceId/collections/:collectionId/executions", executeUnsavedRequest);
router.get("/workspaces/:workspaceId/collections/:collectionId/requests/:requestId", getApiRequestById);
router.patch("/workspaces/:workspaceId/collections/:collectionId/requests/:requestId", updateApiRequest);
router.delete("/workspaces/:workspaceId/collections/:collectionId/requests/:requestId", deleteApiRequest);
router.post("/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/execute", executeSavedRequest);
router.get("/workspaces/:workspaceId/collections/:collectionId/executions", getExecutions);
router.get("/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/executions", getExecutions);

export default router;
