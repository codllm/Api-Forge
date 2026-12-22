import { Router } from "express";
import { authentication } from "../middleware/auth.js";
import {
  createTestCase,
  deleteTestCase,
  getTestCases,
  runTestCase,
  updateTestCase,
} from "../controllers/test.controller.js";

const router = Router();

router.use(authentication);

router.post(
  "/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/test-cases",
  createTestCase,
);
router.get(
  "/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/test-cases",
  getTestCases,
);
router.patch(
  "/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/test-cases/:testCaseId",
  updateTestCase,
);
router.delete(
  "/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/test-cases/:testCaseId",
  deleteTestCase,
);
router.post(
  "/workspaces/:workspaceId/collections/:collectionId/requests/:requestId/test-cases/:testCaseId/run",
  runTestCase,
);

export default router;
