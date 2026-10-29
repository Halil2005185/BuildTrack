import { Router } from "express";
import * as projectController from "../controllers/project.controller";
import { requireAuth, requireRole } from "../middlewares/auth";
import costItemRoutes from "./costItem.routes";           
import stageRoutes from "./stage.routes";                  
import reportRoutes from "./report.routes";                

const router = Router();

router.use(requireAuth);
router.use("/:projectId/items", costItemRoutes);           
router.use("/:projectId/stages", stageRoutes);     
router.use("/:projectId/reports", reportRoutes);   
router.get("/:id/health", projectController.health);            
router.get("/", projectController.list);
router.get("/:id", projectController.getOne);
router.post("/", requireRole("ENGINEER", "ADMIN"), projectController.create);
router.patch("/:id", requireRole("ENGINEER", "ADMIN"), projectController.update);
router.delete("/:id", requireRole("ENGINEER", "ADMIN"), projectController.remove);

export default router;