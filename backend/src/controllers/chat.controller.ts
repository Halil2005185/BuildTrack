import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as chatService from "../services/chat.service";
import { chatSchema } from "../validators/chat.validator";

// GET /chat: is there an AI, and which one
export const status = asyncHandler(async (req: Request, res: Response) => {
    res.json(chatService.getChatStatus());
});

// POST /chat { question, projectId?, guide, history }
export const ask = asyncHandler(async (req: Request, res: Response) => {
    res.json({ answer: await chatService.answer(req.user!, chatSchema.parse(req.body)) });
});
