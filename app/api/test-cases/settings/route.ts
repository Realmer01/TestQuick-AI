import { db } from "@/db";
import { TestCasesTable } from "@/db/schema";
import { getCurrentDbUser } from "@/lib/auth";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    const user = await getCurrentDbUser();
    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { title, description, targetRoute, expectedResult, testCaseId } = await req.json();

    const result = await db.update(TestCasesTable).set({
        title,
        description,
        targetRoute,
        expectedResult
    }).where(and(
        eq(TestCasesTable.id, testCaseId),
        eq(TestCasesTable.userId, String(user.id))
    )).returning();

    if (!result[0]) {
        return NextResponse.json({ error: "Test case not found" }, { status: 404 });
    }

    return NextResponse.json(result[0]);

}
