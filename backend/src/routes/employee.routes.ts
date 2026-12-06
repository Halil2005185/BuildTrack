import { Router } from "express";
import * as employeeController from "../controllers/employee.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

// Only engineers (and admins) manage employees. Each one only sees their own employees.
router.use(requireAuth, requireRole("ENGINEER", "ADMIN"));

router.get("/", employeeController.list);
router.post("/", employeeController.create);
router.patch("/:employeeId/password", employeeController.resetPassword);
router.delete("/:employeeId", employeeController.remove);

export default router;
