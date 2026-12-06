import { Router } from "express";
import asyncHandler from "express-async-handler";
import { query } from "../config/db";
import authRoutes from "./auth.routes";
import projectRoutes from "./project.routes";
import dashboardRoutes from "./dashboard.routes";
import employeeRoutes from "./employee.routes";   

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
router.use("/employees", employeeRoutes);          
export default router;