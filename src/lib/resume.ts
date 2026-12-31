import { experience, hackathons, links, person, projects, resume, siteUrl, skillGroups } from "@/content/site";
import { isTodo, type Text } from "@/lib/todo";

/** One résumé, drawn three ways: the PDF, the Word file and the sheet on the page. */
export type Entry = {
  title: string;
  /** Follows the title on the same line. */
  detail?: string;
  date?: string;
  links?: { label: string; href: string }[];
  /** A plain line under the title. */
  note?: string;
  bullets?: string[];
};
export type Section = { title: string; entries: Entry[] };

/** Placeholders never reach the résumé. */
const real = (t: Text) => (isTodo(t) ? "" : t);
const list = (ts: Text[]) => ts.map(real).filter(Boolean).join(", ");
const code = (href: string) => (href ? [{ label: "Code", href }] : []);
const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "");
const web = (href: string) => ({ label: bare(href), href });

export const fileName = `${person.name.replace(/\s+/g, "-")}-resume`;
export const headline = resume.headline;
export const summary = resume.summary;

export const contact = [
  { label: links.email, href: `mailto:${links.email}` },
  ...(links.linkedin ? [web(links.linkedin)] : []),
  ...(links.githubUsername ? [web(`https://github.com/${links.githubUsername}`)] : []),
  ...(siteUrl.includes("localhost") ? [] : [web(siteUrl)]),
];

const all: Section[] = [
  { title: "Education", entries: resume.education.map((e) => ({ title: e.title, detail: e.place, date: e.date, note: e.note })) },
  { title: "Skills", entries: skillGroups.map((g) => ({ title: g.name, detail: list(g.skills) })) },
  {
    title: "Hackathons",
    entries: hackathons.map((h) => ({
      title: h.project,
      detail: `${h.event}, ${h.organiser}`,
      date: h.date,
      links: [...code(h.github), ...(h.video ? [{ label: "Video", href: `https://youtu.be/${h.video.id}` }] : [])],
      bullets: h.bullets,
    })),
  },
  { title: "Publication", entries: [{ title: resume.publication.title, note: resume.publication.status }] },
  {
    title: "Projects",
    entries: [
      ...projects.filter((p) => p.bullets?.length).map((p) => ({ title: real(p.title), detail: list(p.tech), date: real(p.year), links: code(p.github), bullets: p.bullets })),
      { title: resume.extraProject.title, detail: resume.extraProject.tech.join(", "), date: resume.extraProject.date, bullets: resume.extraProject.bullets },
    ],
  },
  {
    title: "Leadership and volunteering",
    entries: experience.filter((r) => !isTodo(r.title)).map((r) => ({ title: real(r.title), detail: real(r.company), date: real(r.dates), note: real(r.summary) })),
  },
  { title: "Certificates", entries: resume.certificates.map((c) => ({ title: "", note: c })) },
];

export const sections = all.filter((s) => s.entries.length);
