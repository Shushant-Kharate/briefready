# BriefReady

**Know what you agreed to, and prove what changed.**

Freelancers price website jobs from a few lines of chat, and then the client changes their mind. BriefReady sorts a client's message into what they clearly asked for, what is vague and what nobody has decided, with the client's own words beside each point. When the client replies, it shows every change before anything updates and keeps a history you can send back to them.

- **Live app:** https://briefready-nine-azure.vercel.app/ (no account, no key)
- **Scores and limits:** https://briefready-nine-azure.vercel.app/results

Built for CodeUnited India 2026 by team Quote First (Shushant Kharate, solo entry).

## Try it in two minutes

1. Choose the **Café** example and press **Sort this request**. "Maybe online ordering later" is under "Not sure yet", and Friday waits for your decision.
2. Open **Reply** and press **Use the example reply**: `1 yes, 2 no, 3 PDF, 4 I will send them Thursday, 5 zomato.com`. Then press **See what changes**. Five short answers become five changes you can accept or reject.
3. Accept them, open **Brief** and press **I sent my price**.
4. Go back to **Reply** and use the next two example replies. The client asks for ordering, then drops it again, in Hinglish. Choose which answer stands.
5. Open **Brief** and scroll to **What changed**: a change note for the client, a comparison of any two versions, and the dated history.

To see it from the client's side, open **Ask** and press **See what the client sees**.

In a hurry? **Open a finished conversation** on the start page does all of this for you.

## The three Round 3 improvements

The Round 2 version is tagged [`round-2`](https://github.com/Shushant-Kharate/briefready/tree/round-2). [See everything that changed since](https://github.com/Shushant-Kharate/briefready/compare/round-2...main).

| Promised in Round 2 | "Done when" | Where it is proved |
| --- | --- | --- |
| **Client replies, with a preview of every change** | A client can answer all five questions in one short message and the user can review and accept the changes without retyping anything | `tests/replies.test.ts`, "five answers in one short message", and `tests/browser.mjs` |
| **Changed scope, with a decision history** | After a client changes their mind twice, the user can show exactly what changed since the first brief, with the client's words for each change | `tests/history.test.ts`, "a client who changes their mind twice", and `tests/browser.mjs` |
| **Mixed Hindi and English requests, properly tested** | Results are published for at least 40 mixed-language messages kept apart from tuning | Run on five sets of 40 unseen messages, with every message and mark in `tests/fair`. On the last set the app found 90 of 118 requested items. See [Results](#results) |

## What it does

**Sorting a request**
- Reads English, Hinglish and Hindi in Devanagari, and always quotes the client's original spelling
- Works in four short steps: Check, Ask, Reply, Brief
- Sorts points into Client wants, You decide, Not sure yet, Not in this version and Still to ask
- Reads the words around each item to keep "maybe", "if", questions and refusals off the checklist. It misses some: see [Results](#results)
- Keeps dates and budgets under "You decide" until the user agrees to them
- Lists requests it has no name for in the client's own words, such as "per kg rate" or "holiday list"
- Reads jobs on an existing site: what to fix, remove or leave alone. It still misreads some of these
- Puts sentences it can't sort under "We couldn't place this", for the user to place
- Says so when the text doesn't look like a website request

**Client replies**
- Matches short answers such as "1 yes, 2 PDF, 3 no" to the questions that were sent
- Knows that "yes" means different things: yes to "Can I leave ordering for later?" takes ordering out
- Sends the questions on WhatsApp with a link, where the client taps answers and sends them back
- Shows each change before it happens: before, after, the client's words and the question they answered
- Warns when a reply names a point but changes nothing, in case the app missed a "no"
- Lets the user skip a change or correct a match, and never overwrites a manual edit

**Changed scope**
- Marks the version the price was sent for and labels what is new or changed since
- Shows both quotes when the client contradicts themselves, and asks again if they change their mind again
- Keeps a dated history, compares any two versions and shows topics that changed more than once
- Writes a change note for the client in English or Hinglish. It never makes up a price

**Output and safety**
- An editable message with up to five questions, in English or Hinglish
- An editable brief as WhatsApp text or Markdown
- Undo, which stays on record in the history
- Work, typed text and an open preview survive a refresh. One button deletes everything

## The rule behind it

A client asking for something is not the same as both sides agreeing to it.

| Sentence | Result |
| --- | --- |
| Add checkout. | Client wants |
| Don't add checkout. / Checkout nahi chahiye. | Not in this version |
| Maybe add checkout later. / Checkout baad mein dekhenge. | Not sure yet |
| Can we add checkout? | Not sure yet, becomes a question |

## How it fits together

```
message ─► words.ts     one spelling for Hinglish and Devanagari, with a map back to the original letters
        ─► text.ts      sentences and clauses, and how firm each clause is
        ─► catalog.ts   about 30 kinds of website work and 13 decisions
        ─► own-words.ts requests the catalogue has no name for, in the client's words
        ─► analyze.ts   checks each point against the client's clause and settles messages in order
reply   ─► answers.ts   which question each short answer belongs to, and what it means there
        ─► link.ts      puts the questions inside a link, and the client's taps back into a short reply
        ─► session.ts   runs the reply without saving it (preview), then applies the user's decisions
        ─► history.ts   snapshots, comparison, repeated changes and the change note
        ─► brief.ts     checklist, brief and message
```

- **The preview can't disagree with the result.** It runs the same calculation as applying the reply, then compares the two briefs. A test checks this.
- **History is kept, not recalculated.** Each step stores a copy of the brief, so old versions don't change when the rules do.
- **The reply link needs no server.** The questions sit after the `#`, which browsers don't send. The client sends the answers back themselves. A browser test checks that neither reaches the server.
- **Everything runs in the browser.** Work is saved in `localStorage` and checked with Zod when it is loaded. Briefs from the Round 2 version still open.
- **Optional Gemini mode.** `app/api/analyze` can ask Gemini for work the rules missed. Its answers go through the same checks. It is off on the live site.

**The hardest part** was the word "no". In "Login nahi, gallery chahiye" the refusal comes after the item, but in "No login, we need a gallery" it comes before. "Kyun nahi" means "why not", "bhool mat jana" means "don't forget", and in "1 yes, 2 no, 3 PDF" the "no" must not reach the PDF. Each of these is a test.

Stack: Next.js, TypeScript, React, Zod, plain CSS, Vitest, Playwright and axe. Hosted on Vercel.

## Results

**Mixed Hindi and English**, 40 messages in each set

| | Requested items found | Confirmed points that were right | Refused or undecided items kept off the checklist | Dates and budgets read correctly |
| --- | --- | --- | --- | --- |
| Set 1, first run | 43 of 123 (35%) | 50 of 61 | 34 of 36 | 21 of 37 |
| Set 1 after fixes, not a fair score | 104 of 123 (85%) | 139 of 142 | 36 of 36 | 33 of 37 |
| Set 2, first run | 82 of 122 (67%) | 95 of 123 | 25 of 37 | 24 of 37 |
| Set 3, first run | 80 of 114 (70%) | 96 of 119 | 33 of 38 | 28 of 37 |
| Set 4, first run | 79 of 110 (72%) | 89 of 116 | 26 of 37 | 27 of 38 |
| **Set 5, first run, the app as it is today** | **90 of 118 (76%)** | **114 of 135 (84%)** | **33 of 34 (97%)** | **27 of 35 (77%)** |

The last row is the fair score. The rules were committed before each unseen set was run, and each set was run once. When mistakes were fixed after a set, a test checked that nothing the judges had marked right was lost.

What the test changed:

- **Set 1** showed that 30 named features are not enough. Clients asked for a per kg rate, a holiday list or a warranty policy. The app now lists such requests in the client's own words.
- **Set 2** showed that this had made refusals worse: 12 of 37 refused or undecided items were confirmed. "Show the live location, but leave that for phase 2" was one. A refusal that points back with "it" or "that" now covers what came before.
- **Set 3** still lost 14 requests without a warning. An independent AI review then found more: "forget the online payment" was ignored, conditions were read as refusals, and headings were listed as work. Those were fixed.
- **Set 4** was worse on refusals: 11 of 37 refused or undecided items were confirmed. The app didn't know everyday phrases such as "blog vlog kuch nahi". Two more AI reviews then found odd words listed as work, requests that disappeared beside the word "site", and cancellations that were ignored. All of these were fixed, and a reply that names a point without changing it now asks about it.
- **Set 5** is the best run so far, and shows what is still wrong. 3 of 118 requests were lost without a warning, and 2 were filed under "Not in this version" by mistake. 21 of 135 confirmed points were wrong, mostly facts or cut-off phrases. 11 of 24 refusals were kept off the checklist but not shown as refused.

How it was done: an AI assistant wrote the messages and the answers, and separate AI judges marked the results, one judge per run, with no second marker. They are not messages from real clients. The writers of sets 1 and 2 had seen one example of the app's output; the writers of the later sets had not. A second reader checked the answers for set 1 only. Partly found items count as not found. The last column covers the dates and budgets clients gave. In the last set it also read 2 that weren't there. Every message, answer, output and mark is in [`tests/fair`](tests/fair), and a test checks that the published numbers match them.

**English**

| | Checklist entries supported | Requested items found | Hedged, refused or questioned items kept out |
| --- | --- | --- | --- |
| 15 requests kept apart, first run in Round 2 | 36 of 39 | 36 of 36 | 11 of 13 |
| 25 requests used while tuning, first run in Round 2 | 51 of 54 | 51 of 54 | 25 of 25 |
| Both sets after fixes, Round 3 | 92 of 92 | 92 of 92 | 38 of 38 |

The first row is the fairest number, and it belongs to the Round 2 version. Today's version has had no new unseen English test. These are small sets, written with an AI assistant and not collected from real clients.

**Usability.** A friend who tried the app said the phone screen was confusing, and that someone who isn't technical wouldn't understand it. AI agents playing such a user then found where people would get stuck. The first result was 8.4 screens long with 87 controls and no clear next step. It is now 2.2 screens with 29, split into four steps with one main button each. The agents also found that a list of pages was cut to one item, that "later" was shown as "no", and that a change of mind was hard to read. All three are fixed. One person is a very small test.

**Automated tests:** 239 pass. Browser tests also run the main journeys at desktop and phone sizes, with an accessibility scan on each screen. They cover nonsense, very long text, repeated clicks, refreshes in the middle of a preview, two open tabs, damaged saved data, and blocked storage and clipboard.

## Limits

- Website requests only. A mobile app or a logo is noted, but not broken down.
- It has names for about 30 kinds of website work. Other requests are listed in the client's own words, which can be cut short.
- It can miss part of a long list, so read the client's message beside the checklist before quoting. The scores above show how often.
- Hindi and English only. No Marathi or other languages.
- History dates show when something was added to the app, not when the client sent it.
- The reply link doesn't update the brief by itself. The client's answers come back on WhatsApp and the user pastes them in.
- Work stays in one browser. There is no account or sync.
- Gemini mode has been tested with simulated answers only, never with a live key.

## Run it

You need Node.js 20.9 or newer.

```
git clone https://github.com/Shushant-Kharate/briefready.git
cd briefready
npm install
npm run dev         # http://localhost:5210
```

```
npm test            # all automated tests
npm run evaluate    # the English scores and the practice messages
npm run build
npm start           # then, in a second terminal:
npm run e2e         # browser tests, uses Microsoft Edge (set BROWSER=chrome for Chrome)
```

No environment variables are needed. To try Gemini mode, set `GEMINI_API_KEY`. `GEMINI_MODEL` is optional.

## Roadmap

1. **Next month: answers that arrive by themselves.** Today the client sends link answers on WhatsApp and the user pastes them in. The next step is a short-lived mailbox that holds encrypted answers until the freelancer opens them. *For freelancers with several clients at once. Needs a small server store, automatic deletion and a privacy note.*
2. **Next month: more real messages.** The test sets were written by an AI assistant. The next one should come from working freelancers, with permission, and its first-run score will be published too.
3. **In three months: more kinds of jobs.** App, design and video projects each need their own list of work and decisions. *For small studios that sell more than websites. Needs input from people who do that work.*
4. **In three months: Marathi.** It shares its script with Hindi, so the reader can be reused. The words and refusals need a native speaker's review.
5. **Later: shared briefs.** An optional account, so two people can work on one brief. It needs accounts and a full privacy policy, so it comes last.

## My role, and what a real user changed

I led this project alone. I decided what to build and what to leave out, and chose to add the reply link. I tried the app on my phone, and a friend who sat with me told me the screen was confusing. I agreed, so I had the phone design rebuilt into four short steps with one main button each.

**AI use:** I used Claude (Anthropic) as my coding tool. It wrote most of the code, tests and documents under my direction. Codex (OpenAI) helped with planning in Round 1. Gemini (Google) is an optional model inside the product, off on the live site.

Shushant Kharate
