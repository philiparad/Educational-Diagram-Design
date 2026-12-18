# Educational diagram design guidelines

- Use white background, dark blue text, pastel blue structures, peach focal nodes; reserve emphasis for one meaningful step. Avoid shadows and decorative complexity. Use at least 2px borders when appropriate.
- Use SVG viewBox, scalable labels, accessible title and role, and keyboard-operable controls. Hebrew labels support RTL; code, indices and math remain LTR where appropriate. Verify mixed-direction content visually.
- Use original diagrams or correctly attributed assets. Prefer the existing educational icon library when icons are needed.
- Use JSXGraph for mathematical function plots and interactive geometry; use MathJax for formulas. Use SVG for data structures and conceptual illustrations. Maintain structured source separately from output.
- For automata, show accepting states as double circles, transitions with arrowheads, and the initial state arrow. Apply course constraints (no epsilon transitions or explicit trap states when prohibited); verify completeness against the actual alphabet and task.
- For A4, render at intended print dimensions and inspect every page. Split crowded diagrams, never simply shrink text until unreadable.
- Before student release, verify each value, pointer, edge, method signature, label, and logical relationship against the exercise.

## CS exercises

Follow the [CS authoring checklist](Educational_Diagram_Design_Guidelines.md#cs-authoring-and-regression-checklist--2026-12-18). Reserve highlighting for supplied information or an opened explanation. Keep structural markers visible. A diagram, caption and accessible alternative must each preserve the input without solving the question. Use the [pinned starter](../examples/cs-project-starter.html) for examples of RTL questions, LTR units and print-safe disclosures.
