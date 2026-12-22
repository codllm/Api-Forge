import { Router } from "express";
import { authentication } from "../middleware/auth.js";
import {
  createCollection,
  deleteCollection,
  getCollectionById,
  getCollections,
  updateCollection,
} from "../controllers/collection.controller.js";

const router = Router();

router.use(authentication);
router.post("/workspaces/:workspaceId/collections", createCollection);
router.get("/workspaces/:workspaceId/collections", getCollections);
router.get("/workspaces/:workspaceId/collections/:collectionId", getCollectionById);
router.patch("/workspaces/:workspaceId/collections/:collectionId", updateCollection);
router.delete("/workspaces/:workspaceId/collections/:collectionId", deleteCollection);

export default router;
