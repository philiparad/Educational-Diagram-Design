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
