import "dotenv/config";

// The AI behind the help chat. Changing the provider only needs other values in .env.
const providers = {
    gemini: { name: "Google Gemini", model: "gemini-3.5-flash-lite" },
    claude: { name: "Claude", model: "claude-haiku-5-5" },
};
export type AiProvider = keyof typeof providers;

const wanted = (process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
const provider = wanted in providers ? (wanted as AiProvider) : null;
const apiKey = process.env.AI_API_KEY?.trim() ?? "";

if (apiKey && !provider) console.warn(`⚠️ AI_PROVIDER "${wanted}" is not known. Use gemini or claude.`);

/** null = no key yet: the chat only gives its ready answers. */
export const ai = provider && apiKey
    ? {
        provider,
        apiKey,
        name: providers[provider].name,
        model: process.env.AI_MODEL?.trim() || providers[provider].model,
        dailyLimit: Number(process.env.AI_DAILY_LIMIT) || 30,
    }
    : null;
