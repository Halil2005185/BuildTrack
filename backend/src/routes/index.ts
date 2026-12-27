import { Router } from "express";
import asyncHandler from "express-async-handler";
import { query } from "../config/db";
import authRoutes from "./auth.routes";
import projectRoutes from "./project.routes";
import dashboardRoutes from "./dashboard.routes";
import accountRoutes from "./account.routes";
import { scanRoutes } from "./attendance.routes";
import chatRoutes from "./chat.routes";
import adminRoutes from "./admin.routes";
import payrollRoutes from "./payroll.routes";
import companyRoutes from "./company.routes";
import { open as openPlan } from "../controllers/plan.controller";
import { requireAuth, requireRole } from "../middlewares/auth";   

const router = Router();

router.get(
    "/health",
    asyncHandler(async (req, res) => {
        const { rows } = await query("SELECT NOW() AS now");
        res.json({ status: "ok", database: "connected", time: rows[0].now });
    })
);

router.use("/auth", authRoutes);
router.use("/projects", projectRoutes);  
router.use("/dashboard", dashboardRoutes);
router.use("/attendance", scanRoutes);
router.use("/chat", chatRoutes);
router.use("/team", requireAuth, requireRole("COMPANY_ADMIN"), accountRoutes);   // company admin: own company
router.use("/company", requireAuth, requireRole("COMPANY_ADMIN"), companyRoutes);
router.use("/payroll", payrollRoutes);
router.get("/plans/:key", openPlan);
router.use("/admin", adminRoutes);                                              // platform admin          
export default router;