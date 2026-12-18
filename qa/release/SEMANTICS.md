# Additional evidence for the pinned bank inventory

> Historical comparison. See [the scoped assessment of the remaining 13 trees](FOCUS.md), [the approved adaptations](two-trees/README.md) and [current visual decisions](independent/README.md). The baseline counts below remain unchanged.

For the 13 scoped tree decisions, updated development cards and remaining review requirements see [FOCUS.md](FOCUS.md). The commands below reproduce historical data only.

Run from the repository root with the immutable archive from run 50230793209 and the unmodified website checkout at 1650d854a1ce1d8a3b7dbe42cf2ef8fb618361f5.

```sh
python3 qa/release/supplement.py inventory.zip output website-source/computers/queue/Queue_Questions_Bank.html
python3 qa/release/test_extract.py inventory.zip
node qa/release/compare.js output
```

The input archive SHA-256 is mandatory. Only 351 open records are compared. Each JSON map uses the full certification key and contains a provenance string and an expected model. The existing 59 initial-state and 17 authored tree models are reused from the pinned archive. Question initial state, examples, written algorithms, manual call traces, and transcriptions of external pages supply the remaining reference data. The comparison uses the original canonical comparator. It records each result separately from the baseline. This supplement does not confer independent review or change the release status.

Queue uses the development preview with its own SVG digest. The original digest and original Q-0004 row ownership remain in the evidence. Q-0002 and Q-0004 must not be interpreted as fixes on the student site. FIFO comparisons are scoped to ordered cells and endpoint alignment, with additional checks for named empty queues. The linked queue checks the illustrated three-node case. Hint findings need an educator.

Illustrative grid sizes, recurrence examples and shared-list identities are scoped fixtures. A match verifies the specified example, not uniqueness or general correctness. Historical matrix inputs establish continuity only. For bt-acc-object-sum the children follow enumeration order. For bt-acc-object-trace the source is the historical written node description. No drawing under test supplies a reference model. The 13 unresolved exact identities remain BLOCKED even when an invariant passes. The five paired tree operations are covered by tree-transformations.json in the pinned inventory. They do not establish initial values.
