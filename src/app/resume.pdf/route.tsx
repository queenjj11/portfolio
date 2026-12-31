import { renderToBuffer } from "@react-pdf/renderer";
import { cacheLife } from "next/cache";
import { ResumePdf } from "@/lib/resume-pdf";

/** Built from src/content/site.ts, so the PDF never drifts from the site. */
async function build() {
  "use cache";
  cacheLife("max");
  return (await renderToBuffer(<ResumePdf />)).toString("base64");
}

export async function GET() {
  return new Response(Buffer.from(await build(), "base64"), {
    headers: { "Content-Type": "application/pdf" },
  });
}
