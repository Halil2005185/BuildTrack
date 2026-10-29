import { Router } from "express";
import * as stageController from "../controllers/stage.controller";
import { requireRole } from "../middlewares/auth";

const router = Router({ mergeParams: true });
const canEdit = requireRole("ENGINEER", "ADMIN");

router.get("/", stageController.list);
router.patch("/:stageId", canEdit, stageController.update);

router.patch("/:stageId/floors", canEdit, stageController.setAllFloors);
router.patch("/:stageId/floors/:floorNumber", canEdit, stageController.setFloor);

router.get("/:stageId/costs", stageController.listCosts);
router.post("/:stageId/costs", canEdit, stageController.addCost);
router.delete("/:stageId/costs/:costId", canEdit, stageController.removeCost);

export default router;