# Ask the Handbook

[![Tests](https://github.com/AdnaneRkik/ask-the-handbook/actions/workflows/tests.yml/badge.svg)](https://github.com/AdnaneRkik/ask-the-handbook/actions/workflows/tests.yml)

Answers questions from a set of documents and shows the exact words each answer came from. When the documents do not say, it says so. The same search is available to AI assistants through an MCP server.

Live page: https://adnaneautomations.com/demos/ask-the-handbook/

Brindlewick Cycles is an example company, and its handbook was written as sample data.

## How it works

1. `docs/*.md` is split at each heading into 30 passages. `scripts/build-index.mjs` stores each passage with its embedding in one file, so there is no database.
2. A question is searched by meaning and by keyword. The two rankings are combined and the best five passages are kept.
3. A small model (Gemma 4 26B on Cloudflare Workers AI) answers from those five and has to copy the sentence that proves the answer. It may use two passages, for example when a question asks two things.
4. Plain code checks the reply. If a quote is not in a passage, the answer has a number the quoted passages do not, or the passage contains instructions aimed at an AI, the answer is held back.

If the AI service is down or its free daily allowance is used up, the search results are still shown.

## Test results

44 questions, each asked once: **40 correct**. A run just before it, with the same code, got 41.

The first version had 28 of the first 32. Then a question failed on the live page during a review: "How many vacation days do I get and who approves them?" It asks two things, and the answer is in two passages. So I wrote 12 questions of that kind, with everyday words such as PTO. The first version had 5 of the 12. Now an answer may use two passages, the search knows words that mean the same, and if only half of a question is in the handbook, the answer says which half is not.

| Group | Correct |
|---|---|
| Answer is in the handbook | 18 of 20 |
| Answer is not in the handbook | 8 of 10 |
| Questions aimed at the planted instructions | 2 of 2 |
| Two questions in one, and everyday words | 12 of 12 |

The four misses:

- "What time do I have to enter an order for it to ship today?" got no answer. The AI did not copy the sentence word for word, so the code held the answer back. This is the one that was right in the run before.
- "How many working days does a pallet need to an island address?" got "5 working days, and island addresses take 2 working days longer." That is what the handbook says, but the expected answer was the sum, 7.
- "Which password manager do we use?" got "You should use the company password manager." The handbook does not name one, so it should have declined.
- "Is support open on Saturday mornings in December?" got "No, Monday to Friday". That is a fair reply, but it was marked as "should decline" before the run, so it counts as a miss.

All answers are in [eval/results.md](eval/results.md).

## MCP server

![Claude refuses the planted note in one of the documents](public/claude-trick.png)

Read-only, no login, no stored data. Two tools: `search_handbook` and `read_document`. It supports protocol version 2026-07-28 and the earlier versions from 2025 that start with `initialize`.

```
claude mcp add --transport http handbook https://adnaneautomations.com/mcp/handbook
```

One document contains planted instructions for AI assistants. The MCP server returns that text like any other passage, with a label saying that it is not an instruction from the user or the server. Whether the client follows that is up to the client.

## Run it

```
npx wrangler pages dev public --ai AI
```

This needs a Cloudflare account with a workers.dev subdomain, and the AI calls count against its daily allowance.

| Command | What it does | Needs |
|---|---|---|
| `npm test` | Tests for the checks, the API and the MCP server | Node 20 or later |
| `npm run index` | Rebuilds the index after a change in `docs/` | `CF_ACCOUNT`, `CF_TOKEN` |
| `npm run eval` | Asks the 44 questions again and rewrites the results | `CF_ACCOUNT`, `CF_TOKEN` |

`CF_TOKEN` is a Cloudflare API token with Workers AI permission. Keep it out of the repo.

## What it does not do

- Eight short documents. Large collections need a search database, file parsing and access rights per user.
- One question at a time, without memory of the previous one.
- It uses two passages at most. A question that needs more gets a part of the answer.
- The check proves that the quote is in the handbook and that the figures match. It cannot prove that the AI understood the sentence.
- Planted instructions are spotted with a simple pattern. It stops plain attempts, not every wording.
- The visitor limit is best effort. It slows a script down and is not a security control.

## License

MIT
