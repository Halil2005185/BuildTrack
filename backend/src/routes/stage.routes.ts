import { Router } from "express";
import * as stageController from "../controllers/stage.controller";
import { requireRole } from "../middlewares/auth";

const router = Router({ mergeParams: true });
const canEdit = requireRole("ENGINEER", "ADMIN");
const canRecordWork = requireRole("ENGINEER", "ADMIN", "EMPLOYEE");   // floors and costs

router.get("/", stageController.list);
router.post("/", canEdit, stageController.create);
router.patch("/order", canEdit, stageController.reorder);   // must come before "/:stageId"
router.patch("/:stageId", canEdit, stageController.update);
router.delete("/:stageId", canEdit, stageController.remove);

router.patch("/:stageId/floors", canRecordWork, stageController.setAllFloors);
router.patch("/:stageId/floors/:floorNumber", canRecordWork, stageController.setFloor);

router.get("/:stageId/costs", stageController.listCosts);
router.post("/:stageId/costs", canRecordWork, stageController.addCost);
router.delete("/:stageId/costs/:costId", canRecordWork, stageController.removeCost);

export default router;