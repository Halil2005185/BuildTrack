import { Router } from "express";
import * as projectController from "../controllers/project.controller";
import * as projectEmployeeController from "../controllers/projectEmployee.controller";
import { requireAuth, requireRole } from "../middlewares/auth";
import { MANAGERS, PROJECT_VIEWERS } from "../constants/roles";
import costItemRoutes from "./costItem.routes";           
import stageRoutes from "./stage.routes";                  
import reportRoutes from "./report.routes";
import { projectAttendanceRoutes } from "./attendance.routes";
import buildingRoutes from "./building.routes";
import modelRoutes from "./model.routes";
import designRoutes from "./design.routes";
import planRoutes from "./plan.routes";                

const router = Router();
const canOpen = requireRole(...PROJECT_VIEWERS);   // employees only get the reports, the plans and their attendance

router.use(requireAuth);
router.use("/:projectId/items", canOpen, costItemRoutes);           
router.use("/:projectId/stages", canOpen, stageRoutes);     
router.use("/:projectId/reports", reportRoutes);
router.use("/:projectId/attendance", projectAttendanceRoutes);
router.get("/:projectId/employees", requireRole(...MANAGERS), projectEmployeeController.list);
router.get("/:projectId/employees/ids", requireRole(...MANAGERS), projectEmployeeController.listIds);
router.put("/:projectId/employees", requireRole(...MANAGERS), projectEmployeeController.set);
router.use("/:projectId/buildings", canOpen, buildingRoutes);
router.use("/:projectId/models", canOpen, modelRoutes);
router.use("/:projectId/designs", canOpen, designRoutes);   
router.use("/:projectId/plans", planRoutes);
router.get("/:id/health", canOpen, projectController.health);            
router.get("/", projectController.list);
router.get("/archived", requireRole(...MANAGERS), projectController.listArchived);
router.post("/:id/restore", requireRole(...MANAGERS), projectController.restore);
router.get("/:id", projectController.getOne);
router.post("/", requireRole(...MANAGERS), projectController.create);
router.patch("/:id", requireRole(...MANAGERS), projectController.update);
router.delete("/:id", requireRole(...MANAGERS), projectController.remove);

export default router;