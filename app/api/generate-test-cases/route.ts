
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

import { db } from "@/db";
import { TestCasesTable, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentDbUser } from "@/lib/auth";
import { getGithubToken } from "@/lib/github";

// Reads up to 25 GitHub files and calls Gemini — can exceed Vercel's default timeout
export const maxDuration = 300;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
});

const ALLOWED_EXTENSIONS = [
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".json",
    ".md",
];

const IMPORTANT_FILES = [
    "package.json",
    "next.config",
    "middleware",
    "app/",
    "pages/",
    "components/",
    "src/",
    "lib/",
    "utils/",
    "actions/",
    "api/",
    "server/",
];

const IGNORE_PATHS = [
    "node_modules",
    ".next",
    "dist",
    "build",
    ".git",
    "coverage",
    "public/",
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    ".png",
    ".jpg",
    ".jpeg",
    ".svg",
    ".webp",
    ".mp4",
    ".mov",
];

function isUsefulFile(path: string) {
    const isIgnored = IGNORE_PATHS.some((item) => path.includes(item));

    const isAllowedExtension = ALLOWED_EXTENSIONS.some((ext) =>
        path.endsWith(ext)
    );

    const isImportantPath = IMPORTANT_FILES.some((item) =>
        path.includes(item)
    );

    return !isIgnored && isAllowedExtension && isImportantPath;
}

async function getRepoTree({
    owner,
    repo,
    branch,
    githubToken,
}: {
    owner: string;
    repo: string;
    branch: string;
    githubToken: string;
}) {
    const res = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
        {
            headers: {
                Authorization: `Bearer ${githubToken}`,
                Accept: "application/vnd.github+json",
            },
        }
    );

    if (!res.ok) {
        throw new Error("Failed to fetch GitHub repo tree");
    }

    const data = await res.json();

    return data.tree
        .filter((item: any) => item.type === "blob")
        .filter((item: any) => isUsefulFile(item.path))
        .slice(0, 25);
}

async function readGithubFile({
    owner,
    repo,
    path,
    branch,
    githubToken,
}: {
    owner: string;
    repo: string;
    path: string;
    branch: string;
    githubToken: string;
}) {
    const res = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`,
        {
            headers: {
                Authorization: `Bearer ${githubToken}`,
                Accept: "application/vnd.github+json",
            },
        }
    );

    if (!res.ok) {
        return null;
    }

    const data = await res.json();

    if (!data.content) {
        return null;
    }

    const decodedContent = Buffer.from(data.content, "base64").toString("utf-8");

    return {
        path,
        content: decodedContent.slice(0, 5000),
    };
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const githubToken = await getGithubToken();

        const {
            repoId,
            owner,
            repo,
            branch = "main",
        } = body;

        if (!owner || !repo) {
            return NextResponse.json(
                {
                    error: "owner and repo are required",
                },
                { status: 400 }
            );
        }

        if (!githubToken) {
            return NextResponse.json(
                { error: "GitHub is not connected. Please connect GitHub and try again." },
                { status: 401 }
            );
        }

        // Check user credits
        const user = await getCurrentDbUser();
        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        const userId = user.id;
        if (user.credits < 200) {
            return NextResponse.json(
                { error: "Insufficient credits to generate test cases. Required: 200 credits." },
                { status: 402 } // Payment Required
            );
        }

        // Existing tests for this repo, so "Generate more" adds new coverage instead of duplicates
        const existingTestCases = repoId
            ? await db
                .select({ title: TestCasesTable.title })
                .from(TestCasesTable)
                .where(and(
                    eq(TestCasesTable.repoId, String(repoId)),
                    eq(TestCasesTable.userId, String(userId))
                ))
            : [];
        const existingTitles = existingTestCases.map((testCase) => `- ${testCase.title}`).join("\n");

        // 1. Get repo tree
        const repoFiles = await getRepoTree({
            owner,
            repo,
            branch,
            githubToken,
        });

        // 2. Read useful files
        const fileContents = await Promise.all(
            repoFiles.map((file: any) =>
                readGithubFile({
                    owner,
                    repo,
                    branch,
                    path: file.path,
                    githubToken,
                })
            )
        );

        const validFiles = fileContents.filter(Boolean);

        if (validFiles.length === 0) {
            return NextResponse.json(
                {
                    error: "No useful source files found in this repository",
                },
                { status: 400 }
            );
        }

        // 3. Prepare compact repo context
        const repoContext = validFiles
            .map(
                (file: any) => `
File Path: ${file.path}

File Content:
${file.content}
`
            )
            .join("\n\n----------------------\n\n");

        // 4. Ask Gemini to generate test cases with metadata
        const prompt = `
You are an expert QA automation engineer.

Analyze the GitHub repository source code and generate useful small test cases.

Your goal:
Generate test cases that can later be converted into Playwright / Browserbase automation scripts.

Repository:
Owner: ${owner}
Repo: ${repo}
Branch: ${branch}

Repository File Context:
${repoContext}

Generate 5 to 8 test cases.
${existingTitles ? `
These test cases already exist for this repository. Do NOT repeat them or write near-duplicates — cover different routes, flows or edge cases instead:
${existingTitles}
` : ""}

Each test case must include:
- title: clear test case title
- description: one-line description
- type: one of ui, auth, api, form, integration, edge-case
- priority: low, medium, high
- targetRoute: most likely app route/page to test, for example /sign-in, /dashboard, /api/users
- targetFiles: related file paths from the repository context
- expectedResult: what should happen when the test passes

Important rules:
- Only use file paths that exist in the repository context.
- Do not invent fake target files.
- If route is unclear, infer from Next.js app/page structure.
- Keep description short, only one line.
- Tests run in a fresh, SIGNED-OUT cloud browser. Prefer flows a signed-out visitor can complete (public pages, sign-in/sign-up forms, validation, redirects of protected routes).
- If a test needs a signed-in user, start its description with "Requires sign-in:" so the user knows to provide login steps in Project Config.
- Return only valid JSON.
`;

        const response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        testCases: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    title: {
                                        type: Type.STRING,
                                    },
                                    description: {
                                        type: Type.STRING,
                                    },
                                    type: {
                                        type: Type.STRING,
                                        enum: [
                                            "ui",
                                            "auth",
                                            "api",
                                            "form",
                                            "integration",
                                            "edge-case",
                                        ],
                                    },
                                    priority: {
                                        type: Type.STRING,
                                        enum: ["low", "medium", "high"],
                                    },
                                    targetRoute: {
                                        type: Type.STRING,
                                    },
                                    targetFiles: {
                                        type: Type.ARRAY,
                                        items: {
                                            type: Type.STRING,
                                        },
                                    },
                                    expectedResult: {
                                        type: Type.STRING,
                                    },
                                },
                                required: [
                                    "title",
                                    "description",
                                    "type",
                                    "priority",
                                    "targetRoute",
                                    "targetFiles",
                                    "expectedResult",
                                ],
                            },
                        },
                    },
                    required: ["testCases"],
                },
            },
        });

        const aiResult = JSON.parse(response.text || "{}");
        const testCases = aiResult.testCases || [];

        if (!testCases.length) {
            return NextResponse.json(
                {
                    error: "Gemini did not generate any test cases",
                },
                { status: 400 }
            );
        }

        // 5. Save generated test cases to Neon DB
        const insertedTestCases = await db
            .insert(TestCasesTable)
            .values(
                testCases.map((testCase: any) => ({
                    userId: String(userId),
                    repoId,
                    repoName: repo,
                    repoOwner: owner,
                    branch,

                    title: testCase.title,
                    description: testCase.description,
                    type: testCase.type,
                    priority: testCase.priority,

                    targetRoute: testCase.targetRoute,
                    targetFiles: testCase.targetFiles || [],
                    expectedResult: testCase.expectedResult,

                    status: "generated",
                }))
            )
            .returning();

        // 6. Deduct 200 credits
        const newCredits = user.credits - 200;
        await db.update(users).set({ credits: newCredits }).where(eq(users.id, userId));

        return NextResponse.json({
            success: true,
            message: "Test cases generated successfully",
            count: insertedTestCases.length,
            testCases: insertedTestCases,
            credits: newCredits,
        });
    } catch (error: any) {
        console.error("Generate test cases error:", error);

        return NextResponse.json(
            {
                success: false,
                error: error.message || "Failed to generate test cases",
            },
            { status: 500 }
        );
    }
}
