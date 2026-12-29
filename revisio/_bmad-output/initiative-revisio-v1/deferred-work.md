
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

## Deferred from: code review of epic E04

- `src/ui/cards/CardsScreen.tsx`: the card back may be read twice by a screen reader (live region that also takes the focus); never tried with a real one.
- `src/ui/cards/CardsScreen.tsx`: no undo of a judgment and no restart during a series.
- `src/ui/cards/CardsScreen.tsx`: on a complements-only sheet the screen does not say there will never be cards; same for the quiz.
- `src/ui/library.ts`, `src/ui/notes/chapter.ts`: the citable rule and the reading of derived supports are duplicated.
- `src/ui/styles/sheet.css`: the file is over 750 lines.
- `src/generation/checks/cards.ts`: fronts differing by punctuation only are not seen as duplicates.
- `src/generation/steps/derived-check.ts`: the second review round sees the repaired cards only, and the repair does not see the other fronts, so a reworded duplicate passes.
- `prompts/cards.md`: the "no slide number" rule is checked by neither the code nor the review.
- `src/generation/steps/cards.ts`: the run notification omits removed cards.
- `src/generation/steps/score.ts`: a complements-only sheet whose update failed still counts as expecting a quiz and cards, while the UI hides them.
- `src/generation/steps/score.ts`: quiz and cards files are parsed again after validation.
- `src/generation/checks/score.ts`: the score says « aucun chapitre » when chapters exist but none has anything to ask.
- `src/generation/adapters/claude.ts`: the `Read` tool (limited to an empty folder) is granted to calls that do not need it.
