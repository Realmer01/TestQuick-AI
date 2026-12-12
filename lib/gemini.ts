import { GenerateContentParameters, GenerateContentResponse, GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
});

// Tried in order. The primary model regularly returns 503 "high demand", and a slow
// success can take 100s+, so each attempt is time-boxed and we move on to the next model.
type ModelAttempt = { model: string; timeoutMs: number };

const MODEL_CHAIN: ModelAttempt[] = [
    { model: "gemini-3.1-flash-lite", timeoutMs: 40_000 },
    { model: "gemini-flash-lite-latest", timeoutMs: 60_000 },
    { model: "gemini-2.5-flash", timeoutMs: 60_000 },
];

// Playwright scripts need closer instruction-following than the lite models give (they repeat
// mistakes the prompt warns about), so scripts start with the stronger model. Kept under ~150s
// in total so the browser run still fits in the route's 300s limit.
export const SCRIPT_MODEL_CHAIN: ModelAttempt[] = [
    { model: "gemini-2.5-flash", timeoutMs: 70_000 },
    { model: "gemini-3.1-flash-lite", timeoutMs: 40_000 },
    { model: "gemini-flash-lite-latest", timeoutMs: 40_000 },
];

// Overloaded, rate-limited, server errors, or a retired model name — another model may work.
// Anything else (bad request, invalid key, safety block) fails the same way on every model.
const FALLBACK_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

function shouldTryNextModel(error: any) {
    const status = typeof error?.status === "number"
        ? error.status
        : Number((String(error?.message ?? "").match(/"code":\s*(\d{3})/) || [])[1]);
    if (status) return FALLBACK_STATUSES.has(status);
    // No HTTP status: timeouts and dropped connections
    return /abort|timeout|timed out|fetch failed|ECONNRESET|socket/i.test(`${error?.name} ${error?.message}`);
}

export async function generateWithFallback(
    params: Omit<GenerateContentParameters, "model">,
    chain: ModelAttempt[] = MODEL_CHAIN
): Promise<{ response: GenerateContentResponse; model: string }> {
    let lastError: unknown;

    for (const { model, timeoutMs } of chain) {
        try {
            const response = await ai.models.generateContent({
                ...params,
                model,
                config: {
                    ...params.config,
                    // One attempt per model — falling back is faster than retrying an overloaded one
                    httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } },
                },
            });
            return { response, model };
        } catch (error) {
            lastError = error;
            if (!shouldTryNextModel(error)) throw error;
            console.warn(`Gemini model ${model} unavailable, trying the next model`);
        }
    }

    throw lastError;
}
