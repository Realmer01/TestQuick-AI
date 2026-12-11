import { setOAuthState } from "@/lib/github";
import { NextResponse } from "next/server";

export async function GET() {
    const state = crypto.randomUUID();

    const params = new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID!,
        redirect_uri: process.env.GITHUB_REDIRECT_URI!,
        scope: 'repo read:user',
        state,
    })

    const response = NextResponse.redirect(`https://github.com/login/oauth/authorize?${params}`);
    setOAuthState(response, state);
    return response;
}
