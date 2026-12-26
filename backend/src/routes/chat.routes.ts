import express, { Router } from "express";
import * as chatController from "../controllers/chat.controller";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);
router.get("/", chatController.status);
router.post("/", chatController.ask);
router.post("/voice", express.raw({ type: "audio/wav", limit: "1200kb" }), chatController.listen);   // 30 seconds are 960 KB

export default router;
