import { ask, MAX_QUESTION } from "../_lib/handbook/core.js";
import { overLimit } from "../_lib/handbook/limit.js";

const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Use the project page to ask." }, 403);
  const raw = await request.text();
  if (raw.length > 4000) return json({ error: "The question is too long." }, 413);
  let question;
  try { question = String(JSON.parse(raw).question || "").trim(); } catch (e) { return json({ error: "Send JSON with a question." }, 400); }
  if (question.length < 3) return json({ error: "Type a question first." }, 400);
  if (question.length > MAX_QUESTION) return json({ error: `Keep the question under ${MAX_QUESTION} characters.` }, 400);
  if (await overLimit(request, "ask", 8, 60)) return json({ error: "That is a lot of questions. Please wait a minute and try again." }, 429);
  const { usage, ...result } = await ask(env.AI, question);
  return json(result);
}
