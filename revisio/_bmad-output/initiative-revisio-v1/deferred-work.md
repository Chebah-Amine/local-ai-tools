
## Deferred from: code review of epic E05 (2026-12-27)

- `src/server/server.ts:151`: the Content Security Policy has no `frame-ancestors 'none'`, and responses have no `Cross-Origin-Resource-Policy: same-origin`.

## Deferred from: code review of epic E02

- `src/generation/adapters/edge.ts`: any launch failure reads "Edge required".
- `src/generation/checks/diagrams.ts`: text leaving its box and shapes outside the frame are unchecked.
- `src/generation/steps/diagrams.ts`: a partial version may be replaced by a poorer one; the tally omits ignored chapters.
- `src/generation/steps/diagram-check.ts`: an empty or unknown repair costs a round silently.
- `src/format/diagrams.ts` (`diagramsAnswerSchema`): 0 or too many diagrams fails without repair.
- `src/ui/library.ts`: a first partial publication shows as a failed update; a complements-only chapter stays "to generate".
- `src/ui/notes/chapter.ts`: a dropped diagram leaves no trace.
- `sheet.css`: diagram text is near 8 px at 390 px wide.
- `src/ui/notes/inline.ts`: `x **n**m` is read as bold.
- `prompts/diagrams-review.md`: silent on complements drawn without citation.

## Deferred from: code review of epic E03

- `maxQuestions` and `maxCards` are outside the fingerprint: changing one needs `--force`.
- `prompts/quiz.md` hardcodes 12 to 18 questions.
- The "QCM écrit" and "Cartes écrites" lines omit removals.
- `src/generation/checks/quiz.ts`: letter and rank references are checked in the explanation only; that regex misses some forms and rejects « l'option A du contrat ».
- `src/generation/checks/quiz.ts`: choices differing by case only are judged identical.
- No duplicate-question check.
- `src/generation/steps/derived-check.ts`, `src/generation/steps/support.ts`: Claude text is printed unfiltered and unbounded.
