# Educational Diagram Design V1.0

An original client-only educational SVG studio inspired by the design and QA methodology of [Diagram Design](https://github.com/cathrynlavery/diagram-design). No upstream code copied. No API keys, npm packages, or server required for the browser application.

## Run
Open `index.html` in a browser. Choose a type, edit the supplied example, and click Render. Export SVG, PNG, standalone HTML, or use browser Print / PDF. Hebrew label direction is optional. The UI is currently English.

## Templates
Array, matrix, linked list, stack, queue, complete binary tree (level order, max 7 nodes), recursion call chain, finite automaton, single UML class, one-stage probability tree, Venn diagram, linear flowchart. Structured templates use JSON; examples are loaded automatically. Stack and queue input starts at top/head respectively. For automata combine parallel transition labels into one edge. Dense automata may require manual review.

## Integrate
Load `src/diagrams.js` with a script tag, then call `EducationalDiagrams.render('array','4,8,2',{title:'מערך',rtl:true})`. The function returns SVG markup; insert into a trusted container. For multiple SVGs in a single document, namespace IDs and references to prevent collisions. Keep mathematical plots in JSXGraph and semantic notation in MathJax; these are not bundled. See `docs/design-guidelines.md` and `docs/qa-integration.md`.

## QA
Run `node tests/test.js`. GitHub Actions runs the same dependency-free unit tests on pushes and pull requests. These are smoke and input validation tests, not complete geometry, accessibility, print, or semantic certification. Browser smoke test timed out in the authoring environment. No GitHub release or deployment has been verified.

## Publish
Create a repository named `Educational-Diagram-Design`, upload the contents of this folder (including `.github`), then enable GitHub Pages from `main` / root. Or use `gh repo create Educational-Diagram-Design --private --source=. --push` after initializing and committing locally. Choose repository visibility intentionally; verify GitHub Pages eligibility for the chosen plan.
