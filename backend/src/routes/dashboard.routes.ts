import { Router } from "express";
import * as dashboardController from "../controllers/dashboard.controller";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/", requireAuth, dashboardController.get);

export default router;