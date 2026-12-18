# Educational-HTML-QA integration proposal

| ID | Gate | V1 status |
|---|---|---|
| EDD-001 | Default template produces SVG | Unit tested (12 types) |
| EDD-002 | Label escaping | Unit tested |
| EDD-003 | RTL label direction | Unit tested; visual review pending |
| EDD-004 | Invalid structure rejected | Unit tested on selected cases |
| EDD-005 | Probability normalization | Unit tested on invalid sum and valid sample |
| EDD-006 | Render all diagrams in browser | Pending |
| EDD-007 | Bounding boxes, overlaps, arrowheads | Pending |
| EDD-008 | A4 print clipping and pagination | Pending |
| EDD-009 | Accessibility and contrast | Pending |
| EDD-010 | Semantic agreement with question | Pending |
| EDD-011 | SVG/PNG/HTML export verification | Pending |
| EDD-012 | Screenshot regression baseline | Pending |

Release gate for student-facing material: BLOCKED until pending checks relevant to the material are verified. Run the unit test command from your existing QA workflow; keep this package separate from the existing QA repo until integration is reviewed. Browser rendering and screenshot regression can be added using Playwright in CI (not a runtime dependency).


## V2 host-document QA contract (development candidate)

Load `qa/diagram-audit.js` after document initialization and call `EducationalDiagramQA.audit(document)`. The adapter audits legacy and V2 custom elements and static SVG marked with data-edd-style="gallery". Its count includes only these recognized diagrams. It does not discover every unmarked image or JSXGraph plot; maintain a separate visual inventory.

The machine-readable response contains count, status (PASS/FAIL/NOT_APPLICABLE), findings, warnings, releaseStatus and manualRequired. A technical PASS is not a publication approval. Treat FAIL as blocking. Treat NEEDS_REVIEW, absent evidence, unapproved prerelease pins and unknown diagram coverage as blocking until independently resolved. JSXGraph and MathJax retain their own mathematical, browser, print and accessibility checks.

For enrolled HTML documents retain the existing edu-diagram-policy meta declaration. Record the actual loaded bundle version and source, diagram inventory, semantic comparison to question data, screenshots at desktop and mobile widths, A4 pages, and export fidelity. Inspect connector routing, clipping, label overlap, RTL/LTR and grayscale legibility. Store the audit JSON alongside screenshots and PDF evidence. Require explicit release approval after all applicable gates pass.

The V2 Gallery browser suite tests valid output and deliberately invalid style and reference fixtures. This adapter is a candidate for integration into Educational-HTML-QA; it has not been deployed to that external repository by this change.

### Coverage-aware audit response (schemaVersion 1)

Call `EducationalDiagramQA.audit(document, {expectedCount: 17})` with an independently established inventory count. A mismatch produces `EDD-COVERAGE` and `status: FAIL`, `releaseStatus: BLOCKED`. An enrolled document (`edu-diagram-policy=v2`) with no recognized diagrams also fails. `expectedCount` must be a nonnegative safe integer; omit it only when no independent count is available, which is not evidence of complete coverage. The response adds `schemaVersion`, `expectedCount`, `policy`, and `pins` (detected script URL strings, not verified runtime versions). Existing callers may continue using `audit(document)`. A matching count is necessary but insufficient for semantic or visual approval. Consumers must continue to block `NEEDS_REVIEW` and technical failures. Browser regression fixtures cover matching and mismatched counts and empty enrolled documents. External Educational-HTML-QA deployment and successful CI verification remain pending.

## Independent evidence for nonunique diagrams

The semantic gate accepts an exact independent model or, only for the approved reviewed nonunique cases, a separately recorded result. Those results never count as exact matches. For the current candidate the two paths cover 468 and 31 diagrams respectively.

The nonunique evidence manifest records the strategy, source question/solution provenance, the independent finding, and the pinned source, markup and extracted-model fingerprints. A fingerprint binds the review to the exact case; it is not the expected answer. The four Recursion matrix examples include their admissible input and independently derived behavior compared with execution of the source C#. Binary Tree examples use documented source constraints, valid examples or paired transformations.

Any stale, missing, mismatched, failed or unsupported case blocks semantic certification. A new diagram cannot inherit another diagram's result. Genuinely nonunique cases need reviewed evidence, not a fabricated unique expected drawing. A semantic PASS does not set visual approval, release approval, or publication permission.

## CS integration checks

Run `python tests/cs-starter.py evidence/starter` with Chromium, Playwright and PyMuPDF installed. It intercepts the pinned URL with the identical repository path, checks both rendered examples and keyboard disclosure at 1366/390/320, and prints questions after opening every disclosure. Inspect the screenshots and A4 PDF for legibility. For bank-preview evidence and replay tools, use the [pinned development revision](https://github.com/philiparad/Educational-Diagram-Design/blob/ef4d270cb3986da32c44eb0b9859df077b1ecbcb/qa/release/independent/README.md). See the [CS checklist](Educational_Diagram_Design_Guidelines.md) for separate semantic, disclosure and reviewer requirements. The historical blank forms are superseded by the [current log](https://github.com/philiparad/Educational-Diagram-Design/blob/ef4d270cb3986da32c44eb0b9859df077b1ecbcb/qa/release/independent/decision-log.csv).
