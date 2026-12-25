import { Router } from "express";
import * as stageController from "../controllers/stage.controller";
import { requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

const router = Router({ mergeParams: true });
const canEdit = requireRole(...MANAGERS);

router.get("/", stageController.list);
router.post("/", canEdit, stageController.create);
router.patch("/order", canEdit, stageController.reorder);   // must come before "/:stageId"
router.patch("/:stageId", canEdit, stageController.update);
router.delete("/:stageId", canEdit, stageController.remove);

router.patch("/:stageId/floors", canEdit, stageController.setAllFloors);
router.patch("/:stageId/floors/:floorNumber", canEdit, stageController.setFloor);

router.get("/:stageId/costs", stageController.listCosts);
router.post("/:stageId/costs", canEdit, stageController.addCost);
router.delete("/:stageId/costs/:costId", canEdit, stageController.removeCost);

export default router;