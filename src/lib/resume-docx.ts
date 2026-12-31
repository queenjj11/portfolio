import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, TabStopType, TextRun,
} from "docx";
import { person } from "@/content/site";
import { contact, headline, sections, summary, type Entry } from "@/lib/resume";
import { isTodo } from "@/lib/todo";

const FONT = "Arial";
const RED = "B3200A";
const INK = "1A1514";
/** Twentieths of a point. A4 with the same margins as the PDF. */
const PAGE = { width: 11906, height: 16838 };
const MARGIN = { top: 800, bottom: 800, left: 920, right: 920 };
const RIGHT = PAGE.width - MARGIN.left - MARGIN.right;

const link = ({ label, href }: { label: string; href: string }) =>
  new ExternalHyperlink({ link: href, children: [new TextRun({ text: label, underline: {}, color: INK })] });

function item(e: Entry): Paragraph[] {
  const out: Paragraph[] = [];
  const last = (n: number, of: number) => (n === of - 1 ? (e.bullets ? 100 : 30) : 20);
  const lines = (e.title ? 1 : 0) + (e.note ? 1 : 0) + (e.bullets?.length ?? 0);
  if (e.title) {
    out.push(new Paragraph({
      keepNext: lines > 1,
      tabStops: [{ type: TabStopType.RIGHT, position: RIGHT }],
      spacing: { after: last(0, lines) },
      children: [
        new TextRun({ text: e.title + (e.detail ? ": " : ""), bold: true }),
        ...(e.detail ? [new TextRun(e.detail)] : []),
        ...(e.links ?? []).flatMap((l) => [new TextRun("   "), link(l)]),
        ...(e.date ? [new TextRun({ text: `\t${e.date}` })] : []),
      ],
    }));
  }
  if (e.note) out.push(new Paragraph({ text: e.note, spacing: { after: last(out.length, lines) } }));
  e.bullets?.forEach((b) => out.push(new Paragraph({ text: b, numbering: { reference: "dots", level: 0 }, spacing: { after: last(out.length, lines) } })));
  return out;
}

/** The same résumé as an editable Word file, with real headings, lists and links. */
export function resumeDocx() {
  const doc = new Document({
    title: `${person.name}, résumé`,
    creator: person.name,
    description: headline,
    styles: {
      default: {
        document: { run: { font: FONT, size: 20, color: INK }, paragraph: { spacing: { line: 252 } } },
        title: { run: { font: FONT, size: 56, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 40 }, keepNext: true } },
        heading1: { run: { font: FONT, size: 24, bold: true, color: RED }, paragraph: { spacing: { before: 200, after: 90 }, keepNext: true } },
      },
      // Pages and Quick Look skip the document default, so the body style names its font too.
      paragraphStyles: [{ id: "Normal", name: "Normal", quickFormat: true, run: { font: FONT, size: 20, color: INK }, paragraph: { spacing: { line: 252 } } }],
    },
    numbering: {
      config: [{
        reference: "dots",
        levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 220, hanging: 220 } } } }],
      }],
    },
    sections: [{
      properties: { page: { size: PAGE, margin: MARGIN } },
      children: [
        new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(person.name)] }),
        new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: headline, bold: true, size: 23, color: RED })] }),
        new Paragraph({
          spacing: { after: 140 },
          children: [
            ...(isTodo(person.location) ? [] : [new TextRun(`${person.location}   `)]),
            ...contact.flatMap((c, i) => [...(i ? [new TextRun("   ")] : []), link(c)]),
          ],
        }),
        new Paragraph({ text: summary }),
        ...sections.flatMap((sec) => [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 2 } },
            children: [new TextRun(sec.title)],
          }),
          ...sec.entries.flatMap(item),
        ]),
      ],
    }],
  });
  return Packer.toBase64String(doc);
}
