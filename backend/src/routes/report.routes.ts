import { Router } from "express";
import * as reportController from "../controllers/report.controller";
import { requireRole } from "../middlewares/auth";
import { REPORT_WRITERS } from "../constants/roles";

const router = Router({ mergeParams: true });
const canWrite = requireRole(...REPORT_WRITERS);

router.get("/", reportController.list);
router.post("/", canWrite, reportController.create);
router.patch("/:reportId", canWrite, reportController.update);
router.delete("/:reportId", canWrite, reportController.remove);

export default router;