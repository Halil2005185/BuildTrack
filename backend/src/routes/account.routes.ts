import { Router } from "express";
import * as accountController from "../controllers/account.controller";

// Account routes, used in two places (see routes/index.ts):
//   /api/team                                  (company admin, own company)
//   /api/admin/companies/:companyId/accounts   (platform admin, any company)
const router = Router({ mergeParams: true });

router.get("/", accountController.list);
router.get("/ai", accountController.aiBalance);
router.post("/", accountController.create);
router.patch("/:accountId", accountController.update);
router.patch("/:accountId/password", accountController.resetPassword);
router.post("/:accountId/ai-reset", accountController.resetAiUsage);
router.delete("/:accountId", accountController.remove);

export default router;
