import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as chatService from "../services/chat.service";
import { chatSchema } from "../validators/chat.validator";

// GET /chat: can this person ask the AI, and how many messages are left
export const status = asyncHandler(async (req: Request, res: Response) => {
    res.json(await chatService.getChatStatus(req.user!));
});

// POST /chat { question, projectId?, guide, history }
export const ask = asyncHandler(async (req: Request, res: Response) => {
    res.json({ answer: await chatService.answer(req.user!, chatSchema.parse(req.body)) });
});
