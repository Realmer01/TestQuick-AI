import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

// Only report whether GitHub is connected — never expose the httpOnly token to the browser
export async function GET(req: NextRequest) {
    const cookieStore = await cookies();
    const token = cookieStore.get('gh_token')?.value

    return NextResponse.json({ connected: !!token })
}
