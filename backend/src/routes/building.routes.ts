import { Router } from "express";
import * as buildingController from "../controllers/building.controller";
import { requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

// The buildings are listed with the stages (GET /projects/:projectId/stages).
const router = Router({ mergeParams: true });
const canEdit = requireRole(...MANAGERS);

router.post("/", canEdit, buildingController.create);
router.patch("/:buildingId", canEdit, buildingController.update);
router.delete("/:buildingId", canEdit, buildingController.remove);

export default router;
