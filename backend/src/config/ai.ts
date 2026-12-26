import "dotenv/config";

// The AI behind the help chat. Changing the provider only needs other values in .env.
// The prices are USD per million tokens (December 2026), to estimate what each company costs. The real bill is at the provider.
const providers = {
    gemini: { name: "Google Gemini", model: "gemini-3.5-flash-lite", inputPrice: 0.3, outputPrice: 2.5 },
    claude: { name: "Claude", model: "claude-haiku-5-5", inputPrice: 0.1, outputPrice: 0.5 },
};
export type AiProvider = keyof typeof providers;

const wanted = (process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
const provider = wanted in providers ? (wanted as AiProvider) : null;
const number = (value: string | undefined, other: number) => (value?.trim() && Number.isFinite(Number(value)) ? Number(value) : other);
const apiKey = process.env.AI_API_KEY?.trim() ?? "";

if (apiKey && !provider) console.warn(`⚠️ AI_PROVIDER "${wanted}" is not known. Use gemini or claude.`);

// Turning speech into text needs a Gemini key: Claude doesn't listen to sound.
// With AI_PROVIDER=claude, put a Gemini key in VOICE_API_KEY to have the microphone.
const voiceKey = process.env.VOICE_API_KEY?.trim() || (provider === "gemini" ? apiKey : "");
/** null = no microphone in the chat. */
export const voice = voiceKey ? { apiKey: voiceKey, model: providers.gemini.model } : null;

/** null = no key yet: the chat only gives its ready answers. */
export const ai = provider && apiKey
    ? {
        provider,
        apiKey,
        name: providers[provider].name,
        model: process.env.AI_MODEL?.trim() || providers[provider].model,
        // Another AI_MODEL has other prices: set them too.
        inputPrice: number(process.env.AI_INPUT_PRICE, providers[provider].inputPrice),
        outputPrice: number(process.env.AI_OUTPUT_PRICE, providers[provider].outputPrice),
    }
    : null;
