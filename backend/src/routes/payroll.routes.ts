import { Router } from "express";
import * as payrollController from "../controllers/payroll.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

// Only the company admin sees and sets what people earn.
const router = Router();

router.use(requireAuth, requireRole("COMPANY_ADMIN"));
router.get("/", payrollController.get);
router.put("/rates", payrollController.setRates);

export default router;
