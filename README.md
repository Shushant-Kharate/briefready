# BriefReady

**What can I safely put in the estimate?**

Paste a client's website request. BriefReady sorts it into what they clearly asked for, what they said vaguely and what nobody has decided, with the client's own words beside each point. Only clear requests reach the deliverables checklist. It also writes a short message with the questions worth asking first.

Built for CodeUnited India 2026, Round 2, by team Quote First (Shushant Kharate, solo entry).

## Try it

1. Choose the **Café** example and press **Sort this request**.
2. Look at Friday. The client asked for it, so it shows as "You have not accepted this yet", not as a deadline.
3. Press **Use the example reply**, then **Add reply**. Ordering moves out of scope and the menu becomes a PDF link.
4. Do that once more. The client now contradicts themselves, so both quotes appear side by side and you choose.

No account or key is needed.

## The rule

A client asking for something is not the same as both sides agreeing to it. Rules and an optional AI model can *suggest* points. Code then checks each one:

1. The quoted words must be in the sentence they claim to come from. If not, the point is dropped.
2. The whole clause is read. "Maybe", "later", "if" or a question makes it Unclear. "No", "skip" or "abhi nahi" puts it out of scope.
3. A vague word such as "modern" or "ASAP" is never a requirement.
4. If the client contradicts themselves, both quotes are shown and the user decides.
5. Only the user can mark a date or a price as agreed.
6. Missing decisions come from a fixed website checklist, so the same text always gives the same list.

| Sentence | Result |
| --- | --- |
| Add checkout. | On the checklist |
| Don't add checkout. | Out of scope |
| Maybe add checkout later. | Unclear |
| Can we add checkout? | Unclear, becomes a question |

## How it fits together

```
message -> sentences and clauses (lib/text.ts)
        -> suggested points: rules (lib/catalog.ts) + optional Gemini (lib/model.ts)
        -> check against the client's clause, settle conflicts (lib/analyze.ts)
        -> brief, checklist and message (lib/brief.ts)
```

The rules run in the browser. The server route `app/api/analyze` is used only when the user turns Gemini on. It masks emails and phone numbers, validates the answer with Zod, retries once and never logs the message.

Stack: Next.js, TypeScript, React, Zod, plain CSS, Vitest, Playwright, axe. Saved work stays in `localStorage`.

## Results

Scores count work items, on requests labelled by hand-written expected answers in `tests/`.

| | Checklist entries supported | Requested items found | Hedged, refused or questioned items kept out |
| --- | --- | --- | --- |
| 15 held-out requests, first run | 36 of 39 | 36 of 36 | 11 of 13 |
| 25 requests used while tuning, first run | 51 of 54 | 51 of 54 | 25 of 25 |
| Both sets after fixes | 91 of 91 | 91 of 91 | 38 of 38 |

The first row is the fairest number. The last row only shows that the misses were fixed. These are small sets, and the requests and labels were written with an AI assistant, not collected from real clients.

## Limits

- Website requests only, in English plus a short list of Romanised Hindi phrases.
- The rules know about 25 kinds of website work. Anything else shows under "not sorted" for the user to add, unless Gemini picks it up.
- Gemini has been tested with simulated answers only, and is off unless the server has a key.
- A short reply such as "yes" or "the second one" is not matched to the question it answers.
- Rate limiting is per server instance, which slows down a script but is not a full defence.
- Vercel and Google may keep their own request metadata.

## Run it

```
npm install
npm run dev         # http://localhost:5210
npm test            # rules, model and route tests
npm run evaluate    # the scores above
npm run build && npm start, then npm run e2e   # browser tests, uses Microsoft Edge
```

To turn Gemini on, set `GEMINI_API_KEY`. `GEMINI_MODEL` is optional and defaults to `gemini-flash-latest`.

## AI use

Claude (Anthropic) wrote most of the code and tests from the Round 1 plan. Codex (OpenAI) helped with planning in Round 1. Gemini (Google) is the optional model inside the product.
