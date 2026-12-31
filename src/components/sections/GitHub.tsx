import { links } from "@/content/site";
import { MagneticLink } from "@/components/ui/Magnetic";
import { getGitHub } from "@/lib/github";

export async function GitHub() {
  const profile = links.githubUsername ? await getGitHub(links.githubUsername) : null;

  return (
    <section id="github" data-mood="deep" data-bar="water" aria-labelledby="github-title" className="relative py-[14vh]">
      <div className="gutter">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <h2 id="github-title" className="display title">GitHub</h2>
          {links.githubUsername && (
            <MagneticLink href={`https://github.com/${links.githubUsername}`} target="_blank" rel="noreferrer">
              Follow {links.githubUsername}
            </MagneticLink>
          )}
        </div>

        {!links.githubUsername && (
          <div className="mt-[6vh] grid min-h-[34vh] place-items-center border-2 border-dashed border-dim p-8 text-center">
            <div className="max-w-[46ch]">
              <p className="font-display text-[clamp(1.5rem,3vw,2.6rem)] leading-tight font-extrabold">This roll has not been loaded</p>
              <p className="mt-4">
                Placeholder: set <code className="bg-lit px-1.5">githubUsername</code> in <code className="bg-lit px-1.5">src/content/site.ts</code> and
                your repositories, languages and stars appear here, refreshed every hour.
              </p>
            </div>
          </div>
        )}

        {links.githubUsername && !profile && (
          <p className="mt-[6vh] max-w-[46ch]">GitHub is not answering right now. The repositories are still one click away on the profile.</p>
        )}

        {profile && (
          <>
            {profile.bio && <p className="mt-6 max-w-[60ch] text-[1.15em]">{profile.bio}</p>}
            <p className="mt-2 max-w-[60ch] text-[1.15em]">
              {profile.repoCount} public {profile.repoCount === 1 ? "repository" : "repositories"}, {profile.followers.toLocaleString("en")}{" "}
              {profile.followers === 1 ? "follower" : "followers"}.
            </p>
            {profile.languages.length > 0 && (
              <ul aria-label="Main languages by share of repositories" className="mt-[6vh] flex h-32 w-full gap-1">
                {profile.languages.map((l, i) => (
                  <li
                    key={l.name}
                    className="flex min-w-9 flex-col justify-end overflow-hidden bg-lamp p-3 text-on-lamp transition-[flex-grow] duration-500 hover:!grow-[1]"
                    style={{ flexGrow: l.share, flexBasis: 0, opacity: 1 - i * 0.04 }}
                    title={`${l.name}, ${Math.round(l.share * 100)}%`}
                  >
                    <span className="truncate font-display font-extrabold">{l.name}</span>
                    <span className="truncate">{Math.round(l.share * 100)}%</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-[5vh]">
              {profile.repos.map((r) => (
                <li key={r.name} className="group relative border-t-2 border-lit transition-colors duration-300 hover:bg-beam hover:text-on-beam">
                  <div className="grid gap-x-8 gap-y-2 py-6 transition-[padding] duration-300 group-hover:px-5 md:grid-cols-12">
                    <h3 className="text-[clamp(1.35rem,2.2vw,2.2rem)] leading-tight font-extrabold break-words md:col-span-5">
                      <a href={r.url} target="_blank" rel="noreferrer" className="after:absolute after:inset-0">{r.name}</a>
                    </h3>
                    <p className="max-w-[52ch] md:col-span-4">{r.description ?? "No description yet."}</p>
                    <p className="flex flex-wrap gap-x-5 md:col-span-3 md:justify-end">
                      {r.language && <span>{r.language}</span>}
                      {r.stars > 0 && <span>{r.stars.toLocaleString("en")} {r.stars === 1 ? "star" : "stars"}</span>}
                      <span>{r.pushed}</span>
                      {r.homepage?.startsWith("http") && (
                        <a href={r.homepage} target="_blank" rel="noreferrer" className="link relative z-10 font-semibold">Live demo</a>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
