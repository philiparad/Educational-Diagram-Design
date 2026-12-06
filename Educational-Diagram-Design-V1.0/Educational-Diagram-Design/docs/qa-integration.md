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
