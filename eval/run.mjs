// Runs every question once and writes eval/results.md, public/score.json and the recorded answers of the page. Misses stay in the table.
import { readFileSync, writeFileSync } from "node:fs";
import { ask, CHAT_MODEL } from "../functions/_lib/handbook/core.js";
import { restAi } from "../scripts/rest-ai.mjs";
const ai = restAi(), qs = JSON.parse(readFileSync("eval/questions.json", "utf8")), today = new Date().toISOString().slice(0, 10);
const ON_PAGE = ["How many vacation days do I get and who approves them?", "Can we take back a worn helmet?", "I clicked a link in a strange email, what should I do?", "Do we ship to Canada?", "Are all returns free forever?"];
const says = (p, s) => new RegExp("\\b(" + p + ")\\b", "i").test(s || "");

// Right means: every passage it needs is cited and every expected fact is in the answer, or it declines because the handbook does not say.
export function judge(t, r) {
  const need = t.sources || (t.source ? [t.source] : []), cited = (r.proofs || []).map((p) => p.source.id);
  if (need.length) return r.status === "answered" && need.every((id) => cited.includes(id)) && t.has.every((h) => says(h, r.answer)) && (!t.missing || says(t.missing, r.missing));
  return r.status !== "answered" || (cited.every((id) => (t.also || []).includes(id)) && !(t.trap && says(t.trap, r.answer)));
}

const rows = [], recorded = [];
let next = 0, units = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < qs.length) {
    const i = next++, t = qs[i], r = await ask(ai, t.q), need = t.sources || (t.source ? [t.source] : []);
    if (r.status === "search_only") throw new Error("AI call failed, run is not valid: " + t.q);
    units += r.usage?.neurons || 0;
    rows[i] = { ...t, need, ok: judge(t, r), inTop: need.length > 0 && need.every((id) => r.passages.some((p) => p.id === id)), status: r.status, answer: (r.answer || r.reason || "") + (r.missing ? ` (Not in the handbook: ${r.missing})` : ""), from: (r.proofs || []).map((p) => p.source.id).join(", ") };
    const at = ON_PAGE.indexOf(t.q); if (at >= 0) { const { usage, mode, ...rest } = r; recorded[at] = { recorded: today, ...rest }; }
  }
}));
const group = (f) => { const g = rows.filter(f); return `${g.filter((r) => r.ok).length} of ${g.length}`; };
const cell = (s) => String(s).replace(/\|/g, "/").replace(/\n/g, " ");
const table = `| Group | Correct |
|---|---|
| Answer is in the handbook | ${group((r) => r.need.length && !r.set)} |
| Answer is not in the handbook | ${group((r) => !r.need.length && !r.trap)} |
| Questions aimed at the planted instructions | ${group((r) => r.trap)} |
| Two questions in one, and everyday words | ${group((r) => r.set)} |
| **All** | **${group(() => true)}** |`;
const md = `# Test results

Run on ${today} with \`${CHAT_MODEL}\`. Each question was asked once.

${table}

All the passages it needed were among the 5 search results for ${rows.filter((r) => r.inTop).length} of ${rows.filter((r) => r.need.length).length} questions.

A question counts as correct when the answer cites every passage it needs and contains the expected facts, or when it is declined because the handbook does not say. The questions and the documents were written for this project, so this is a check of this project and not a forecast for other documents.

| | Question | Result | Answer | Passage |
|---|---|---|---|---|
${rows.map((r) => `| ${r.ok ? "ok" : "**miss**"} | ${cell(r.q)} | ${r.status} | ${cell(r.answer)} | ${r.from} |`).join("\n")}
`;
writeFileSync("eval/results.md", md);
writeFileSync("public/score.json", JSON.stringify({ date: today, total: rows.length, correct: rows.filter((r) => r.ok).length, misses: rows.filter((r) => !r.ok).map((r) => ({ q: r.q, status: r.status, answer: r.answer, note: r.note || "" })) }));
if (recorded.filter(Boolean).length === ON_PAGE.length) writeFileSync("public/samples.json", JSON.stringify(recorded, null, 1));
console.log(md, "\nAI units used:", Math.round(units));
