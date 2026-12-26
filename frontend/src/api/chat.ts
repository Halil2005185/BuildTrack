import { api } from "./client";

export interface ChatStatus {
    enabled: boolean;
    /** "Google Gemini" or "Claude" */
    name: string | null;
    /** Messages this person can still send. */
    left: number | null;
    /** Can the server turn speech into text? */
    voice: boolean;
}

// GET /chat
export async function getChatStatus() {
    const res = await api.get<ChatStatus>("/chat");
    return res.data;
}

// POST /chat/voice: what was said in a WAV recording, in the language that was spoken
export async function transcribe(recording: Blob) {
    const res = await api.post<{ text: string }>("/chat/voice", recording, { headers: { "Content-Type": "audio/wav" } });
    return res.data.text;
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
