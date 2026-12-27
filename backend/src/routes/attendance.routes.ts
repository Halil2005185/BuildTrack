import { Router } from "express";
import * as attendanceController from "../controllers/attendance.controller";
import { requireAuth, requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

const canManage = requireRole(...MANAGERS);
const isWorker = requireRole("EMPLOYEE");

// /projects/:projectId/attendance
export const projectAttendanceRoutes = Router({ mergeParams: true });
projectAttendanceRoutes.get("/", canManage, attendanceController.getDay);
projectAttendanceRoutes.get("/ids", canManage, attendanceController.getDayIds);
projectAttendanceRoutes.get("/at-work", canManage, attendanceController.getAtWork);
projectAttendanceRoutes.post("/code", canManage, attendanceController.createCode);
projectAttendanceRoutes.put("/hours", canManage, attendanceController.setWorkHours);
projectAttendanceRoutes.put("/records", canManage, attendanceController.saveByHand);
projectAttendanceRoutes.get("/me", isWorker, attendanceController.listMine);
projectAttendanceRoutes.delete("/:recordId", canManage, attendanceController.removeRecord);

// /attendance/:code, opened by scanning the QR code
export const scanRoutes = Router();
scanRoutes.use(requireAuth, isWorker);
scanRoutes.get("/:code", attendanceController.openCode);
scanRoutes.post("/:code", attendanceController.scan);
