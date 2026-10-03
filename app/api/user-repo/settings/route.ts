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

    const { repoId, targetDomain, globalInstruction } = await req.json();

    // Scope by userId too — the same GitHub repo can be added by several users
    const result = await db.update(repositories).set({
        targetDomain: targetDomain,
        gloablInstruction: globalInstruction,
    }).where(and(
        eq(repositories.repoId, repoId),
        eq(repositories.userId, user.id)
    )).returning()

    return NextResponse.json(result);
}
