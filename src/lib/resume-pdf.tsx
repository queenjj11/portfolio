import path from "node:path";
import { Document, Font, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { person } from "@/content/site";
import { contact, headline, sections, summary, type Entry } from "@/lib/resume";
import { isTodo } from "@/lib/todo";

// Embedded, so the résumé looks the same in every viewer and printer.
Font.register({
  family: "Familjen",
  fonts: [
    { src: path.join(process.cwd(), "src/lib/fonts/familjen-grotesk-latin-400-normal.woff"), fontWeight: 400 },
    { src: path.join(process.cwd(), "src/lib/fonts/familjen-grotesk-latin-700-normal.woff"), fontWeight: 700 },
  ],
});
// Whole words only: a hyphen in the middle of one would confuse a résumé parser.
Font.registerHyphenationCallback((word) => [word]);

const INK = "#1a1514";
const RED = "#b3200a";

const s = StyleSheet.create({
  page: { paddingVertical: 40, paddingHorizontal: 46, fontFamily: "Familjen", fontSize: 10.5, lineHeight: 1.35, color: INK },
  name: { fontWeight: 700, fontSize: 28, letterSpacing: -0.7, lineHeight: 1.1 },
  headline: { fontWeight: 700, fontSize: 11.5, color: RED, marginTop: 3, marginBottom: 4 },
  contact: { flexDirection: "row", flexWrap: "wrap", columnGap: 14 },
  h: { fontWeight: 700, fontSize: 12, color: RED, marginTop: 11, marginBottom: 5, paddingBottom: 2, borderBottomWidth: 1, borderBottomColor: RED },
  b: { fontWeight: 700 },
  row: { flexDirection: "row", justifyContent: "space-between", columnGap: 12 },
  item: { marginBottom: 5 },
  tight: { marginBottom: 1.5 },
  bullet: { flexDirection: "row", marginTop: 1.5 },
  dot: { width: 11 },
  link: { color: INK, textDecoration: "underline" },
});

function Item({ e }: { e: Entry }) {
  return (
    <View style={e.bullets ? s.item : s.tight} wrap={false}>
      {e.title !== "" && (
        <View style={s.row}>
          <Text style={{ flex: 1 }}>
            <Text style={s.b}>{e.title}{e.detail ? ": " : ""}</Text>
            {e.detail}
            {e.links?.map((l) => <Text key={l.href}>{"   "}<Link src={l.href} style={s.link}>{l.label}</Link></Text>)}
          </Text>
          {e.date && <Text>{e.date}</Text>}
        </View>
      )}
      {e.note && <Text>{e.note}</Text>}
      {e.bullets?.map((b) => (
        <View key={b} style={s.bullet}>
          <Text style={s.dot}>•</Text>
          <Text style={{ flex: 1 }}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

/** One column of real text in reading order, so applicant tracking systems can read it. */
export function ResumePdf() {
  return (
    <Document title={`${person.name}, résumé`} author={person.name} subject={headline} language="en">
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{person.name}</Text>
        <Text style={s.headline}>{headline}</Text>
        <View style={s.contact}>
          {!isTodo(person.location) && <Text>{person.location}</Text>}
          {contact.map((c) => <Link key={c.href} src={c.href} style={s.link}>{c.label}</Link>)}
        </View>
        <Text style={{ marginTop: 8 }}>{summary}</Text>
        {sections.map((sec) => (
          <View key={sec.title}>
            {/* A heading never sits alone at the foot of a page. */}
            <View wrap={false}>
              <Text style={s.h}>{sec.title}</Text>
              <Item e={sec.entries[0]} />
            </View>
            {sec.entries.slice(1).map((e, i) => <Item key={i} e={e} />)}
          </View>
        ))}
      </Page>
    </Document>
  );
}
