import { Router } from "express";
import * as designController from "../controllers/design.controller";
import { requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

// Realistic designs of the buildings (one GLB file per building).
const router = Router({ mergeParams: true });
const canEdit = requireRole(...MANAGERS);

router.get("/", designController.list);
router.get("/:buildingId", designController.download);
router.put("/:buildingId", canEdit, designController.upload);
router.delete("/:buildingId", canEdit, designController.remove);

export default router;
