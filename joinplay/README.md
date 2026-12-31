# Pause, turn and resume

Can you hold a frame, look all the way around and keep that angle when playback resumes?

In build B, seek to eight desktop poses and three poses in each touch layout. Drag four quarter turns and choose an angled view. Resume with Space, pause after at least two frames and check again after 80 ms. Separately play the full directed and orbit passes at 1920 × 1080.

All 14 holds stayed on frame. Playback preserved the chosen yaw, pitch and zoom in every case. The largest difference from the requested quarter turns was 1.846° in portrait. Across two prepared plays the longest callback interval was 17 ms.

Touch uses Chrome emulation at 390 × 844 and 844 × 390. The camera can still follow the actor. Space controls playback in this trial. The two desktop runs used one RTX 4090.

Test pinch cancellation, timeline input and returning to the directed camera on a phone.

## Reproduction

Run `python build.py viewer.html guard.glb gaze.glb join.glb` with absolute paths and the neckjoin export replacing the last assembly input. Run inspect_view.py and motion.py from the new working directory with Chrome and Python Playwright.

The public replay recalculates the measurements from recorded data. A fresh render requires the original local inputs. Use a new empty working directory for each build.
