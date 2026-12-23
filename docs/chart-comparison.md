# Checking diagnosis and treatment drawings

Run `npm run test:charts` first. The fast suite checks the diagnosis rules, shape layers, and SVG order across both arches. It tries short action histories before longer ones so an error includes a small example to reproduce. These checks can catch a disconnected bridge or missing support without an image. Passing them gives no pixel-level guarantee.

## Browser comparison

1. Run `npm ci` on Node 22 or newer. Use an installed Edge on Windows or Chrome elsewhere. Set `CHART_BROWSER` to `chrome` or `msedge` to choose.
2. From this folder's repository root, run `npm run compare:charts`. The script builds the actual React chart with the project's CSS in memory. It renders synthetic examples in a fresh offline browser and requires no API, clinic login or running server.
3. Open `.chart-report/index.html`. Select a case and step, then a tooth number. Each frame has a stable id such as `arches-06`. The JSON file beside the report contains the affected teeth and measurements for automation.
4. Add matching, de-identified PNGs under `.chart-references/<id>.png` and rerun. A missing reference is listed as unverified. Compare the first step where the result changes, including the previous step when available. For a strict gate, `npm run compare:charts -- --strict` exits nonzero if any reference is missing or any RGB error remains.

### Preparing a reference

Use an authorized synthetic case with matching actions in the reference planner. Start with an empty test plan for each scene. The exact order, tooth lists, and actions are in `tools/charts/scenes.tsx`. Capture the diagram after each step without a selection or hover. Record the source version and capture date privately. For the mixed bridge example use the initial findings in `src/test/fixtures/imported-bridge-chart.ts`.

Use only the drawing area. Exclude labels, number circles, patient information and pricing. Each arch has 16 equal cells in chart order. Use the spacing between consecutive number centers as the cell width. Crop from half a cell before the first center to half a cell after the last. Take two cell heights per arch, leaving about 0.06 cell of white space beyond the biting edge. Keep the root tips and connector gaps. Normalize each complete arch to 672 × 84 pixels. Place the upper strip above the lower strip, giving one opaque 672 × 168 PNG on white. Never individually resize or realign teeth. Reject clipped or overlapping captures. The two local directories are ignored by Git and excluded from production.

### Reading the result

The report compares the two arches as rendered, including spaces between adjacent teeth. Each position is a 42 × 84 pixel region. Mean absolute RGB difference is computed over all channels, including small antialiasing differences. The overlay highlights pixels whose largest channel difference exceeds 35. That cutoff affects only the overlay and changed-pixel count. A difference can reflect scale, capture quality, color or geometry. Review the image before changing the drawing. A matching empty position gives no evidence about the shape of a restored tooth.

After reviewing the comparison, run `npm run compare:charts -- --record` to store the current per-tooth errors in `.chart-references/baseline.json`. This replaces the local baseline. Use `npm run compare:charts -- --check` after changes. It fails if a recorded image changes or goes missing, or any recorded position has greater mean error. Keep browser and operating system versions consistent for this check. New references enter the baseline only when you record again. Neither mode treats missing images as matches.

To extend coverage, add a stable scene id and ordered actions to `scenes.tsx`. Reuse a selection across the arch for independent single-tooth actions. For interacting teeth, keep natural roots, absent teeth, and implants separate. Use new ids when inputs change so earlier captures cannot silently become references for different actions. Keep one small regression test for any confirmed discrepancy.

### Replaying layered restorations

Open a step directly with a fragment such as `index.html#supports-07/16`. The last number is the FDI position to enlarge. A scene with `setup` first replays the preceding actions without emitting duplicate frames. Read the setup as well as the numbered actions when capturing a matching chart.

| Scene | What to inspect |
| --- | --- |
| `supports-07` and `supports-08` | Posts under crowns, two implant abutments and the two links removed by standalone crowns. |
| `matrix-09` | Adding a diagnosis post under an existing bridge keeps the bridge on 15 and 35. |
| `overlay-10` and `overlay-13` | A treatment post replaces the unit. Separately selected bridges stop at 25 and start again at 26. |
| `layered-15` | A crown on 47 detaches it from 48. Check that the fixture is still visible. |
| `renewal-01` through `renewal-22` | Start another empty plan on the final matrix diagnosis. Compare removal, temporary units, extractions, replacement implants, an overdenture, and post preparation after a crown. |

Each planned bridge selection has an identifier saved on its per-tooth items. The visual engine uses shared membership for overlapping spans. Older plans without identifiers can only infer groups from consecutive items of one type within a visit. A single legacy run can represent multiple original selections.

### Remaining 48 reference steps

Use a test patient and capture the whole chart after each selection, including removals. Keep the same crop, scale and row spacing for the entire series. Compare with the previous release and the current working copy against the same references before updating the baseline.

| Steps | What to inspect |
| --- | --- |
| `replacement-01` to `06` | Implant cap, abutment, temporary bridge and definitive bridge on 14–16. |
| `midline-01` to `07` | Missing units with and without a recorded preparation. Remove the bridge and inspect each support. |
| `central-01` to `08` | Implant and tooth supports across the midline, with separate temporary and permanent replacements. |
| `dentures-01` to `06` | Split and remove a partial denture before drawing replacement implants and a bridge. |
| `layers-01` to `09` | Stack caries, treated canals, posts and crowns, then extract and rebuild on implants. |
| `canals-01` to `04` | Compare planned canals, posts and crowns with existing work on the same teeth. |
| `surfaces-01` to `04` | Amalgam on M/D, caries on posterior O and composite on L/B. A general filling follows the marked faces. |
| `arches-02` to `05` | Follow the supports and separate bridge spans between the original first and last frames. |

A full set of references covers the scripted steps only. Use `npm run compare:charts -- --strict` to check pixel equality independently of the per-tooth regression check.
