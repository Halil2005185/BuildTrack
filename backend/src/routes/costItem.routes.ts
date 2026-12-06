import { Router } from "express";
import * as itemController from "../controllers/costItem.controller";
import { requireRole } from "../middlewares/auth";
import { MANAGERS } from "../constants/roles";

const router = Router({ mergeParams: true });

router.get("/", itemController.list);
router.post("/", requireRole(...MANAGERS), itemController.create);
router.patch("/:itemId", requireRole(...MANAGERS), itemController.update);
router.delete("/:itemId", requireRole(...MANAGERS), itemController.remove);

export default router;