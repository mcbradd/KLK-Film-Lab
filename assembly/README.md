# Four changes in one cut

Do the elbow, gaze, jaw and sky edits interfere when combined?

Compare six viewer variants across 16 captures, including the opening image twice. Count pixels changing by more than ten levels in any RGB channel. Compare the sky to the original, then each actor edit to the sky alone. Play each camera mode in original, combined, combined, original order after preparing five poses.

Every changed pixel in the combined view fell within the separate edits at this threshold. All six viewers returned exactly to the opening image. Across four combined runs the longest callback gap was 17.1 ms. The first original run had five gaps over 41.7 ms, including 366.7 ms near frame 154. The other three original runs had none.

These are prepared 1080p Chrome runs on one RTX 4090. Cache state may explain the first stall. Callback intervals cannot establish display timing or a speed gain. The pixel test samples selected views.

Compare the additional neck correction in build B and repeat playback from a cold launch.

## Reproduction

Run `python build.py viewer.html guard.glb gaze.glb seams.glb --controls` using the guardarm, eyetrack and chinlight exports. Use absolute script and input paths. Run match.py, play.py and orbit.py separately with Python, Playwright, Chrome, Pillow and NumPy. Each writes to its own printed folder.

The public replay recalculates the measurements from recorded data. A fresh render requires the original local inputs. Use a new empty working directory for each build.
