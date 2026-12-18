# Educational Diagram Design Guidelines — V1.3.0 production and V2 development
Current Gallery Style bundle: 1.3.0. Student publication still requires complete applicable release evidence.
## Technology selection
Use EDD for static conceptual and data structure diagrams. Use JSXGraph for mathematical plots and interactive geometry; MathJax for mathematical notation. Mermaid remains appropriate for declarative automata and complex logical diagrams. Do not invent a diagram merely for decoration.
## Required integration
Use the immutable-by-policy distribution path `dist/v1.3.0/educational-diagrams.js` at https://philiparad.github.io/Educational-Diagram-Design/ (do not overwrite published versions). For offline or archival documents copy the same bundle into the document folder and use a relative script URL. No server, npm, API keys or React are required at runtime.
```html
<script defer src="https://philiparad.github.io/Educational-Diagram-Design/dist/v1.3.0/educational-diagrams.js"></script>
<edu-diagram type="array" data="4,8,2,9" title="מערך חד־ממדי" rtl></edu-diagram>
```
Use JSON in single-quoted attributes for structured diagrams, escaping apostrophes and HTML special characters. Use setAttribute for dynamic input; never interpolate untrusted HTML. Keep source data and diagram output together.
## Visual rules
For the diagram artwork only, use the Gallery Style: dotted paper, Geist/Geist Mono, dark ink, thin outlines, and coral focus. The surrounding document retains its approved palette. Do not recolor or replace interactive plots at the expense of readable or correct data. Use the institutional icon policy. Hebrew labels RTL, code/indices/math LTR. Keep logical traversal order independent of document direction. Default screen mode scrolls internally at readable scale; fit="contain" is allowed only after checking label size. A4 print fits within the page, and every printed page must be inspected; split crowded diagrams.
Use the optional `controls` attribute for keyboard-operable fit, readable and zoom buttons. Do not mistake fit-to-width for readable text. In static worksheets omit controls and use readable split diagrams. `mount()` creates a responsive scrolling viewport by default; `raw:true` is reserved for callers that implement equivalent sizing and print QA.
## Template limits
12 types; binary tree is complete level-order max 7; probability is one-stage; flowchart linear; UML single class; automata 2–5 states, no epsilon transitions, combine parallel edges. Do not use these templates for unsupported semantics. Verify all labels, values, links, directions, probabilities, states, and relationships against the question. Do not infer correctness from a successful render.
## QA release contract
For each document check version path or local bundle, successful initialization, unique identifiers in each SVG scope, no error elements, no page overflow, readable labels, correct RTL and LTR, accessible name, print and export fidelity, and semantic agreement with source. Browser regression is necessary but does not replace visual/semantic review. Block student publication when any required gate fails or evidence is missing.
## Existing guideline integration
Add a reference to this file in Unified_HTML_Technical_Guideline.md, Deep_Research_Math_Lesson_Guidelines.md, Deep_Research_Math_Exercise_Selection_Guidelines.md, Computer_Science_Content_Quality_Assurance_Guidelines.md, Mathematical_Content_Quality_Assurance_Guidelines.md and Automated_Educational_HTML_QA_Execution_Guidelines.md. This repository does not modify those external files automatically.

## Gallery visual profile
For new educational ER diagrams and static scatter charts that should match the reference gallery, use the [Gallery-style editor](../examples/gallery-style/index.html) as the first choice. It uses the actual licensed upstream SVG templates with editable educational data, bundled fonts and attribution. Preserve connector meanings and data scaling, and verify output visually at the target size and in A4. Use the appropriate matching upstream template and retain its notices when extending the profile to another supported type; do not label generic recolouring an exact visual match. This does not replace JSXGraph for interactive mathematical plots, MathJax for notation, or independently verified existing diagrams.

All new EDD SVG output from the 1.3.0 bundle declares `data-edd-style="gallery"`. The shared design applies to all 12 native templates; ER and scatter in the gallery editor use the respective upstream vector layouts. The profile makes no claim that templates without a like-for-like upstream equivalent are pixel matches. Existing versioned bundles are not restyled in place.

For new documents enrolled in Educational-HTML-QA, declare `<meta name="edu-diagram-policy" content="v2">` to require the Gallery Style runtime. Inline Gallery Style exports are recognized as static SVGs, but authors must still check the visual result and semantics. Document any compatible exception without treating it as a Gallery Style conversion.


## V2 development profile — additive, not a production policy replacement

V2.0.0-alpha.14 is the development candidate verified by scripts/build-v2.js. The approved CS starter uses V1.3.0. Preserve existing approved version pins and all preceding requirements. Do not substitute a prerelease bundle automatically. For experimental documents copy the versioned browser bundle locally and use edu-visual with structured JSON attributes. Use the V2 Gallery and Visual Component Studio as development references. Keep JSXGraph for mathematical graphs and geometry and MathJax for notation; static conceptual charts must retain verified data scales.

V2 extends the candidate library with sparse binary trees, multistage probability, queue/stack traces, recursion, finite automaton simulation without epsilon transitions or automatic trap states, UML inheritance, branching flowcharts and statistical charts. Supported limits are implementation-specific; do not assume arbitrary graph layout or unsupported relationships. Check actual visual output, especially dense diagrams. Use Hebrew RTL for surrounding text and LTR for code and math. Retain existing institutional icon, palette and A4 requirements. No runtime Node, React, server or API key is required.

For migration, inventory every original diagram and its source data, identify supported equivalents, verify semantic equality, preserve question identifiers and answers, and generate desktop/mobile/A4 and export evidence. Never replace an unverified diagram merely to satisfy styling. Keep the original version until release approval. The V2 host audit returns technical findings and manual review requirements; technical PASS does not imply semantic or publication approval.

Keep external authoring guidelines synchronized through narrow, reviewed policy updates. That synchronization does not change the approved production bundle or constitute permission to migrate published documents.

## Default for new computer science projects — production pin

Educational Diagram Design is the default library for new CS diagrams and conceptual charts whenever its approved component supports the required semantics. Pin `dist/v1.3.0/educational-diagrams.js` until explicit V2 release approval. Do not use an unversioned URL or a prerelease bundle in student-facing material. Where V1.3.0 cannot express the required data or relationships, retain a separately verified alternative (including the approved Gallery-style static chart editor); document the reason instead of simplifying the educational content. JSXGraph remains the standard for interactive mathematical graphs and geometry, and MathJax for notation. A default library choice does not waive source comparison, accessibility, Hebrew RTL/code LTR, mobile, A4, export or independent visual checks. See `examples/cs-project-starter.html` for the pinned starter. The shared CS content QA and question-bank creation guidelines carry the same V1.3.0 pin. See the release report for the synchronized versions and verification evidence.


## CS authoring and regression checklist · 2026-12-18

Use the [CS starter](../examples/cs-project-starter.html) with the approved V1.3.0 bundle. Preview corrections are applied only to pinned development copies. Never change a distribution in place.

1. **Record the input first.** Keep a written model independent of the drawing. For tracing, specify all initial values, links, left/right positions and arguments. Output alone cannot establish a missing tree. For an authorized adaptation label the prompt ״דוגמה מעובדת״ and retain `NOT_ESTABLISHED` for source equivalence. Preserve every subquestion and the supplied code. Run the original language and compare its result and the diagram separately against the written input.
2. **Accept valid alternatives.** For construction questions check constraints separately from the worked example. For the 2025 one-left-edge exercise require eight nodes, at most four levels and at most one left edge per root path. Accept RRL in place of RL if all constraints hold. Reject LL. Only the example must match the written solution.
3. **Protect the task.** Check the closed card, SVG title and description, fallback, mobile layout and question print. Give equivalent input without identifying the requested answer. When a traversal would leak it, offer a keyboard-accessible table in a neutral order with arbitrary node IDs, values and left/right child IDs. Keep duplicate values distinct and explain empty links. Verify reconstruction, including edge direction, at every width.
4. **Queue.** Retain the head and FIFO direction. For Q-0011 put copy and arrows in a collapsed hint. Remove the answer cue only on Q-0034 and keep x = 4 together. For Q-0061 show first and last as supplied fields and withhold the empty-queue update. Test closed, open, reclosed and print after opening.
5. **Mixed direction.** Isolate each ordered call or return list with an LTR bdi in RTL prose. Keep each pair, sign, decimal, identifier and short assignment intact. Allow breaks between pairs or at code boundaries. Keep original code copyable. Check both ends of wrapped lines.
6. **Objects and print.** Keep fields, local variables, multiplicities, shared references and arrow endpoints in narrow alternatives. Place multi-line labels clear of connectors. Preserve legible values when printing tall chains. Keep headings with content and references with the last task. Inspect question, solution and combined modes where supported. Hide hints and solutions in question print even after opening them.
7. **Evidence.** Exercise desktop 1366, mobile 390 and 320 and native A4 for changed cards. Record per-view decisions, reviewer, date, scope, notes, image and PDF page references in [the independent log](https://github.com/philiparad/Educational-Diagram-Design/blob/ef4d270cb3986da32c44eb0b9859df077b1ecbcb/qa/release/independent/decision-log.csv). Reuse unchanged evidence only with checked identity. An open solution cannot establish closed-state behavior. Recheck affected views after every correction. Keep release authorization separate.

### Check the rendered label size

A fitting SVG can still be unreadable. Measure the computed font size multiplied by its screen transform and inspect the text sizes in the actual PDF. The two short starter examples use local safeguards of 13 CSS pixels on screen and 10 points in A4 output. These are regression thresholds for these examples. Review longer values, translations, changed viewBoxes and exported files separately. The starter adjusts the displayed labels only for its two exact inputs after the pinned component renders. Do not apply those coordinates to unrelated data.
