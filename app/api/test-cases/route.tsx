import { db } from "@/db";
import { TestCasesTable } from "@/db/schema";
import { getCurrentDbUser } from "@/lib/auth";
import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {

    const searchparams = new URL(req.url).searchParams;
    const repoId = searchparams.get('repoId');

    if (!repoId) {
        return NextResponse.json({ error: 'repoId is required' }, { status: 400 })
    }

    const user = await getCurrentDbUser();
    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const result = await db.select().from(TestCasesTable).where(
        and(
            eq(TestCasesTable.repoId, repoId),
            eq(TestCasesTable.userId, String(user.id))
        )).orderBy(desc(TestCasesTable?.id))

    return NextResponse.json(result)
}
