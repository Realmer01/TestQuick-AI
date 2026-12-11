import { GH_STATE_COOKIE, setGithubCookies } from "@/lib/github";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const code = req.nextUrl.searchParams.get('code');
    const state = req.nextUrl.searchParams.get('state');
    const expectedState = req.cookies.get(GH_STATE_COOKIE)?.value;

    if (!code) {
        return NextResponse.redirect(new URL('/workspace?error=missing_code', req.url))
    }

    // Reject callbacks we didn't start (login CSRF)
    if (!state || !expectedState || state !== expectedState) {
        return NextResponse.redirect(new URL('/workspace?error=invalid_state', req.url))
    }

    const { userId } = await auth();
    if (!userId) {
        return NextResponse.redirect(new URL('/sign-in', req.url))
    }

    const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
            client_id: process.env.GITHUB_CLIENT_ID!,
            client_secret: process.env.GITHUB_CLIENT_SECRET!,
            code
        })
    })

    const data = await res.json();
    const token = data.access_token;

    if (!token) {
        return NextResponse.redirect(new URL('/workspace?error=token_exchange-failed', req.url))

    }

    const response = NextResponse.redirect(new URL('/workspace', req.url));

    // Store token in http-only cookies, bound to the signed-in Clerk user
    setGithubCookies(response, token, userId);
    response.cookies.delete(GH_STATE_COOKIE);

    return response;
}
