import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);

export const chatSchema = z.object({
    question: text(500),
    projectId: z.string().uuid("Invalid project id").optional(),   // the project that is open
    guide: z.string().max(40_000),                                 // the ready answers of the help chat
    history: z.array(z.object({ question: text(500), answer: text(4000) })).max(4),
});

export type ChatInput = z.infer<typeof chatSchema>;
