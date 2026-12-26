import { ai } from "../config/ai";
import { AppError } from "../utils/AppError";

export interface ChatMessage {
    from: "user" | "assistant";
    text: string;
}

const MAX_ANSWER_TOKENS = 2000;
const TIMEOUT = 30_000;

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res.json();
}

async function askGemini(model: string, apiKey: string, instructions: string, messages: ChatMessage[]): Promise<string> {
    const data = await post(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { "x-goog-api-key": apiKey },
        {
            system_instruction: { parts: [{ text: instructions }] },
            contents: messages.map((m) => ({ role: m.from === "user" ? "user" : "model", parts: [{ text: m.text }] })),
            generationConfig: { maxOutputTokens: MAX_ANSWER_TOKENS },
        }
    );
    const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
    return parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
}

async function askClaude(model: string, apiKey: string, instructions: string, messages: ChatMessage[]): Promise<string> {
    const data = await post(
        "https://api.anthropic.com/v1/messages",
        { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        {
            model,
            max_tokens: MAX_ANSWER_TOKENS,
            system: instructions,
            messages: messages.map((m) => ({ role: m.from, content: m.text })),
            output_config: { effort: "low" },
        }
    );
    const blocks: { type: string; text?: string }[] = data.content ?? [];
    return blocks.filter((block) => block.type === "text").map((block) => block.text ?? "").join("");
}

/** Sends the conversation to the AI and returns its answer. */
export async function askAi(instructions: string, messages: ChatMessage[]): Promise<string> {
    if (!ai) throw new AppError("The AI assistant is not set up", 503);
    try {
        const ask = ai.provider === "gemini" ? askGemini : askClaude;
        const answer = (await ask(ai.model, ai.apiKey, instructions, messages)).trim();
        if (!answer) throw new Error("Empty answer");
        return answer;
    } catch (err) {
        console.error(`AI (${ai.provider}, ${ai.model}):`, (err as Error).message);   // never the key
        throw new AppError("The AI assistant is not available right now", 502);
    }
}
