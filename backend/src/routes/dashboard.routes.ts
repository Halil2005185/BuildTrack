import { Router } from "express";
import * as dashboardController from "../controllers/dashboard.controller";
import { requireAuth, requireRole } from "../middlewares/auth";
import { PROJECT_VIEWERS } from "../constants/roles";

const router = Router();

router.get("/", requireAuth, requireRole(...PROJECT_VIEWERS), dashboardController.get);

export default router;