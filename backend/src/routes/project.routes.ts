import { Router } from "express";
import * as projectController from "../controllers/project.controller";
import { requireAuth, requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";
import costItemRoutes from "./costItem.routes";           
import stageRoutes from "./stage.routes";                  
import reportRoutes from "./report.routes";
import buildingRoutes from "./building.routes";
import modelRoutes from "./model.routes";
import designRoutes from "./design.routes";                

const router = Router();

router.use(requireAuth);
router.use("/:projectId/items", costItemRoutes);           
router.use("/:projectId/stages", stageRoutes);     
router.use("/:projectId/reports", reportRoutes);
router.use("/:projectId/buildings", buildingRoutes);
router.use("/:projectId/models", modelRoutes);
router.use("/:projectId/designs", designRoutes);   
router.get("/:id/health", projectController.health);            
router.get("/", projectController.list);
router.get("/:id", projectController.getOne);
router.post("/", requireRole(...MANAGERS), projectController.create);
router.patch("/:id", requireRole(...MANAGERS), projectController.update);
router.delete("/:id", requireRole(...MANAGERS), projectController.remove);

export default router;