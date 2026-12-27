import { Router } from "express";
import * as payrollController from "../controllers/payroll.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

// Only the company admin sees and sets what people earn.
const router = Router();

router.use(requireAuth, requireRole("COMPANY_ADMIN"));
router.get("/", payrollController.get);
router.get("/ids", payrollController.getIds);
router.get("/all", payrollController.getAll);
router.put("/rates", payrollController.setRates);
router.put("/rules", payrollController.setRules);
router.post("/close", payrollController.close);
router.post("/open", payrollController.open);

export default router;
