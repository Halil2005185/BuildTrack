import { api } from "./client";

export interface ChatStatus {
    enabled: boolean;
    /** "Google Gemini" or "Claude" */
    name: string | null;
    /** Messages this person can still send. */
    left: number | null;
}

// GET /chat
export async function getChatStatus() {
    const res = await api.get<ChatStatus>("/chat");
    return res.data;
}

export interface ChatQuestion {
    question: string;
    projectId?: string;
    guide: string;
    history: { question: string; answer: string }[];
}

// POST /chat
export async function askChat(data: ChatQuestion) {
    const res = await api.post<{ answer: string }>("/chat", data);
    return res.data.answer;
}
