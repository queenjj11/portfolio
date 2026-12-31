// Lists every placeholder and empty link left in src/content/site.ts.
import { readFileSync } from "node:fs";

const file = "src/content/site.ts";
const lines = readFileSync(new URL(`../${file}`, import.meta.url), "utf8").split("\n");
const missing = [];
let inComment = false;

lines.forEach((line, i) => {
  if (line.includes("/*")) inComment = true;
  if (!inComment) {
    for (const m of line.matchAll(/todo\("([^"]+)"\)/g)) missing.push([i + 1, m[1]]);
    const link = line.match(/^\s*(githubUsername|linkedin|github|demo): ""/);
    if (/^\s*photo: ""/.test(line)) missing.push([i + 1, "your headshot"]);
    if (link) missing.push([i + 1, `${link[1]} link is empty`]);
  }
  if (line.includes("*/")) inComment = false;
});

if (!missing.length) console.log("Every slot is filled in.");
else {
  console.log(`${missing.length} things left to fill in:\n`);
  for (const [n, label] of missing) console.log(`  ${file}:${n}  ${label}`);
}
