# Educational Diagram Design — V2 Gallery

An original client-only educational SVG studio inspired by the design and QA methodology of [Diagram Design](https://github.com/cathrynlavery/diagram-design). The core renderer does not use upstream code. The optional gallery-style editor uses attributed Diagram Design SVG templates. No API keys, npm packages, or server required for the browser application.

## Run
Open `index.html` to reach the [V2.0.0-alpha.16 Gallery](examples/v2-gallery/), now the default website entry point. For new projects, use the [V2 Studio](examples/visual-studio/) and the [V2 CS Starter](examples/cs-project-starter.html). V2 remains a prerelease. The published studio and starter pages use the pinned V2 runtime, including their old bookmark URLs.

Open [Classic SVG Studio](studio-classic.html) for the offline editor with English/Hebrew UI, legacy diagram types and SVG, PNG, HTML and print exports. It uses the V2 bundle with the compatibility API. Historically downloaded files and external embeds keep their own pins.

## Templates
Array, matrix, linked list, stack, queue, complete binary tree (level order, max 7 nodes), recursion call chain, finite automaton, single UML class, one-stage probability tree, Venn diagram, linear flowchart. Structured templates use JSON; examples are loaded automatically. Stack and queue input starts at top/head respectively. For automata combine parallel transition labels into one edge. Dense automata may require manual review.

## Integrate
Load `src/gallery-assets.js` then `src/diagrams.js` with script tags, then call `EducationalDiagrams.render('array','4,8,2',{title:'מערך',rtl:true})`. The function returns SVG markup; insert into a trusted container. SVG marker IDs are unique within a renderer instance. Keep mathematical plots in JSXGraph and semantic notation in MathJax; these are not bundled. See `docs/design-guidelines.md` and `docs/qa-integration.md`.

## QA
Run `node tests/test.js`. GitHub Actions runs the same dependency-free unit tests on pushes and pull requests. These are smoke and input validation tests, not complete geometry, accessibility, print, or semantic certification. V1.0 GitHub Pages deployment succeeded. V1.1 adds a Chromium browser QA job; inspect Actions for current results. Visual and semantic review remain separate release gates.

## Publish
Create a repository named `Educational-Diagram-Design`, upload the contents of this folder (including `.github`), then enable GitHub Pages from `main` / root. Or use `gh repo create Educational-Diagram-Design --private --source=. --push` after initializing and committing locally. Choose repository visibility intentionally; verify GitHub Pages eligibility for the chosen plan.

## V1.2 universal integration
Load the versioned single-file browser bundle from `https://philiparad.github.io/Educational-Diagram-Design/dist/v1.2.1/educational-diagrams.js` or copy it locally for offline use. Use `<edu-diagram type="array" data="4,8,2,9" title="מערך" rtl></edu-diagram>` with a deferred script. The component updates when attributes change. API: `EducationalDiagramIntegration.mount`, `toSVG`, `toPNG`, `toHTML`, `render`; element methods `exportSVG`, `exportPNG`, `exportHTML`. See [integration examples](examples/integration.html), [guidelines](docs/Educational_Diagram_Design_Guidelines.md), and [QA adapter](qa/diagram-audit.js). The versioned distribution is immutable by project policy, not by GitHub enforcement. Runtime remains client-only. V1.2 is a release candidate pending current CI and visual review.

### 1.2.1 patch
Optional `controls` attribute adds fit/readable/zoom controls. The `mount()` API wraps diagrams in a responsive viewport by default and returns the SVG element. `raw:true` preserves unwrapped mounting for custom hosts. Print hides controls. Prior 1.2.0 bundle remains unchanged.


## Gallery-style diagrams and charts

Open [Gallery style](https://philiparad.github.io/Educational-Diagram-Design/examples/gallery-style/) from the studio. The **entity–relationship diagram** and **scatter chart** use the SVG layouts, colours, typefaces and visual conventions from the actual upstream gallery templates, with editable educational data, offline fonts, SVG download, and A4 landscape print. As of 1.3.0, all 12 studio templates also use the gallery’s design language: dotted artboard, Geist typography, fine ink outlines, and selective coral accents. Their educational geometry and data are preserved; they are not pixel copies of unrelated gallery examples. The older bundles and existing documents pinned to them are unchanged.

For repeatable authoring, start with the matching gallery template, retain its geometry and styles, and replace the example's data and accessible description. Recompute numeric scales and guide lines from the real data; never reuse illustration coordinates as measurements. This pilot supports the upstream four-entity layout and a bounded scatter plot; it does not auto-convert existing documents. Keep JSXGraph for interactive mathematical plots. See the [source and license notes](examples/gallery-style/SOURCES.md).

**Legacy embed:** the immutable `dist/v1.3.0/educational-diagrams.js` remains available for maintenance. New Gallery Style embeds should use the pinned V2 bundle below. Interactive mathematical plots still use JSXGraph.


## V2.0.0-alpha.15 — default for new projects

The pinned V2 browser bundle is versioned at `dist/v2.0.0-alpha.15/educational-diagrams.js`. This prior prerelease is retained for approved pinned integrations and supports both the native V2 and compatible legacy components. It does not change existing embeds. Copy the versioned file beside a compatible HTML document and load it with a deferred script:

```html
<script defer src="educational-diagrams.js"></script>
<edu-visual type="queue" data="[10,20]" mode="operations"
  operations='[{"op":"Insert","value":30},{"op":"Remove"},{"op":"Head"}]'
  lang="he" title="תור"></edu-visual>
```

The [integration demo](examples/integration.html) loads the V2 bundle and demonstrates its compatible `<edu-diagram>` API. The compatibility API still reports its own interface version, 1.3.0; the script URL identifies the V2 bundle. The bundle retains the legacy API and adds EducationalVisualFoundation, EducationalVisualRenderer, EducationalMathGallery, EducationalMathComponents and the edu-visual element. Math graphs still require separately loaded JSXGraph and MathJax. Node is required only for development tests and bundle generation, not in the browser.

- [V2 component gallery](examples/v2-gallery/index.html)
- [Mathematical gallery](examples/math-gallery/index.html)
- [Visual Component Studio](examples/visual-studio/index.html)

Verify the bundle using `node scripts/build-v2.js --check`. Generate a development copy with `node scripts/build-v2.js`; preserve approved distribution versions and publish later source changes under a new version. Existing production documents must retain their pinned versions until migration QA and release approval are complete.

### V2 readiness · December 18, 2026

See the [gallery and private QA follow-up](qa/gallery-review/README.md) for the print fix, 17 gallery decisions and the original dependency failures. The dependency fixes are merged in Educational-HTML-QA after targeted local tests. Hosted CI was not used for that merge. The [readiness report](qa/V2-READINESS-2026-12-18.md) supersedes the historical checkpoints below. Use the [CS starter](examples/cs-project-starter.html) and [authoring guidelines](docs/Educational_Diagram_Design_Guidelines.md). The starter loads V2 in compatibility mode; the [old starter URL](examples/cs-project-starter-v1.3.0.html) serves the same layout on the V2 bundle. The [independent decision log](https://github.com/philiparad/Educational-Diagram-Design/blob/ef4d270cb3986da32c44eb0b9859df077b1ecbcb/qa/release/independent/decision-log.csv) covers the development copies only. The default change for new projects is not a stable V2 release or a migration of existing banks.

### Historical V2 release verification

The [Question Bank Inventory workflow](.github/workflows/bank-inventory.yml) captures independent desktop runs, mobile evidence at 390px, and native A4 question/solution PDFs. Run 47899100416 captured all 499 diagrams on desktop and mobile; independent desktop comparison found 496 exact PNGs and three changed recursion diagrams. It also captured 1,409 print pages across ten modes, with no near-blank or edge-ink warnings. The A4 size predicate has since been corrected for Chromium point rounding. Screenshot stabilization and the corrected print check require a fresh successful CI run. Recent workflow startup failures have no job logs and are not evidence of passing tests. Automated capture is not independent visual or educational approval. Keep production pins unchanged until all release gates pass.

### Verified regression update — December 8, 2026

Inventory run [47903422424](https://github.com/philiparad/Educational-Diagram-Design/actions/runs/47903422424) passed all technical steps on commit `819fc72ff712b7755cd5744b884055e5ecfde7c4`: 499/499 independent desktop PNGs matched exactly; mobile capture and native A4 checks passed; 1,409 print pages across ten modes had no near-blank or edge-ink warnings. The earlier three pixel discrepancies and A4 rounding blocker are resolved in this run. Evidence artifact: [16099071533](https://github.com/philiparad/Educational-Diagram-Design/actions/runs/47903422424/artifacts/16099071533). Inventory comparison covers 864 questions, 499 diagrams, and 353 extracted semantic models; repeatability is not independent semantic validation. The newer [Diagram QA run 47948360879](https://github.com/philiparad/Educational-Diagram-Design/actions/runs/47948360879) passed unit, deterministic build, all distribution syntax, and browser tests on `e466fff34f31cdeaba4cfa926dd8d5c4bb637000`. These are historical development runs. For the staged alpha.15 release, see the coordinated inventory, browser, and companion website checks on the release pull requests.
