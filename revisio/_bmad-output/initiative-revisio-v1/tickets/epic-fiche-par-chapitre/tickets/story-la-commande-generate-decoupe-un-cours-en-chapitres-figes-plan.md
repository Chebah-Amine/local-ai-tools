---
title: "La commande generate découpe un cours en chapitres figés"
type: feature
ticket: '5'
created: '2026-12-23'
status: built
baseline_revision: 'c346410c36df0c386eb4c23bd1012e5b6ac899fe'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: ['oversized']
deferred:
  - summary: >-
      Une plage retirée de revisio.json après le gel n'est pas détectée : code 0, et le titre imposé reste.
    evidence: |-
      applySettings ne parcourt que les plages présentes. Le ticket 1.6 (revisio.json modifié) doit les appliquer ; note ajoutée à ce ticket.
    location: >-
      src/generation/steps/chapters.ts (applySettings)
    severity: low
---

<intent-contract>

## Intent

**Traces:** E01-REQ-06, E01-REQ-07, E01-REQ-08, E01-REQ-10, E01-REQ-11, E01-REQ-25, OKR-2, INV-9, INV-11

**Problem:** `generate` prépare les diapos mais ne connaît aucun chapitre.

**Approach:** Claude propose les chapitres par `claude -p`, le code les vérifie et les fige dans `content/<course-slug>/course.json`, puis les affiche.

## Boundaries & Constraints

**Always:**
- INV-9 : abonnement seul, sans clé d'API. INV-11 : un découpage figé ne bouge pas.
- AD-1, AD-10, AD-14, AD-15 de la spine. `claude -p` n'a que `Read`, limité à `work/<course-slug>/`.
- Aucun test ni la CI n'appelle le vrai Claude ; le test réel ne tourne que sur demande (`REVISIO_REAL_CLAUDE=1`).
- Fichiers lus validés par Zod ; écriture par fichier temporaire puis renommage.
- Aucun paquet npm ajouté. Aucun contenu de cours dans le dépôt.

**Never:**
- Alignement après modification, renommage, `--resplit`, chapitre retiré (1.6) ; fiche (1.7) ; verrou, `--force`, reprise, états par support (1.9) ; score `tokens` ; interface ; journal.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-06 | Détection | Un fichier, 3 chapitres proposés | Un appel ; 3 chapitres dans `course.json` | Aucune |
| E01-REQ-06 | Contrôles | Diapo hors chapitre, coupure non croissante ou absente, titre vide, document inconnu ou sans chapitre | Réparation avec la liste des défauts, 2 au plus | Après la 3e réponse fautive : échec |
| E01-REQ-07 | Plages complètes | `revisio.json` couvre toutes les diapos | Aucun appel ; titres et plages écrits | Aucune |
| E01-REQ-07 | Plages partielles | Une plage sur une partie d'un document | Document envoyé ; la plage devient un chapitre exact, avec son titre | Proposition qui la coupe ou l'étend = défaut |
| E01-REQ-07 | `revisio.json` invalide | JSON, champ, fichier inconnu, plage hors bornes ou chevauchante | Aucun appel | Échec de découpage, raison dite |
| E01-REQ-08 | Relance | `course.json` existe, mêmes diapos | Aucun appel, identifiants identiques | Aucune |
| E01-REQ-08 | Titre ou langue changés | `revisio.json` modifié, mêmes plages | Titres et langue mis à jour, identifiants inchangés, aucun appel | Aucune |
| E01-REQ-08 | `--split-only` | Cours valide | Chapitres et plages affichés, code 0 | Aucune |
| E01-REQ-10 | Appel en échec | `is_error`, schéma violé, délai, exécutable absent | `course.status.json` `failed`, documents en attente, tokens ; aucun `course.json` écrit | Bilan avec « Découpage échoué. », code 1 |
| E01-REQ-10 | Diapos ou plages changées | `course.json` existe et ne correspond plus | `course.json` intact, aucun appel | Échec de découpage, raison dite |
| E01-REQ-10 | `course.json` illisible | JSON ou `formatVersion` inconnue | Fichier intact, aucun appel | Échec de découpage |
| E01-REQ-11 | Environnement | Variables de clé d'API et `CLAUDE_CODE_USE_*` définies | Absentes du sous-processus | Aucune |
| E01-REQ-25 | Tokens | Réparations, puis succès ou échec | Une entrée par appel, cumulée avec les précédentes | Sans compte rapporté : zéros, `unknown: true` |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `src/generation/generate.ts` -- `generate()` (usage, `try/catch`, `reportFailure` avec `splitFailed: false` en dur), `prepare()` qui publie `work/<slug>/slides.json`, `slugify`, `CourseError`, `GenerateContext`.
- `src/generation/ports.ts` -- unions `{ ok } | { ok: false, error: { code, message } }` à suivre.
- `src/generation/adapters/windows.ts` -- style d'adaptateur avec `execFile`.
- `src/generation/adapters/pptx.ts` -- type `Slide` (position, title, text, notes, fingerprint). Ne pas modifier.
- `src/generation/main.ts` -- assemble les adaptateurs.
- `tests/generation/generate.test.ts`, `powerpoint.test.ts` -- construisent un `GenerateContext` ; `tests/fixtures/pptx.ts` (`buildPptx`, `fakeRenderer`).
- `claude.exe` local : à côté de `claude.cmd` sur le `PATH`, dans `node_modules/@anthropic-ai/claude-code/bin/` (installation npm) ; l'installation native le met directement sur le `PATH`.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/course.ts`, `src/format/status.ts` -- schémas Zod stricts de `course.json` (`formatVersion`, slug, titre, langue, documents avec diapos `{id, position, fingerprint}`, chapitres `{id, title, document, slides}`) et de `course.status.json` (`formatVersion`, `state`, raison, `pendingDocuments`, `calls` d'AD-10).
- [x] `revisio.config.json`, `src/generation/config.ts` -- modèle `opus` et effort `medium` de l'étape `chapters`, 20 tours, 15 min, 2 réparations, chemin facultatif de `claude.exe`.
- [x] `src/generation/ports.ts` -- port `ClaudeClient` : demande (étape, support, dossier, consigne, entrée, schéma Zod, réglages) ; résultat avec valeur ou erreur, toujours avec l'enregistrement de l'appel.
- [x] `src/generation/adapters/claude.ts` -- seul lancement de Claude, options d'AD-1, environnement nettoyé, schéma sans `$schema`, `is_error` puis Zod ; lanceur de processus injectable ; ne lève pas.
- [x] `src/generation/checks/chapters.ts` -- contrôles purs (AD-14, plages imposées), identifiants de chapitre et de diapo.
- [x] `prompts/chapters.md`, `src/generation/steps/chapters.ts` -- `revisio.json`, reprise du découpage figé, détection, réparations, écriture de `course.json` et `course.status.json`.
- [x] `src/generation/generate.ts`, `main.ts` -- option `--split-only`, étape après la préparation, affichage des chapitres, `splitFailed`.
- [x] `tests/generation/chapters.test.ts`, `claude.test.ts`, mise à jour de `generate.test.ts` et `powerpoint.test.ts` -- chaque ligne de la matrice, faux `ClaudeClient`.
- [x] `tests/generation/claude.real.test.ts` -- sur demande : un appel court réel vérifie `structured_output`, `usage` et le refus de lire hors dossier.
- [x] `README.md` -- `--split-only` et le format de `revisio.json`.

**Acceptance Criteria:**
- E01-REQ-08: WHEN `npm run generate -- dynamique-des-systemes --split-only` tourne avec le vrai Claude, la commande shall afficher un chapitre par livre.
- E01-REQ-08: WHEN la même commande est relancée, `course.status.json` shall ne compter aucun appel de plus.
- E01-REQ-11: WHEN le test réel tourne, il shall réussir.
- E01-REQ-06: WHEN `typecheck`, `lint`, `test`, `build` et `test:e2e` tournent, chaque commande shall sortir avec le code 0.

## Implementation Notes

- `slugify` vit dans `src/generation/slug.ts`, pour que les contrôles ne dépendent pas de la commande.
- `course.status.json` est écrit après chaque appel : une exécution interrompue garde le compte des appels terminés.
- Un `course.status.json` illisible fait échouer le découpage sans être réécrit, pour ne pas perdre le compte.
- Consigne : un document qui forme un livre, un module ou une séance reste un seul chapitre. Sans cette règle, le cours test donnait 6 chapitres ; avec elle, 4 (un essai, puis relecture du découpage figé).

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 5 findings — high 0, medium 1, low 4, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Un `.pptx` sans diapo produisait un `course.json` refusé ensuite — `.min(1)` retiré des diapos d'un document, test ajouté.
  - `[low]` `[patch]` Configuration absente ou invalide : trace brute, sans notification ; BOM non retiré — BOM retiré et testé. L'interception d'une configuration invalide n'est pas ajoutée : fichier versionné, échec immédiat et visible au lancement, correction qui demande de restructurer `main.ts`.
  - `[low]` `[defer]` Plage retirée de `revisio.json` non détectée — relève de 1.6 ; phrase du README corrigée.
  - `[low]` `[patch]` Erreurs internes sans la forme `{ ok, error: { code, message } }` — forme de la spine appliquée.
  - `[low]` `[patch]` `claude.executable` relatif vérifié puis lancé depuis deux dossiers différents — chemin rendu absolu, test ajouté.

## Design Notes

**Identifiants** : chapitre = `slugify(titre)` (60 caractères au plus, `chapitre` si vide), suffixe `-2` ; diapo = `slide-` + 12 premiers caractères de l'empreinte, même suffixe. Ils ne dépendent pas de la position.

**`revisio.json`** :
`{ "title": "…", "language": "fr", "documents": [{ "file": "Livre 1.pptx", "chapters": [{ "title": "…", "firstSlide": 1, "lastSlide": 44 }] }] }`. Tout est facultatif sauf `file` et les trois champs d'une plage. Titre par défaut : nom du dossier.

**Entrée de la détection** : par document à découper, son numéro, son nom, puis par diapo la position, le titre et les 200 premiers caractères du texte ; plus les plages imposées. Claude répond `{ chapters: [{ document, firstSlide, title }] }` et peut lire `slides.json`. Une réparation renvoie la même entrée, la réponse refusée et les défauts.

**Découpage périmé** : l'alignement vient avec 1.6. D'ici là, des diapos ou des plages différentes font échouer sans rien réécrire ; le message dit de supprimer `content/<slug>/` pour redécouper.

**`--split-only`** : rien ne suit encore le découpage, la sortie est la même sans l'option ; 1.7 arrête là quand elle est donnée.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` -- expected: code 0
- `REVISIO_REAL_CLAUDE=1 npx vitest run tests/generation/claude.real.test.ts` -- expected: succès
- `npm run generate -- dynamique-des-systemes --split-only` (deux fois) -- expected: 4 chapitres, un par livre ; un seul appel enregistré
- `git status --porcelain` -- expected: ni `cours/`, ni `work/`, ni `content/`

## Auto Run Result

Status: built

**Summary:** `generate` fait proposer les chapitres par `claude -p`, les vérifie, les fige dans `content/<course-slug>/course.json` avec le compte des tokens, et les affiche. `revisio.json` impose titre, langue et plages.

**Files changed:**
- `src/format/course.ts`, `status.ts` -- formats de `course.json` et `course.status.json`.
- `src/generation/adapters/claude.ts` -- seul lancement de Claude.
- `src/generation/checks/chapters.ts`, `steps/chapters.ts`, `prompts/chapters.md` -- contrôles, détection, gel.
- `src/generation/config.ts`, `revisio.config.json` -- réglages et plafonds.
- `src/generation/generate.ts`, `main.ts`, `ports.ts`, `slug.ts` -- `--split-only`, port `ClaudeClient`.
- `tests/` -- matrice, et test réel sur demande.
- `README.md` -- découpage et `revisio.json`.
- Tickets 1.6 et 1.7 -- une note chacun.

**Review (quick lens):** 5 findings.
- Patched (4: medium 1, low 3): deck without slide, byte order mark in the config, error shape, relative executable path.
- Deferred (1, low): removed range not detected (ticket 1.6).
- Rejected: none as a whole; inside the config finding, catching an invalid config was left out (versioned file, fails at once and visibly, needs restructuring `main.ts`).
- Follow-up review recommended: false.

**Verification:**
- `typecheck`, `lint`, `test` (129 passed, 1 real test skipped), `build`, `test:e2e`: code 0.
- Real Claude test: passed.
- Real course, `--split-only`: 4 chapters, one per book; one call recorded (222 output tokens), unchanged on rerun.

**Residual risks:**
- The prompt was tuned on the test course only; its final version had one real call. A whole course in a single deck was not retried and might be left uncut.
- The first prompt gave 6 chapters; that attempt's `content/` was deleted, so its tokens are not counted.
- Chapter ids are cut at 60 characters, sometimes inside a word, and frozen: change before generating sheets if wanted.
- Until 1.6, changed slides or ranges make the command fail; deleting `content/<slug>/` also resets the token count.
