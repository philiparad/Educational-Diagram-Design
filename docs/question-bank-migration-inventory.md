# Question bank migration inventory — source baseline

Scope: five production HTML banks in philiparad/philiparad.github.io, main. Counts are literal SVG opening-tag occurrences in fetched source, including JSON-escaped markup and JavaScript templates; they are NOT rendered occurrence counts. No production file changed.

| Bank | Source path | Git blob SHA | SVG source occurrences | Gallery marker |
|---|---|---|---:|---|
| Complexity | computers/complexity/Complexity_Questions_Bank.html | 507f64b572f2f92242bf08679dbd2d520ff73e87 | 1 | 1 |
| Recursion | computers/recursion/Recursion_Bank.html | 54d45704e8b309db952bb2d31c2fce439988dc98 | 90 | observed in sampled JSON-escaped SVG; full count pending |
| Queue | computers/queue/Queue_Questions_Bank.html | ae92e343ff6c637cf09265bc89bcbf51d0b55a1a | 56 | 56 |
| Linked List | computers/LinkedList/Linked_List_Questions_Bank.html | e4240d62b1046b9d88517555f00ead35c8209573 | 2 | 2 |
| Binary Tree | computers/binaryTrees/Binary_Tree_Bank.html | 54adba376a338ea514c6ed910f9677f6ba4a2c54 | 106 | 106 |

Total source occurrences: 255. None of the five inspected sources contains literal edu-diagram or edu-visual opening tags, canvas or img opening tags. This does not exclude generated markup or other graphical representations.

## Migration decisions

- Complexity: preserve existing operation-count table; no replacement just to introduce a runtime.
- Recursion: parse bankData JSON and inventory each question and solution separately; preserve call order and return values, including unsupported recursion algorithms.
- Queue: preserve unanswered trace exercises; do not reveal answers through animation; support multiple queues and empty states before converting.
- Linked List: dynamically generated SVG templates require runtime inventory across filters, question and solution states; shared nodes/converging references require a graph model beyond the linear renderer.
- Binary Tree: parse bankData JSON; preserve sparse left/right relationships, node identity, repeated values, and question/solution boundaries; repeated source SVGs are not automatically duplicates to delete.

## Release gates

For each exact source blob, reconcile stable question IDs, source diagram occurrence IDs, original and candidate semantics, solution visibility, desktop/mobile/A4 evidence and relevant exports. Identify generated and hidden diagrams separately. Preserve valid existing Gallery artwork. Document exceptions. Never overwrite production pins with V2 alpha. A source count or Gallery marker is not independent visual certification. Build migration candidates on a separate branch only; publication remains blocked.
