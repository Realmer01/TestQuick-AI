import { clearGithubCookies, getGithubToken } from "@/lib/github";
import { NextRequest, NextResponse } from "next/server";

// Only report whether GitHub is connected — never expose the httpOnly token to the browser.
// Verifies the token with GitHub so an expired/revoked one sends the user back to "Setup".
export async function GET(req: NextRequest) {
    const token = await getGithubToken();

    if (!token) {
        return NextResponse.json({ connected: false })
    }

    const res = await fetch('https://api.github.com/user', {
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json'
        }
    });

    if (res.status === 401) {
        const response = NextResponse.json({ connected: false });
        clearGithubCookies(response);
        return response;
    }

    // Any other GitHub hiccup: assume still connected rather than forcing a reconnect
    return NextResponse.json({ connected: true })
}
