import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const GH_TOKEN_COOKIE = "gh_token";
// Clerk userId the token was connected by — stops a token leaking to another account on a shared browser
export const GH_OWNER_COOKIE = "gh_owner";
// CSRF protection for the OAuth round trip
export const GH_STATE_COOKIE = "gh_oauth_state";

const baseCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
};

// Returns the GitHub token only if it belongs to the currently signed-in user
export async function getGithubToken() {
    const { userId } = await auth();
    const cookieStore = await cookies();
    const token = cookieStore.get(GH_TOKEN_COOKIE)?.value;
    const owner = cookieStore.get(GH_OWNER_COOKIE)?.value;

    if (!userId || !token || owner !== userId) return null;
    return token;
}

export function setGithubCookies(response: NextResponse, token: string, userId: string) {
    const options = { ...baseCookieOptions, maxAge: 60 * 60 * 24 * 30 }; // 30 days
    response.cookies.set(GH_TOKEN_COOKIE, token, options);
    response.cookies.set(GH_OWNER_COOKIE, userId, options);
}

export function clearGithubCookies(response: NextResponse) {
    response.cookies.delete(GH_TOKEN_COOKIE);
    response.cookies.delete(GH_OWNER_COOKIE);
}

export function setOAuthState(response: NextResponse, state: string) {
    response.cookies.set(GH_STATE_COOKIE, state, { ...baseCookieOptions, maxAge: 60 * 10 }); // 10 minutes
}
