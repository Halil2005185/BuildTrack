import { Router } from "express";
import * as modelController from "../controllers/model.controller";
import { requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

// 3D models of the project's buildings (one IFC file per building).
const router = Router({ mergeParams: true });
const canEdit = requireRole(...MANAGERS);

router.get("/", modelController.list);
router.post("/", canEdit, modelController.importBuildings);
router.get("/:buildingId", modelController.download);
router.put("/:buildingId", canEdit, modelController.upload);
router.delete("/:buildingId", canEdit, modelController.remove);

export default router;
