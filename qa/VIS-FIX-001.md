# VIS-FIX-001 — desktop capture repeatability

Observed in workflow 47975880306, artifact 16130352566. Direct pixel comparison of the original and repeated captures found changes confined to the final raster row in each affected image:

| Question | Image dimensions | Difference bounding box (exclusive end) |
|---|---|---|
| rec-doc2digits | 944 x 371 | (0,370,944,371) |
| rec-doc2even | 944 x 279 | (0,278,944,279) |
| rec-zip8-below-diagonal | 972 x 453 | (0,452,972,453) |

No interior pixels differ. The evidence suggests a capture-boundary or subpixel rasterization effect; the precise browser mechanism is not proven. Capture geometry is recorded for future diagnosis. The entire original element remains captured. No pixel thresholds, masks, or ignored rows are introduced. Strict repeatability and educational release remain separate gates.
