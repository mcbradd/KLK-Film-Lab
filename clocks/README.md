# Viewer order and GPU clocks

Run `python measure.py --original <original.html> --inspection <inspection.html>` to inspect the schedule and file hashes. Add `--run` only when the GPU is available. Use `--output <fresh-path>` and `--temp <directory>` to relocate files. Then run `python summarize.py <trace.json>`.

The three fixed poses cover directed frames 13 and 307 and Fit frame 307. Each viewer opens in a fresh Chrome profile at 1920 × 1080. The shorter warm-up draws six times per pose. The longer warm-up adds 180 draws across the same poses before the first measurement. Every pose gets six balanced four-query blocks. The observer uses a single read-only NVIDIA process for each monitored profile. Unmonitored profiles launch no NVIDIA command.

The summary compares effects-on medians with one condition changed at a time within a viewer. Each paired effect difference uses the mean of two on and two off samples. Clock data are nearest observations within one sampling interval of query submission. They do not identify the instantaneous clock of a draw. The observed clock is a device-wide reading. The experiment does not lock settings, and each cell has one run. Repeat the schedule before inferring causality.
