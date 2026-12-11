import { clearGithubCookies, getGithubToken } from "@/lib/github";
import { NextResponse } from "next/server";

const MAX_PAGES = 10; // up to 1000 repos

export async function GET() {
    const token = await getGithubToken();

    if (!token) {
        return NextResponse.json({ error: "Github token not found" }, { status: 401 });
    }

    const allRespo = [];

    for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await fetch(`https://api.github.com/user/repos?per_page=100&page=${page}&sort=updated`, {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github+json'
            }
        }
        )

        if (res.status === 401) {
            const response = NextResponse.json({ error: "GitHub authorization expired, please reconnect" }, { status: 401 });
            clearGithubCookies(response);
            return response;
        }

        if (!res.ok) {
            return NextResponse.json({ error: "Failed to fetch repositories from GitHub" }, { status: 502 });
        }

        const respos = await res.json();
        if (!respos.length) break;
        allRespo.push(...respos);
    }


    return NextResponse.json(allRespo.map(r => ({
        id: r.id,
        name: r.name,
        full_name: r.full_name,
        private_: r.private,
        html_url: r.html_url,
        description: r.description,
        updated_at: r.updated_at,
        language: r.language,
        default_branch: r.default_branch,
        owner: r.owner.login,

    })));
}
