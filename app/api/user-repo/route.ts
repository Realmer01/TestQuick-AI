import { db } from "@/db";
import { repositories } from "@/db/schema";
import { getCurrentDbUser } from "@/lib/auth";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    const user = await getCurrentDbUser();
    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { repoId, name, full_name, private_, html_url, description, language, updated_at, default_branch, owner } = await req.json();

    // Don't add the same repo twice for the same user
    const [existing] = await db.select().from(repositories).where(
        and(eq(repositories.userId, user.id), eq(repositories.repoId, repoId))
    );
    if (existing) {
        return NextResponse.json({ error: "This repository is already in your workspace" }, { status: 409 });
    }

    //@ts-ignore
    const result = await db.insert(repositories).values({
        repoId,
        userId: user.id,
        name,
        fullName: full_name,
        private: private_ ? 1 : 0,
        htmlUrl: html_url,
        description,
        language,
        defaultBranch: default_branch,
        owner,
        // Explicit null overrides the old 'http://localhost:3000/' column default in existing databases
        targetDomain: null,
    }).returning();

    return NextResponse.json(result[0]);


}


export async function GET(req: NextRequest) {
    const user = await getCurrentDbUser();
    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const result = await db.select().from(repositories).where(
        eq(repositories.userId, user.id)
    )

    return NextResponse.json(result);
}
