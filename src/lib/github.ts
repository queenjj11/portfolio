import { cacheLife } from "next/cache";

export type Repo = {
  name: string;
  description: string | null;
  url: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  pushed: string;
};

export type GitHubProfile = {
  login: string;
  url: string;
  bio: string | null;
  repoCount: number;
  followers: number;
  repos: Repo[];
  /** Share of repositories per main language, largest first. */
  languages: { name: string; share: number }[];
};

type ApiRepo = {
  name: string; description: string | null; html_url: string; homepage: string | null;
  language: string | null; stargazers_count: number; pushed_at: string; fork: boolean; archived: boolean;
};

/** GitHub descriptions are plain text, but people paste Markdown into them. */
const tidy = (text: string | null) => text?.replace(/\*\*|__|`/g, "").trim() || null;

/** Public profile data, refreshed hourly. Returns null when GitHub cannot be reached. */
export async function getGitHub(username: string): Promise<GitHubProfile | null> {
  "use cache";
  cacheLife("hours");

  const get = async (path: string) => {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        // Optional. Only raises the rate limit; no scopes are needed.
        ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    return res.json();
  };

  try {
    const [user, all] = await Promise.all([get(""), get("/repos?per_page=100&sort=pushed")]);
    const own = (all as ApiRepo[]).filter((r) => !r.fork && !r.archived);
    const counts = new Map<string, number>();
    own.forEach((r) => r.language && counts.set(r.language, (counts.get(r.language) ?? 0) + 1));
    const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;

    return {
      login: user.login,
      url: user.html_url,
      bio: tidy(user.bio),
      repoCount: user.public_repos,
      followers: user.followers,
      repos: own
        .sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at))
        .slice(0, 6)
        .map((r) => ({
          name: r.name, description: tidy(r.description), url: r.html_url, homepage: r.homepage || null,
          language: r.language, stars: r.stargazers_count,
          pushed: new Date(r.pushed_at).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }),
        })),
      languages: [...counts].map(([name, n]) => ({ name, share: n / total })).sort((a, b) => b.share - a.share).slice(0, 6),
    };
  } catch (error) {
    console.warn(`Could not load GitHub data for "${username}".`, error);
    cacheLife("minutes");
    return null;
  }
}
