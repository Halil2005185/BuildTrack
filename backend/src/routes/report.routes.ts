import express, { Router } from "express";
import * as reportController from "../controllers/report.controller";
import { requireRole } from "../middlewares/auth";
import { REPORT_WRITERS } from "../constants/roles";

const router = Router({ mergeParams: true });
const canWrite = requireRole(...REPORT_WRITERS);

router.get("/", reportController.list);
router.get("/between", reportController.listBetween);
router.post("/", canWrite, reportController.create);
router.patch("/:reportId", canWrite, reportController.update);
router.delete("/:reportId", canWrite, reportController.remove);

router.get("/:reportId/photos/:photoId", reportController.getPhoto);
router.post("/:reportId/photos", canWrite, express.raw({ type: "image/jpeg", limit: "5mb" }), reportController.addPhoto);
router.delete("/:reportId/photos/:photoId", canWrite, reportController.removePhoto);

export default router;