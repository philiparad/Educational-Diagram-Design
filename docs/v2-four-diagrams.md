# V2 educational component models (alpha.16 candidate)

Four original native SVG renderers inspired by the [Diagram Design gallery](https://cathrynlavery.github.io/diagram-design/). Use the versioned browser bundle and `edu-visual`; no dependencies beyond the existing browser runtime. The alpha.15 bundle is unchanged. All example data is synthetic and contains no student information.

| Type | Model | Use |
| --- | --- | --- |
| sequence | participants: distinct labels; messages: from, to, label, kind (call/return) | Object interactions, method calls; 2–6 participants, 1–20 messages; solid calls, dashed returns. |
| layers | layers: title, lines (array of code lines) | Explain an algorithm progressively; 1–8 layers, 1–8 lines per layer. |
| heatmap | rows, columns, values (rectangular numeric array), optional min/max | Matrix visits, anonymous synthetic performance; 1–12 rows and columns, exact numbers displayed. |
| data-flow | nodes: id,label,kind,stage,lane; edges: from,to,label | Data transfer between sources, processes, stores and sinks; up to 15 nodes, 24 transitions, six stages, three lanes. Edges only connect adjacent forward stages. |

For sequence/layers, use `mode="steps"` to move through messages/layers using the existing Previous / Next / Reset controls; without it the complete diagram is drawn. Text and values are escaped. Export SVG / HTML / PNG through the native component API. Print uses the visible state and hides interaction controls. The gallery and studio are the supported authoring entry points for this candidate, not migrations of existing bank embeds.

Keep JSXGraph and MathJax for interactive mathematical plots and geometry. A heatmap is a discrete data visualization, not a substitute for function plotting. The heatmap's numeric labels communicate values without relying on color. Use bounded values and clear labels. Students should be able to read the numerical legend and infer the original values.

```html
<script defer src="dist/v2.0.0-alpha.16/educational-diagrams.js"></script>
<edu-visual type="heatmap" lang="he" title="Matrix visits"
 data='{"rows":["0","1"],"columns":["0","1"],"values":[[0,2],[1,3]],"min":0,"max":3}'>
</edu-visual>
```

Test with `node tests/test.js`, `node scripts/build-v2.js --check`, and the browser suite. A local test pass is not a hosted CI status.
