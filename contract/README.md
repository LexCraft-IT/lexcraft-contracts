# The core's contract

What the web app and the MCP server hold as hand-made copies of values the core (the server and the
Python API) owns, written down once so that a test can tell when a copy drifted without reading the
core's source files.

| File | What | Source |
| --- | --- | --- |
| `pins.json` | the password rule, the API's page ceiling, the codes table, the annexed acts and their sigle and headings, the decision kinds' families, the article ordinal suffixes, the subjects of Learn with their areas (`study_subjects`) | `apps/server/src/utils/password.ts`, `apps/server/src/lingo/subjects.ts`, `services/visualex/visualex_api/tools/{config,map,article_suffixes}.py`, `services/visualex/visualex_api/services/decisions/model.py` |
| `frozen_projections.json` | the SHA-256 and length of each decision reader's projection, byte for byte | `services/visualex/tests/fixtures/decisions/frozen_projections.json` |
| `anchors.json` | rule 23 across repositories: real article texts and synthetic decision texts, each with its projection and the passages the server would store on it | the texts: frozen inputs; the rest: the server's `apps/server/tests/assistant/anchorsContract.ts` |
| `legal-paths.json` | the paths the browser sends to the Python API: what the web's Vite config proxies in development and the ingress routes to the scrapers in production | written by hand, with the Python route; the web's `legalPaths.contract.test.ts` holds Vite to it, the core's `infra/ingress/paths.test.mjs` the Caddyfile |
| `citations.json` | the citation spans the core gives for the public texts it served: the route, the shape of what it takes and answers, the enumerations, what an offset counts, examples | written by hand, with the Python route (`services/visualex`); `scripts/ci/citations.mjs` here checks the examples |
| `article-fields.json` | what the core adds to a Normattiva article's answer (`commi`, where each comma begins: R2) and to the refusal of an article not in the act (`last_article`, `nearest_article`: C1), with examples the core's `tests/test_article_fields_contract.py` computes | written by hand, with the Python route (`services/visualex`) |
| `measure-marks.json` | the marks on a measure of an authority: what is stored with one (the words, 32 characters on each side, the projection's SHA-256) and where it lands when the source changed its page | invented texts; every value is recomputed by `scripts/ci/marks.mjs`, which writes the rule out |

How a change of these files is classified (patch, minor, major, or blocked for the two frozen
files of rule 23) and what each class asks of the repositories: the root `README.md`, «Versions».

`pins.json` and `frozen_projections.json` are generated: `node scripts/contract/build.mjs` writes them, `--check` writes nothing and
exits 1 naming the stale one. Never edit them by hand, and never re-record the frozen projections to
make a test pass (rule 23 of the root `CLAUDE.md`: the golden is the core's, this is its copy).

Regenerate and commit the result in the same change that touches one of the sources above;
`node --test 'scripts/contract/*.test.mjs'` (the `tooling` job of CI) fails while a file is stale.

Who reads what:

- the web tests read `pins.json` (`passwordRule`, `dossierUtils`, `sources/golden`, `adminCourts`,
  `articleSuffixes.pins`), `frozen_projections.json` (`decisionRender`), `anchors.json`
  (`anchorsContract`) and `legal-paths.json` (`legalPaths.contract`), finding them by walking up to
  the folder that holds `conventions/contract/`;
- the core's own tests keep reading their sources and the original golden; of this folder they read
  only `anchors.json` (the server's `ruleTwentyThree`, below), `legal-paths.json` (the ingress's
  `paths.test.mjs`) and `article-fields.json` (the Python API's `test_article_fields_contract.py`).

## `citations.json`: the links citex finds

citex reads the citations of a text in a service of its own, behind the core. The core asks it only
about texts it served (G-623: the browser sends a text's SHA-256, never the text), keeps the answer,
and gives the spans at `route`. The web draws its own parser's links at once and puts citex's in
their place when they come (G-627). First surface: the «AGGIORNAMENTO» notes (G-626).
Then the whole article (`article`), each block of a decision (`decision`) and the glosses and discussion messages (`community`, registered by the server when written: G-623 changed by the owner's answer 3 (b), 17 December 2026), for the owner's «citex
deve essere applicato ovunque possa servire un collegamento ipertestuale che non è fornito dalla fonte
originaria» (17 December 2026, the core's spec `2026-12-17-citex-everywhere-design.md`).

- **Offsets** are UTF-16 units of the text as served, with the projection's beside them (rule 23).
  Every span carries its `text`: a reader that finds another slice there drops the span and counts it.
- **Any item status but `ready`** leaves the reader with its own parser, with no error shown.
- **`resolved` and `deduced` are what a reader links**: an article, or a whole act where the reader can
  open one. `identified`, `unresolved` and `generico` are never links.
- **A deduced reference of citex's** is a link only when the core holds it certain: citex's model agrees
  with the rule, or the rule is one whose ground is in the text (`same_article`, `ivi`). Otherwise it is
  `unresolved`, `not_certain`: found, no link. The core's `context_act` never takes a reference citex
  deduced: it reads only the bare articles citex left `unresolved`, `act_named_elsewhere`.
- **`source: context`** is the core's own reading, not citex's. `resolved`: «La L. … ha disposto (con l'art.
  N)» names the act and the article apart, and the core joins them when the act is the sentence's subject.
  `deduced`, rule `context_act`: a bare article goes to the act being read, but never one inside quotation
  marks, which belongs to the act that speaks there.
- **The examples are hand-written** (`origin`), on public and synthetic texts, and `proposed`: they show the
  shape, they are not citex's answers and say nothing of how well it reads. Nobody has measured citex
  on Normattiva's notes. An example recorded from the service says so in `origin`, with `engine.id`.

## `anchors.json`: rule 23 across repositories

Root rule 23: a highlight or a note is anchored by `(startOffset, text)` in the text's projection, and
the web's renderer drops it silently when the stored text is not the slice at that offset. The server's
assistant proposes passages the web must draw exactly. The two sides meet in this file instead of
importing each other's code:

- `raw` (an article's `article_text`) and `testo` (a decision's blocks) are **inputs, frozen**: the
  web's fixtures `articleTexts.ts` and `decisionTexts.ts` of 22 November 2026, real statutory texts
  and synthetic decisions. They change only in review, never to make a test pass;
- `projection` and `passages` are what the server computes from them: a quote taken at three places,
  located with `locateQuote`, stored as `start` and `text`, or `refused` (`ambiguous` when it repeats);
- the server's `apps/server/tests/assistant/ruleTwentyThree.test.ts` fails unless the file is exactly
  what the server computes, byte for byte; the web's `apps/web/src/utils/__tests__/anchorsContract.test.ts`
  fails unless its renderer draws every stored passage at its start, and its `decisionProjection`
  equals each stored one.

When a server change moves passages, rewrite the computed fields from apps/server:

```sh
npx dotenv -e .env.test -- tsx tests/assistant/writeAnchorsContract.ts
```

then let the web's suite judge the new passages; commit both in the same change. A rewrite reaches the web
when the web moves its submodule to that commit: the web's suite is the judge then. Passages that
move for a text already in the file are a blocked change (root `README.md`, «Versions»): they wait
for the owners.

Characters a diff or an editor would hide (no-break spaces and the like) are written as `\u` escapes.
