// Splits docs/*.md at each "## " heading and stores the text with its embedding.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { restAi } from "./rest-ai.mjs";
const passages = [];
for (const file of readdirSync("docs").filter((f) => f.endsWith(".md")).sort()) {
  const [head, ...sections] = readFileSync("docs/" + file, "utf8").split(/^## /m);
  const doc = head.replace(/^# /, "").trim();
  sections.forEach((s, i) => { const [title, ...body] = s.trim().split("\n"); passages.push({ id: file.slice(0, 2) + "-" + (i + 1), doc, title, text: body.join(" ").trim() }); });
}
const { data } = await restAi().run("@cf/baai/bge-base-en-v1.5", { text: passages.map((p) => `${p.doc}. ${p.title}. ${p.text}`), pooling: "cls" });
passages.forEach((p, i) => { const n = Math.hypot(...data[i]); p.vector = data[i].map((x) => Math.round((x / n) * 1e4) / 1e4); });
writeFileSync("functions/_lib/handbook/index-data.js", "// Built by scripts/build-index.mjs from docs/. Do not edit.\nexport const PASSAGES = [\n" + passages.map((p) => JSON.stringify(p)).join(",\n") + "\n];\n");
writeFileSync("public/handbook.json", JSON.stringify(passages.map(({ vector, ...p }) => p)));
console.log(passages.length + " passages");
