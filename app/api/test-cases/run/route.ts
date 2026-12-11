import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { db } from "@/db";
import { TestCasesTable, repositories, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { Browserbase } from "@browserbasehq/sdk";
import { getCurrentDbUser } from "@/lib/auth";
import { getGithubToken } from "@/lib/github";
import { chromium } from "playwright-core";

// Gemini + Browserbase session + script settle waits can run well past Vercel's default timeout
export const maxDuration = 300;

// Browserbase runs in the cloud, so it can never reach these hosts
const PRIVATE_HOST = /^(localhost|127\.|0\.0\.0\.0$|\[?::1\]?$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i;

// The AI-generated script runs on our server. These globals are shadowed with
// undefined when it runs, and scripts referencing escape hatches are rejected.
// This is a mitigation, not a true sandbox.
const SHADOWED_GLOBALS = ["process", "require", "module", "global", "globalThis", "fetch", "Buffer"];
const BLOCKED_SCRIPT_PATTERN = /\b(process|require|globalThis|Buffer|eval|Function|constructor|child_process)\b|\bimport\s*\(/;

const SECRET_ENV_KEYS = [
    "GEMINI_API_KEY",
    "BROWSERBASE_API_KEY",
    "DATABASE_URL",
    "CLERK_SECRET_KEY",
    "GITHUB_CLIENT_SECRET",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
];

// A valid 1x1 PNG. Scripts can't build files themselves (Buffer is blocked), so upload
// and paste tests get a real image through the injected 'fixtures' variable.
const TEST_PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const TEST_FIXTURES = Object.freeze({
    image: Object.freeze({ name: "test-image.png", mimeType: "image/png", buffer: Buffer.from(TEST_PNG_BASE64, "base64") }),
    imageBase64: TEST_PNG_BASE64,
});

const normalizePath = (path: string) => path.replace(/\/+$/, "") || "/";

// When a test fails, explain if the app redirected away from the target route.
// The cloud browser always starts signed out, so this is usually an auth redirect.
function getRedirectHint(page: any, baseUrl: string, targetRoute: string | null) {
    let finalUrl: URL;
    let expectedPath: string;
    try {
        finalUrl = new URL(page.url());
        expectedPath = normalizePath(new URL(targetRoute || "/", baseUrl).pathname);
    } catch {
        return null;
    }

    const actualPath = normalizePath(finalUrl.pathname);
    if (actualPath === expectedPath) return null;

    const looksLikeAuth = actualPath === "/" || /sign-?in|log-?in|auth|sso/i.test(actualPath);
    return {
        short: `Redirected from ${expectedPath} to ${actualPath}${looksLikeAuth ? " — this route most likely requires sign-in" : ""}`,
        log: `[SYSTEM HINT] The test targets ${expectedPath} but the browser ended up on ${actualPath}. ` + (looksLikeAuth
            ? "This route most likely requires a signed-in user, and the cloud browser starts signed out. Add login steps or test credentials in Project Config → Global Test Instructions, or test a public route instead."
            : "The app redirected away from the target route — check whether it needs specific state or permissions."),
    };
}

function redactSecrets(text: string) {
    let result = text;
    for (const key of SECRET_ENV_KEYS) {
        const value = process.env[key];
        if (value && value.length >= 8) {
            result = result.split(value).join("[REDACTED]");
        }
    }
    return result;
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
});

const bb = new Browserbase({
    apiKey: process.env.BROWSERBASE_API_KEY!,
});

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
        const { testCaseId, baseUrl, mode = "generate", customPrompt = "" } = body;

        if (!testCaseId || !baseUrl) {
            return NextResponse.json(
                { error: "testCaseId and baseUrl are required" },
                { status: 400 }
            );
        }

        let targetUrl: URL;
        try {
            targetUrl = new URL(baseUrl);
        } catch {
            return NextResponse.json(
                { error: "baseUrl must be a full URL, e.g. https://your-app.vercel.app" },
                { status: 400 }
            );
        }
        if (!["http:", "https:"].includes(targetUrl.protocol)) {
            return NextResponse.json({ error: "baseUrl must use http or https" }, { status: 400 });
        }
        if (PRIVATE_HOST.test(targetUrl.hostname)) {
            return NextResponse.json(
                {
                    error: "Browserbase runs in the cloud and can't reach localhost or private network addresses. Use your deployed URL, or expose your local app with a tunnel such as ngrok.",
                },
                { status: 400 }
            );
        }

        // 1. Fetch test case from DB
        const [testCase] = await db
            .select()
            .from(TestCasesTable)
            .where(eq(TestCasesTable.id, testCaseId));

        if (!testCase) {
            return NextResponse.json({ error: "Test case not found" }, { status: 404 });
        }

        // Fetch signed-in user, make sure they own this test case, and check credits
        const user = await getCurrentDbUser();
        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        if (testCase.userId !== String(user.id)) {
            return NextResponse.json({ error: "Test case not found" }, { status: 404 });
        }
        if (user.credits < 100) {
            return NextResponse.json(
                { error: "Insufficient credits to run test case. Minimum 100 required." },
                { status: 402 }
            );
        }

        // Fetch repository settings for global instructions
        let repoRecord = null;
        if (testCase.repoId) {
            const [r] = await db
                .select()
                .from(repositories)
                .where(and(
                    eq(repositories.repoId, parseInt(testCase.repoId)),
                    eq(repositories.userId, user.id)
                ));
            repoRecord = r;
        }
        if (!repoRecord) {
            const [r] = await db
                .select()
                .from(repositories)
                .where(and(
                    eq(repositories.fullName, `${testCase.repoOwner}/${testCase.repoName}`),
                    eq(repositories.userId, user.id)
                ));
            repoRecord = r;
        }

        let scriptText = testCase.browserbaseScript;
        const forceRegenerate = mode === "generate" || !scriptText;
        let creditDeduction = 70; // Default flat rate for execution

        // 2. Generate script using Gemini if forced, or if no script is cached
        if (forceRegenerate) {
            const githubToken = await getGithubToken();

            if (!githubToken) {
                return NextResponse.json(
                    { error: "GitHub authentication token is missing or expired" },
                    { status: 401 }
                );
            }

            // Fetch target files context
            const targetFiles = testCase.targetFiles || [];
            let repoContext = "";

            if (targetFiles.length > 0) {
                const fileContents = await Promise.all(
                    targetFiles.map((path) =>
                        readGithubFile({
                            owner: testCase.repoOwner,
                            repo: testCase.repoName,
                            branch: testCase.branch || "main",
                            path,
                            githubToken,
                        })
                    )
                );

                const validFiles = fileContents.filter(Boolean);
                repoContext = validFiles
                    .map(
                        (file: any) => `
                            File Path: ${file.path}

                            File Content:
                            ${file.content}
                            `
                    )
                    .join("\n\n----------------------\n\n");
            }

            // Build global instructions and runtime prompts
            const globalIns = repoRecord?.gloablInstruction
                ? `\n[GLOBAL PROJECT INSTRUCTIONS] (Follow strictly):\n${repoRecord.gloablInstruction}\n`
                : "";

            const tempIns = customPrompt
                ? `\n[ADDITIONAL RUNTIME INSTRUCTIONS] (Follow strictly):\n${customPrompt}\n`
                : "";

            // Prompt Gemini for Playwright code string
            const prompt = `
You are an expert QA automation engineer.
Your task is to write a Playwright Node.js script body that executes a test case on an application running at URL: "${baseUrl}".

Test Case Details:
- Title: ${testCase.title}
- Description: ${testCase.description}
- Target Route: ${testCase.targetRoute || "/"}
- Expected Result: ${testCase.expectedResult}
${globalIns}
${tempIns}

Source File Context for Reference (Read this to extract exact tags, component text, input fields, and class names):
${repoContext || "No source file context available for this test case."}

Write only the JavaScript code that executes within an async function context.

The following variables are pre-injected into your runtime environment:
1. 'page': The Playwright Page object.
2. 'console': The custom console object to output log messages.
3. 'fixtures': Test files you can use. 'fixtures.image' is a valid PNG ({ name, mimeType, buffer }) and 'fixtures.imageBase64' is the same PNG as a base64 string.

TEST ENVIRONMENT:
- The browser starts in a fresh, SIGNED-OUT session with no cookies or saved logins.
- If the target route needs a signed-in user, only log in when the instructions above provide login steps or test credentials. Otherwise, after navigating, check that the page did not redirect away (compare page.url() with the target route) and throw a clear error like 'Redirected to <url> - this route requires sign-in' instead of continuing.
- File upload: prefer \`await page.locator('input[type="file"]').first().setInputFiles(fixtures.image)\` — it works even when the input is hidden.
- Paste-to-upload (Ctrl+V): build the file inside the page and dispatch a bubbling paste event on document:
  \`await page.evaluate((b64) => { const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const file = new File([bytes], 'test-image.png', { type: 'image/png' }); const dt = new DataTransfer(); dt.items.add(file); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }, fixtures.imageBase64);\`

IMPORTANT:
- Do NOT assume Node.js 'assert' is available.
- Do NOT import assert or any other module.
- At the top of the generated script, always define this custom assert helper:

function assert(condition, message) {
  if (!condition) {
    throw new Error(mesge || 'Assesartion failed');
  }
}

Rules for your code:2. Sign in first if needed, then navigate to the target route:
   - If the GLOBAL or RUNTIME instructions above contain sign-in/login steps, perform them FIRST, exactly as described
     (open the login page with page.goto('${baseUrl}' + <login path>), fill the fields, submit).
     Then confirm the login succeeded before continuing, e.g. \`await page.waitForURL(url => !/login|sign-?in/i.test(url.pathname), { timeout: 15000 })\`.
     If it does not succeed, throw a clear error like 'Login failed - still on <url>'.
   - Then navigate to the target route using:
     \`await page.goto('${baseUrl}${testCase.targetRoute || ""}', { waitUntil: 'load', timeout: 15000 })\`
     followed by a short settle wait: \`await page.waitForTimeout(1000)\`.
   - Never print passwords or other credentials with console.log.
1. DO NOT import playwright, browserbase, assert, or any other modules.

3. Carefully analyze the Source File Context provided to find the EXACT forms, inputs, placeholders, buttons, and elements. Look for:
   - Input names, placeholder texts, or labels (e.g. \`page.getByPlaceholder('Enter your name')\` or \`page.locator('input[name="email"]')\`).
   - Button texts (e.g. \`page.getByRole('button', { name: /submit/i })\` or \`page.locator('button:has-text("Submit")')\`).
4. Apply extreme selector resilience:
   - If a specific selector or locator might fail, use flexible text-matching locators or check multiple variations.
   - ALWAYS wait for an element to be visible before interacting with it: \`await page.waitForSelector('selector-or-text', { state: 'visible', timeout: 4000 }).catch(() => {})\`.
   - Scroll elements into view before interaction to prevent out-of-bounds clicks: \`await locator.scrollIntoViewIfNeeded().catch(() => {})\`.
   - If standard click fails or throws a timeout, try forcing it or using DOM-based dispatch click as a safe backup:
     \`await locator.click({ force: true, timeout: 2000 }).catch(async () => { await locator.evaluate(node => node.click()).catch(() => {}) })\`
5. Introduce generous settling times:
   - Add \`await page.waitForTimeout(1000)\` after major actions (clicks, inputs, typing, form submissions) to allow React, Next.js, or server state updates to propagate and elements to render.
6. Use lenient, substring-based assertions:
   - Do NOT use strict case-sensitive equality matches on text contents.
   - Instead, search for presence or substring content in a relaxed, case-insensitive way. E.g.:
     \`const bodyText = await page.innerText('body');\`
     \`assert(bodyText.toLowerCase().includes('${testCase?.expectedResult?.toLowerCase().replace(/'/g, "\\'")}'), 'Expected result state not matched');\`
   - Or assert visibility of key success elements instead of exact string matching.
7. Print descriptive logs at each step using \`console.log()\` to make debugging a breeze for the user.
8. Return ONLY the raw JavaScript executable code.
9. DO NOT wrap the code in markdown code blocks like \`\`\`javascript or \`\`\`.
10. DO NOT include any explanation.
11. Just return the executable code.
12. NEVER reference process, require, globalThis, Buffer, eval, Function, constructor or dynamic import() — scripts using them are rejected.
`;

            const response = await ai.models.generateContent({
                model: "gemini-3.1-flash-lite",
                contents: prompt,
            });

            const tokensUsed = response.usageMetadata?.totalTokenCount || 0;
            if (tokensUsed > 0) {
                creditDeduction = Math.min(100, 70 + Math.floor(tokensUsed / 100));
            }

            let generatedCode = response.text || "";
            // Clean up any stray markdown wrappers just in case
            generatedCode = generatedCode.replace(/^```javascript\s*/i, "");
            generatedCode = generatedCode.replace(/^```js\s*/i, "");
            generatedCode = generatedCode.replace(/```$/, "");
            generatedCode = generatedCode.trim();

            if (!generatedCode) {
                return NextResponse.json(
                    { error: "Gemini failed to generate an automation script" },
                    { status: 500 }
                );
            }

            scriptText = generatedCode;

            // Save the generated script immediately to database
            await db
                .update(TestCasesTable)
                .set({
                    browserbaseScript: scriptText,
                    status: "running",
                })
                .where(eq(TestCasesTable.id, testCase.id));
        } else {
            // 3. Mark database status as running
            await db
                .update(TestCasesTable)
                .set({ status: "running" })
                .where(eq(TestCasesTable.id, testCase.id));
        }

        const logs: string[] = [];
        const pushLog = (line: string) => logs.push(redactSecrets(line));
        const customConsole = {
            log: (...args: any[]) => pushLog(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
            error: (...args: any[]) => pushLog(`[ERROR] ` + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
            warn: (...args: any[]) => pushLog(`[WARN] ` + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '))
        };

        let session: any = null;
        let browser: any = null;
        let page: any = null;

        try {
            if (BLOCKED_SCRIPT_PATTERN.test(scriptText!)) {
                throw new Error(
                    "Generated script references blocked APIs (process, require, eval, constructor...). Regenerate the script and try again."
                );
            }

            // 4. Create Browserbase Session
            session = await bb.sessions.create({
                projectId: process.env.BROWSERBASE_PROJECT_ID!,
            });

            pushLog(`[SYSTEM] Browserbase session created successfully with ID: ${session.id}`);

            browser = await chromium.connectOverCDP(session.connectUrl);
            const context = browser.contexts()[0];
            page = context.pages()[0];

            // Bypass localtunnel and ngrok warning/reminder pages
            await page.setExtraHTTPHeaders({
                "bypass-tunnel-reminder": "true",
                "ngrok-skip-browser-warning": "true",
            });

            // 6. Listen to Browser Console Events
            page.on("console", (msg: any) => {
                pushLog(`[BROWSER] [${msg.type().toUpperCase()}] ${msg.text()}`);
            });

            // Log every top-level navigation so redirects (e.g. to sign-in) are visible
            page.on("framenavigated", (frame: any) => {
                if (frame === page.mainFrame()) {
                    pushLog(`[NAVIGATION] ${frame.url()}`);
                }
            });

            pushLog(`[SYSTEM] Connected to Browserbase cloud browser, executing script...`);

            // 7. Compile and run script
            const AsyncFunction = Object.getPrototypeOf(async function () { }).constructor;
            const runFn = new AsyncFunction("page", "assert", "console", "fixtures", ...SHADOWED_GLOBALS, scriptText);

            // Mock assertion helper for runtime container if script assumes assert is global
            const assertHelper = (condition: boolean, message?: string) => {
                if (!condition) {
                    throw new Error(message || "Assertion failed");
                }
            };

            await runFn(page, assertHelper, customConsole, TEST_FIXTURES);

            pushLog(`[SYSTEM] Script execution completed successfully without errors.`);

            // 8. Clean up session and browser
            await page.close().catch(() => { });
            await browser.close().catch(() => { });

            // 9. Update DB Status to passed
            await db
                .update(TestCasesTable)
                .set({
                    status: "passed",
                    browserbaseScript: scriptText,
                    logs: logs,
                    sessionId: session.id,
                    sessionUrl: `https://www.browserbase.com/sessions/${session.id}`,
                })
                .where(eq(TestCasesTable.id, testCase.id));

            // 10. Deduct credits
            const newCredits = user.credits - creditDeduction;
            await db.update(users).set({ credits: newCredits }).where(eq(users.id, user.id));

            return NextResponse.json({
                success: true,
                status: "passed",
                sessionId: session.id,
                sessionUrl: `https://www.browserbase.com/sessions/${session.id}`,
                logs,
                browserbaseScript: scriptText,
                credits: newCredits,
            });
        } catch (execError: any) {
            console.error("Script execution error:", execError);
            pushLog(`[SYSTEM ERROR] Script execution failed: ${execError.message || String(execError)}`);

            // Explain redirects (usually auth) before the page is closed
            const redirectHint = page ? getRedirectHint(page, baseUrl, testCase.targetRoute) : null;
            if (redirectHint) pushLog(redirectHint.log);

            // Clean up session and browser if still active
            if (browser) {
                await browser.close().catch(() => { });
            }

            // 10. Update DB Status to failed
            await db
                .update(TestCasesTable)
                .set({
                    status: "failed",
                    browserbaseScript: scriptText,
                    logs: logs,
                    sessionId: session?.id || null,
                    sessionUrl: session ? `https://www.browserbase.com/sessions/${session.id}` : null,
                })
                .where(eq(TestCasesTable.id, testCase.id));

            // 11. Deduct credits (we still charge for failed executions as resources were used)
            const newCredits = user.credits - creditDeduction;
            await db.update(users).set({ credits: newCredits }).where(eq(users.id, user.id));

            return NextResponse.json({
                success: false,
                status: "failed",
                error: redactSecrets(
                    redirectHint
                        ? `${redirectHint.short}. ${execError.message || String(execError)}`
                        : execError.message || String(execError)
                ),
                sessionId: session?.id,
                sessionUrl: session ? `https://www.browserbase.com/sessions/${session.id}` : null,
                logs,
                browserbaseScript: scriptText,
                credits: newCredits,
            });
        }
    } catch (error: any) {
        console.error("API endpoint error:", error);
        return NextResponse.json(
            {
                success: false,
                error: error.message || "An unexpected error occurred",
            },
            { status: 500 }
        );
    }
}
