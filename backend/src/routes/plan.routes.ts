import { Router } from "express";
import * as planController from "../controllers/plan.controller";
import { requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

// PDF plans: everyone on the project opens them, also the workers on the site.
const router = Router({ mergeParams: true });
const canEdit = requireRole(...MANAGERS);

router.get("/", planController.list);
router.post("/", canEdit, planController.upload);
router.delete("/:planId", canEdit, planController.remove);
router.post("/:planId/key", planController.createKey);

export default router;
