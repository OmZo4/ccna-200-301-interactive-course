# Contributing

Thanks for helping make this a better CCNA resource! Corrections from people studying or working in networking are the most valuable contributions.

## Found a mistake?
Open an **issue** using the "Content correction" template. Please include:
- the lesson / lab / question (the URL after `#` is perfect, e.g. `#lesson-d2-stp`)
- what is wrong and what it should say
- a source if you have one (Cisco documentation, RFC, IEEE standard)

## Making changes yourself
1. Fork the repo and clone your fork.
2. `npm install` then `npm run dev` (see the README).
3. Make your change and check it in the browser.
4. Run `npm run typecheck` and `npm run build` — both must pass.
5. Open a pull request describing what you changed and why.

## Where things live
| To change… | Edit… |
|---|---|
| Lesson text, quizzes, flashcards | `src/data/lessons/<domain>.ts` |
| Packet simulations | `src/data/sims1.ts`, `src/data/sims2.ts` |
| Troubleshooting labs | `src/data/labs.ts` |
| Terminal labs and their checks | `src/data/challenges.ts` |
| IOS commands the simulator understands | `src/engine/ios.ts` |
| Glossary / exam questions | `src/data/glossary.ts`, `src/data/examExtra.ts` |
| Objective coverage table | `src/data/coverage.ts` |

### Content format
Lesson text is written in a small Markdown dialect inside template strings:
- inline code uses `«like this»` (guillemets), not backticks
- code blocks use `~~~ios` … `~~~` instead of triple backticks
- callouts: `> [!TIP]`, `> [!TRAP]`, `> [!NOTE]`, `> [!WARN]`, `> [!SUPP]`
- internal links: `[text](#lesson-d3-static)`, `[text](#sim-stp)`, `[text](#lab-dns)`, `[text](#terminal-ospf)`

### Rules
- Never copy real Cisco exam questions ("dumps") or copyrighted book text.
- Only add IOS commands that really exist; mark simulator limitations honestly.
- Keep explanations beginner-friendly: intuition first, then the technical detail.
