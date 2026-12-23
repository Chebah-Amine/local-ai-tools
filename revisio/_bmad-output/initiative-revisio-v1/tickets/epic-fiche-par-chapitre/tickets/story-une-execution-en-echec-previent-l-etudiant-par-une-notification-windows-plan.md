---
title: "Une exécution en échec prévient l'étudiant par une notification Windows"
type: feature
ticket: '4'
created: '2026-12-23'
status: built
baseline_revision: 'fd954039a92b7395f4d6ad5b1042e9f11eb91d16'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: []
deferred:
  - summary: >-
      Des notifications désactivées avant le tout premier envoi pourraient être annoncées comme envoyées.
    evidence: |-
      notify.ps1 accepte un Setting illisible ($null). À vérifier : sur un compte Windows où PowerShell n'a jamais notifié, désactiver les notifications, lancer le script et lire le code de sortie.
    location: >-
      src/generation/adapters/notify.ps1
    severity: medium (unverified)
---

<intent-contract>

## Intent

**Traces:** E01-REQ-12, INV-7

**Problem:** Un échec de `generate` ne se voit que dans le terminal : l'étudiant le découvre par hasard.

**Approach:** Un port `Notifier`, réalisé par un script PowerShell, envoie à la fin d'une exécution en échec une notification Windows, avec le même bilan que dans le terminal.

## Boundaries & Constraints

**Always:**
- INV-7 : IF la génération d'un support échoue, THEN Revisio shall prévenir l'étudiant par une notification.
- Les codes de sortie et messages de la préparation ne changent pas ; le bilan s'ajoute après eux.
- Notification et bilan : nom du cours (son identifiant), nombre de supports échoués, échec de découpage. Ni message d'erreur, ni nom de fichier, ni contenu du cours.
- Aucun paquet npm ajouté. Aucun envoi réel hors du test d'intégration Windows.

**Never:**
- Découpage, `course.json` (1.5), états par support, reprise, quota Claude (tickets suivants).
- Journal, interface, interception de Ctrl+C.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-12 | Préparation en échec | Cours vide, inconnu, fichier illisible, export raté ; faux `Notifier` | Un seul envoi ; même bilan sur le terminal ; code 1 | Message d'erreur inchangé |
| E01-REQ-12 | Erreur inattendue | La préparation lève une exception | Un seul envoi, code 1 | `Échec inattendu` inchangé |
| E01-REQ-12 | Succès | Préparation réussie | Aucun envoi, code 0 | Aucune |
| E01-REQ-12 | Usage | Argument absent ou en trop | Aucun envoi (aucune exécution), code 1 | Message d'usage inchangé |
| E01-REQ-12 | Envoi en panne | `Notifier` rend une erreur ou lève | Le terminal le signale après le bilan, code 1 | Aucune exception ne sort |
| E01-REQ-12 | Contenu | 2 supports échoués, découpage échoué | Le bilan nomme le cours, `2`, et le découpage | Aucune |
| E01-REQ-12 | Hors Windows | Adaptateur réel sous Linux | Erreur rendue, aucun processus lancé | Aucune exception |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `src/generation/generate.ts` -- `generate()` : usage (retour 1 sans exécution), puis `try/catch` autour de `prepare`, seul point de sortie en échec. `GenerateContext` reçoit les ports.
- `src/generation/ports.ts` -- `SlideRenderer` et son union `RenderResult`, forme à suivre pour `Notifier`.
- `src/generation/adapters/powerpoint.ts`, `export-slides.ps1` -- modèle à suivre : chemin complet de `powershell.exe`, `-NoProfile -NonInteractive -ExecutionPolicy Bypass -File`, délai, stderr UTF-8, refus hors `win32`. Comportement inchangé.
- `src/generation/main.ts` -- assemble les adaptateurs.
- `tests/generation/generate.test.ts`, `tests/generation/powerpoint.test.ts` -- construisent un `GenerateContext` : y ajouter un faux `Notifier` (jamais le vrai, même dans l'export PowerPoint local).

## Tasks & Acceptance

**Execution:**
- [x] `src/generation/ports.ts` -- port `Notifier` : envoie un titre et un texte, rend `{ ok: true } | { ok: false, error }`.
- [x] `src/generation/adapters/notify.ps1` -- toast WinRT (`Windows.UI.Notifications`) sous l'identifiant d'application de Windows PowerShell ; texte posé par nœuds XML, jamais concaténé ; code non nul et raison sur stderr si l'envoi échoue ou si les notifications sont désactivées.
- [x] `src/generation/adapters/windows.ts` -- `windowsNotifier` : lance le script, délai court.
- [x] `src/generation/generate.ts` -- en échec : écrire le bilan, envoyer une fois, signaler une panne d'envoi.
- [x] `src/generation/main.ts` -- brancher `windowsNotifier`.
- [x] `tests/generation/generate.test.ts`, `tests/generation/powerpoint.test.ts` -- faux `Notifier`, chaque ligne de la matrice.
- [x] `tests/generation/windows.test.ts` -- hors Windows : erreur ; sous Windows (ignoré ailleurs et si `CI`) : envoi réel qui réussit.

**Acceptance Criteria:**
- E01-REQ-12: WHEN `npm run generate -- <slug>` tourne sous Windows sur un cours vide, la commande shall afficher la raison puis le bilan, ne signaler aucune panne d'envoi et sortir avec un code non nul.
- E01-REQ-12: WHEN le changement est fait, `package.json` shall ne compter aucune dépendance de plus.
- E01-REQ-12: WHEN `typecheck`, `lint`, `test`, `build` et `test:e2e` tournent, chaque commande shall sortir avec le code 0.

## Implementation Notes

- `ToastNotifier.Setting` lève « élément introuvable » (`$null` en PowerShell) tant que l'identifiant d'application n'a rien envoyé : `notify.ps1` le lit après `Show()` et ne refuse que sur une valeur connue différente de `Enabled`.
- `powerShellScript`, dans `adapters/windows.ts`, sert les deux adaptateurs PowerShell.
- Notes ajoutées aux tickets 5 (`splitFailed`) et 9 (`failedSupports`) de l'épique.

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 1, false 0, maybe-false 1
- findings:
  - `[maybe-false]` `[defer]` Notifications désactivées et identifiant jamais utilisé : `Setting` resterait `$null` et l'envoi serait annoncé réussi — demande de couper les notifications sur un compte jamais utilisé ; non faisable ici.
  - `[low]` `[reject]` Au délai de 30 s ou sans stderr, la raison affichée est la ligne de commande de Node — rare, ne contient que l'identifiant du cours, la panne reste signalée ; corriger ajoute une branche.

## Design Notes

**Bilan** : une fonction pure dans `generate.ts` produit le texte depuis `{ course, failedSupports, splitFailed }`, partagée par le terminal et la notification. Aujourd'hui seule la préparation peut échouer : `failedSupports` vaut 0, `splitFailed` faux ; les tickets suivants les remplissent. Exemple :

`Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 0.` (+ ` Découpage échoué.`)

**Interrompue** : arrêtée par une erreur. Un Ctrl+C est le geste de l'étudiant, pas un échec découvert par hasard : rien n'est envoyé.

**Preuve** (AD-12) : le code de retour PowerShell. L'affichage à l'écran est constaté par l'étudiant à la story de mesure.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` -- expected: code 0
- `npm run generate -- <cours vide temporaire>` -- expected: raison, bilan, aucune panne d'envoi, code non nul ; supprimer ensuite le dossier de `cours/`
- `git status --porcelain` -- expected: ni `cours/`, ni `work/`

## Auto Run Result

Status: built

**Summary:** une exécution de `generate` en échec écrit un bilan sur le terminal et envoie une notification Windows, sans paquet ajouté ; une panne d'envoi est signalée.

**Files changed:**
- `src/generation/ports.ts` -- port `Notifier`.
- `src/generation/adapters/notify.ps1` -- toast WinRT.
- `src/generation/adapters/windows.ts` -- `windowsNotifier` et lancement PowerShell partagé.
- `src/generation/adapters/powerpoint.ts` -- utilise ce lancement partagé.
- `src/generation/generate.ts`, `main.ts` -- bilan, envoi unique, branchement.
- `tests/generation/generate.test.ts`, `powerpoint.test.ts`, `windows.test.ts` -- matrice.

**Review (quick lens):** 2 findings.
- Patched: none.
- Deferred (1, medium unverified): notifications disabled before the first send may be reported as sent.
- Rejected (1 low): timeout reason shows Node's command line (rare, only the course slug, failure still reported).
- Follow-up review recommended: false.

**Verification:**
- `typecheck`, `lint`, `test` (69 tests, including the real Windows send), `build`, `test:e2e`: code 0.
- `generate` on a temporary empty course: reason, summary, no send failure, code 1; folder removed.

**Residual risks:**
- The toast on screen has not been seen; the proof is the PowerShell exit code.
- The disabled-notifications case is untested.
- Linux CI has not run.
