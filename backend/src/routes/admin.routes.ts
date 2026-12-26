import { Router } from "express";
import * as companyController from "../controllers/company.controller";
import { requireAuth, requireRole } from "../middlewares/auth";
import accountRoutes from "./account.routes";

// Platform admin only.
const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/companies", companyController.list);
router.post("/companies", companyController.create);
router.get("/companies/:companyId", companyController.getOne);
router.patch("/companies/:companyId", companyController.update);
router.delete("/companies/:companyId", companyController.remove);

router.get("/companies/:companyId/ai-packages", companyController.listAiPackages);
router.post("/companies/:companyId/ai-packages", companyController.addAiPackage);

router.use("/companies/:companyId/accounts", accountRoutes);

export default router;
