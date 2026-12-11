// Browserbase runs in the cloud, so it can never reach these hosts
export const PRIVATE_HOST = /^(localhost|127\.|0\.0\.0\.0$|\[?::1\]?$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i;

// True when the URL is http(s) and reachable from a cloud browser (not localhost / a private network)
export function isPublicUrl(value?: string | null) {
    if (!value) return false;
    try {
        const url = new URL(value.trim());
        return ["http:", "https:"].includes(url.protocol) && !PRIVATE_HOST.test(url.hostname);
    } catch {
        return false;
    }
}

export const TARGET_URL_HINT = "Use your deployed URL or an ngrok tunnel — Browserbase runs in the cloud and can't reach localhost.";
