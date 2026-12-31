"use client";

import { useRef, useState } from "react";
import { projects, type Project } from "@/content/site";
import { film } from "@/components/film/state";
import { Copy } from "@/components/ui/Copy";
import { MagneticLink } from "@/components/ui/Magnetic";
import { Scramble } from "@/components/ui/Scramble";
import { Stage } from "@/components/ui/Stage";
import { ScrollTrigger, useGSAP } from "@/lib/motion";
import { isTodo, plain } from "@/lib/todo";

const create = async (canvas: HTMLCanvasElement) => (await import("@/components/film/scene")).createFilm(canvas, projects);

/** Scroll distance per frame, in viewport heights. */
const STEP = 0.85;
const last = projects.length - 1;

export function Projects() {
  const root = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const project = projects[index];

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: () => `+=${innerHeight * STEP * last}`,
        onUpdate: (self) => {
          const t = self.progress * last;
          const near = Math.round(t);
          // Slow down in the gate and speed up between frames, with no sudden change of pace.
          film.at = t - (Math.sin(t * Math.PI * 2) / (Math.PI * 2)) * 0.8;
          setIndex(near);
        },
      });
    },
    { scope: root },
  );

  const go = (i: number) => {
    const to = Math.max(0, Math.min(last, i));
    const top = root.current!.getBoundingClientRect().top + scrollY;
    window.scrollTo({ top: top + innerHeight * STEP * to + 1, behavior: "smooth" });
  };

  const onFilmClick = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    // Go to whichever frame was clicked. The film is a loop, so it may be round the other end.
    const away = (e.clientX - r.left - r.width / 2) / (film.pitch || r.width / 3);
    const n = projects.length;
    const to = ((Math.round(film.at + away) % n) + n) % n;
    if (to !== index) go(to);
  };

  const title = isTodo(project.title) ? project.title.todo : project.title;

  return (
    <section
      ref={root}
      id="projects"
      data-bar="deep"
      aria-labelledby="projects-title"
      className="relative bg-room-deep"
      // The last 190svh stay pinned while the lens opens over the film.
      style={{ height: `calc(${last * STEP * 100}svh + 290svh)` }}
    >
      {/* Lets a link open the film at one project. */}
      {projects.map((_, i) => <span key={i} id={`project-${i + 1}`} aria-hidden className="absolute h-px w-px" style={{ top: `calc(${i * STEP * 100}svh + 1px)` }} />)}
      <div className="sticky top-0 flex h-svh flex-col overflow-hidden">
        <h2 id="projects-title" className="display gutter pointer-events-none absolute top-[4.25rem] left-0 z-0 text-[clamp(2.4rem,3.8vw,4.6rem)] md:top-[4.5rem]">
          Projects
        </h2>
        <div className="relative z-10 min-h-0 flex-1" onClick={onFilmClick} data-cursor="Wind the film">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_75%_48%_at_50%_52%,var(--lit),transparent)] opacity-80" />
          <div className="absolute inset-0 top-[7rem] md:top-[calc(4.9rem+clamp(2.4rem,3.8vw,4.6rem))]">
            {failed && project.image && (
              // eslint-disable-next-line @next/next/no-img-element -- only shown without WebGL
              <img src={project.image} alt="" className="mx-auto h-[92%] object-contain" />
            )}
            {!failed && <Stage create={create} maxDpr={1.5} onFail={() => setFailed(true)} />}
          </div>
        </div>

        <div className="gutter relative z-10 grid gap-x-12 gap-y-3 pt-1 pb-3 md:grid-cols-12 md:gap-y-4 md:pt-3 md:pb-8 xl:grid-rows-[1fr_auto]" aria-live="polite">
          <div className="md:col-span-5">
            <h3 className="font-display text-[clamp(1.9rem,3.3vw,3.8rem)] leading-[0.95] font-extrabold tracking-[-0.03em]">
              <Steady of={(p) => plain(p.title)} until="md:hidden">
                {isTodo(project.title) ? (
                  <span className="slot"><span className="sr-only">Placeholder: </span><Scramble text={title} /></span>
                ) : (
                  <Scramble text={title} />
                )}
              </Steady>
            </h3>
            <p key={index} className="develop mt-3 flex flex-wrap justify-between gap-x-3 md:justify-start">
              <span className="font-semibold md:text-lg"><Copy>{project.hook}</Copy></span>
              <span className="text-dim md:text-lg"><Copy>{project.year}</Copy></span>
            </p>
          </div>
          <div className="md:col-span-7 xl:row-span-2">
            <p className="max-w-[62ch] leading-snug">
              <Steady of={(p) => plain(p.description)}><span key={index} className="develop block"><Copy>{project.description}</Copy></span></Steady>
            </p>
            <p className="mt-3 max-md:hidden">
              <Steady of={(p) => `My part: ${plain(p.role)}`}>
                <span key={index} className="develop block [animation-delay:60ms]"><span className="text-dim">My part:</span> <Copy>{project.role}</Copy></span>
              </Steady>
            </p>
            <ul key={index} className="develop mt-3 flex flex-wrap gap-x-5 gap-y-1 font-semibold [animation-delay:120ms]" aria-label="Built with">
              {project.tech.map((t, i) => <li key={i}><Copy>{t}</Copy></li>)}
            </ul>
          </div>
          <div className="flex flex-wrap items-center gap-3 max-md:gap-2 max-md:[&_.btn]:px-3.5 md:col-span-7 md:col-start-6 xl:col-span-5 xl:col-start-1 xl:row-start-2">
            <ProjectLink href={project.github} label="Source on GitHub" />
            <ProjectLink href={project.demo} label={project.demo?.includes("youtu") ? "Watch the demo" : "Live demo"} />
          </div>
        </div>
        <div className="gutter relative z-20 flex items-center justify-end gap-5 pb-4 font-semibold md:absolute md:top-[4.5rem] md:right-0 md:pb-0 md:text-lg">
          <button type="button" className="link min-h-11 disabled:opacity-40" disabled={index === 0} onClick={() => go(index - 1)}>Previous</button>
          <span className="tabular-nums">{index + 1} of {projects.length}</span>
          <button type="button" className="link min-h-11 disabled:opacity-40" disabled={index === last} onClick={() => go(index + 1)}>Next</button>
        </div>
      </div>
    </section>
  );
}

/** Holds room for the longest version of a text, so the film never changes size between frames. */
function Steady({ of, until = "", children }: { of: (p: Project) => string; until?: string; children: React.ReactNode }) {
  return (
    <span className="grid">
      {projects.map((p, i) => <span key={i} aria-hidden className={`invisible col-start-1 row-start-1 ${until}`}>{of(p)}</span>)}
      <span className={`col-start-1 row-start-1 md:self-start ${until && "self-end"}`}>{children}</span>
    </span>
  );
}

function ProjectLink({ href, label }: { href?: string; label: string }) {
  if (href === undefined) return null;
  if (href) return <MagneticLink href={href} target="_blank" rel="noreferrer">{label}</MagneticLink>;
  return <span className="slot !inline-flex min-h-[3.25rem] items-center !px-4">{label} link</span>;
}
