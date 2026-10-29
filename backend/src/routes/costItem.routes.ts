import { Router } from "express";
import * as itemController from "../controllers/costItem.controller";
import { requireRole } from "../middlewares/auth";

const router = Router({ mergeParams: true });

router.get("/", itemController.list);
router.post("/", requireRole("ENGINEER", "ADMIN"), itemController.create);
router.patch("/:itemId", requireRole("ENGINEER", "ADMIN"), itemController.update);
router.delete("/:itemId", requireRole("ENGINEER", "ADMIN"), itemController.remove);

export default router;