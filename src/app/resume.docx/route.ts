import { cacheLife } from "next/cache";
import { resumeDocx } from "@/lib/resume-docx";

/** The editable version of /resume.pdf, from the same content. */
async function build() {
  "use cache";
  cacheLife("max");
  return resumeDocx();
}

export async function GET() {
  return new Response(Buffer.from(await build(), "base64"), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  });
}
