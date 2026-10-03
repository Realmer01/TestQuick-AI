import { db } from "@/db";
import { users } from "@/db/schema";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";

// Resolve the signed-in Clerk user to their row in our users table.
// Never trust a userId sent from the client — always use this instead.
export async function getCurrentDbUser() {
    const clerkUser = await currentUser();
    const email = clerkUser?.primaryEmailAddress?.emailAddress;

    if (!email) return null;

    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user ?? null;
}
