# KLK Film Lab

[Play with the 3D scenes](https://mcbradd.github.io/KLK-Film-Lab/) · [Search the research appendix](https://mcbradd.github.io/KLK-Film-Lab/appendix.html) · [Inspect the measured mount](https://mcbradd.github.io/KLK-Film-Lab/mechanism/) · [Orbit the original trail prototype](https://mcbradd.github.io/KLK-Film-Lab/tubes/)

Turn the mechanical wings and switch off the copper light. Restore the edges with the slider, then try a different angle. Nine interactive examples cover light, motion, contact, cameras and effects. Drag horizontally or focus the model and use the arrow keys. Space plays or pauses. Home restores the view. Each example starts paused and includes a pair of still comparisons if WebGL 2 is unavailable.

The playground uses original illustrations built in real-time 3D. The film measurements, worker tools, sources and caveats live in the appendix. Earlier study links still open the relevant record. The film master is unchanged. Production approval remains open.

### Design and development

Read the [master plan](plan/03.md), [blind review record](plan/reviews.md), [delivery plan](plan/delivery.md) and [selection record](plan/catalog.md). Editable geometry lives in `scenes/`. Each lesson defines its own camera and updates from normalized time. `studio.js` provides shared lighting and rendering. The scene starts from `lessons.js` and `play.js`.

Run `node catalog.mjs` after changing a study or department list. The catalog keeps the appendix searchable with one request. The individual study files remain the source of truth.

Serve from the repository root with `python -m http.server 8237 --bind 127.0.0.1`. Run the following against the local URL, then repeat the three browser checks against Pages. Use Node 24, Python with Playwright and Pillow, and installed Chrome.

```sh
node checks.mjs
node tests/geometry.mjs
python tests/browser.py http://127.0.0.1:8237/
python verify.py http://127.0.0.1:8237/
python tests/playground.py http://127.0.0.1:8237/ --out proof/local
```

After a visual edit, run `python capture.py http://127.0.0.1:8237/` to regenerate the fallback images from the actual renderer. Inspect both comparisons and the opening pose before publishing. GitHub Pages serves the root of main. Compare the public files with the committed sources and retest the deployed URL.

The bundled Three.js 0.188.0 renderer uses the [MIT license](vendor/LICENSE). It was built from the npm package's `build/three.module.js` with esbuild 0.25.12 using `--bundle --format=esm --minify --legal-comments=none`. [Figtree](vendor/OFL.txt) is embedded in `vendor/font.css`. No film assets or remote model services are required to run the demonstrations.

## Research archive


The opening plot in the appendix compares two full-body cameras over the revision 09 shot. Scrub to inspect the height of the combined looks and active props across three wind strengths.

Choose a department in the search panel to move through related studies in test order. Open Recommendations by department for the current advice and the experiment behind it.

## Reproduce a study

Serve the checkout with `python -m http.server 8105 --bind 127.0.0.1` and open [the local lab](http://127.0.0.1:8105/). The browser runs each module in a worker. Run test computes a simulation on this device. Analyze data reuses captured traces or derived samples. Recorded data opens the baseline. CPU microbenchmarks, browser callback intervals and GPU timer queries measure different things.

Revision 09 captures use `Senketsu-09.html` with SHA-256 `53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a`. For revision 06, use the standalone 06 viewer with SHA-256 `a64607ad457fe4eada6966e177760885f6cc85e5c562a52e72448b29168154e6`. The capture scripts use Python Playwright and Chrome. The lab distributes measurements and original experiments. Re-extracting the film inputs requires the corresponding local source package. Run capture scripts in a separate working copy to preserve the baselines.

## Research paths

- [A twist in satin](https://mcbradd.github.io/KLK-Film-Lab/silktorque/). Follow the sheen after the gust ends and compare the [peak turn at seven points](https://mcbradd.github.io/KLK-Film-Lab/appendix.html#silktorque).
- [When the fabric folds](https://mcbradd.github.io/KLK-Film-Lab/foldpair/). Keep both roots fixed and send a crease beneath two loose locks. Compare the saved paths with the new motion and see the [clearance measurements](https://mcbradd.github.io/KLK-Film-Lab/appendix.html#foldpair).
- [When the sleeve rises](https://mcbradd.github.io/KLK-Film-Lab/sleevehair/). Raise the sleeve and compare the saved hair motion with a new simulation that accounts for the sleeve. Check the measured overlap in the [appendix](https://mcbradd.github.io/KLK-Film-Lab/appendix.html#sleevehair).
- [Watch what happens after the stop](https://mcbradd.github.io/KLK-Film-Lab/inertia/). Freeze the rail at frame 12 and follow the hem or the hair tips. Change damping and compare the swing with a rigid copy.

- [Compare the three hinges](https://mcbradd.github.io/KLK-Film-Lab/bindroll/). Tilt the resting axes and see why copying a bend can miss the wrist target.

- [Orbit two arms in 3D](https://mcbradd.github.io/KLK-Film-Lab/reach/) to see how a guess about a hidden wrist can make the elbow snap. Turn to the side and change the depth.

- [Compare crossing pairs](https://mcbradd.github.io/KLK-Film-Lab/pairshift/) as one flap clears and another cuts through. Check the rigid control and try a one-tip revision.

- Compare [held poses](https://mcbradd.github.io/KLK-Film-Lab/#playback) and [continuous motion](https://mcbradd.github.io/KLK-Film-Lab/#orbit). Trace counts cover the local browser and GPU identified in each capture.
- Follow the [clock simulation](https://mcbradd.github.io/KLK-Film-Lab/#sync), [observed seeks](https://mcbradd.github.io/KLK-Film-Lab/#transport) and [patched comparison](https://mcbradd.github.io/KLK-Film-Lab/#clock). Speaker output still needs separate verification.
- Compare [scarf response](https://mcbradd.github.io/KLK-Film-Lab/#strip) and [random access](https://mcbradd.github.io/KLK-Film-Lab/#cache). A pose cache and a simulation checkpoint have different uses.
- Check [image compression](https://mcbradd.github.io/KLK-Film-Lab/#texture) against [the repacked viewer](https://mcbradd.github.io/KLK-Film-Lab/#webp). Keep the original editable source.

X search leads include creator demonstrations, which have separate source and license notes. Performance claims from other projects require a local comparison. No endorsement or integration is implied.

Revision 07 captures use standalone SHA-256 `c7d813567700e48f5ba502e6399a9487f6c8ec4b27846a06ed1a2ed8f0954aef`. Check the [manual orbit](https://mcbradd.github.io/KLK-Film-Lab/#drag) and [moving blade](https://mcbradd.github.io/KLK-Film-Lab/#mount) before carrying over earlier findings.

Run `python verify.py https://mcbradd.github.io/KLK-Film-Lab/` in this checkout with Python Playwright and Chrome to compare the deployed catalog with the local studies, run each worker and exercise the trail demo and phone layout.

Run `node checks.mjs` with Node 24 to execute the study modules, check local source links and chart inputs, and compare deterministic results. Captured timing data stays tied to its recorded build. For a camera revision follow [the edit experiment](https://mcbradd.github.io/KLK-Film-Lab/#edit) and [the tested transfer](https://mcbradd.github.io/KLK-Film-Lab/#lens).

For a smaller revision 07 review copy, run `python delivery/pack07.py ORIGINAL.html NEW.html` in the repository with NumPy and Pillow. The method 4 build is 68,529,115 bytes. See [cross-engine captures](https://mcbradd.github.io/KLK-Film-Lab/#delivery) for the exact comparison and limits.

The [wing study](https://mcbradd.github.io/KLK-Film-Lab/#wings) now uses 0.040 metres. The previous 40-metre cutoff excluded the whole sample. Discard the earlier outer-clearance finding.

To test three changes together, first create the method 4 build above. Then run `python combined/build.py NEW.html TRIAL.html` and `python combined/measure.py ORIGINAL.html TRIAL.html`. This copy adds the warmer rear wing highlight and quarter-frame-tested hair curve. It leaves the original player intact. The [comparison](https://mcbradd.github.io/KLK-Film-Lab/#combined) flags the raised rear view for further work.

### Revision 09 timing and pose tests

Use a disposable checkout. Capture scripts replace local measurements. The static lab runs from the checked-in numeric traces without downloading a film. Set `FILM_ROOT` to the DCC directory and `THREE_VENDOR` as described in [camera reproduction](framing/README.md). Use the inspection HTML produced by that procedure and place the scratch directory outside this repository.

| Study | Procedure |
| --- | --- |
| [Sustained playback](sustain/) | Run `python sustain/measure.py ORIGINAL_HTML INSPECTION_HTML SCRATCH`, then `python sustain/pack.py SCRATCH`. Close other GPU work first. |
| [First play](prime/) | Run `python prime/capture.py ORIGINAL_HTML`. Allow four uninterrupted takes. |
| [Camera and pose](turn/) | From DCC run `python PATH_TO_LAB/turn/measure.py REFERENCE_MP4` with NumPy, SciPy and OpenCV installed. Keep the matching revision 09 MP4 and HTML in DCC. |
| [Wing connector](taper/) | Run `node taper/extract.mjs` against the matching viewer and film source with Three.js r188. |

### Reproduce the Studio and GPU comparisons

Keep generated GLBs, HTML copies and Blender files in a private scratch directory. The following commands use the original revision 09 inputs. The two Studio rigs came from the custom Tripo Studio MCP. The documentation and numeric traces are public. Use a fresh scratch path for each Blender export.

- Run `blender -b --factory-startup --python-exit-code 1 --python neutral/extract.py -- ARMOR_GLB UNIFORM_GLB LEAD_GLB SCRATCH` with Blender 5.2. The script writes an editable weight trial and a 65-joint GLB. Run `python neutral/pixels.py UNIFORM_GLB SCRATCH/uniform-weight-trial.glb` with Pillow and NumPy.
- Set `ORIGINAL_HTML` and `INSPECTION_HTML` to the two pinned viewer files. Run `python gpu09/measure.py --run` followed by `python gpu09/measure.py --run --reverse` on a browser exposing WebGL elapsed queries.
- In a private copy run `python preload/measure.py ORIGINAL_HTML --run --repeats 1` and use the printed working folder for the six-profile comparison. Run `python preload/extract.py SCRATCH/result.json` on the recorded output to regenerate the numeric trace. This test draws before the poster. The earlier first-play test draws after loading.
- For the clock comparison, run `python clocks/measure.py --original ORIGINAL_HTML --inspection INSPECTION_HTML --output SCRATCH/trace.json --run` with the NVIDIA command line tools available. See [clock test settings](clocks/README.md). The observer reads device clocks without adjusting them.
- Run `node arc/extract.mjs` with the same inputs as the taper study to check the curved connector.

### Playback, rig motion and texture checks

Use a private scratch checkout for extraction. The tests below read the same revision 09 inputs as earlier studies. All web workers can run from the published measurements alone.

| Study | Reproduction |
| --- | --- |
| [Poster](poster/) | Run `node poster/state-test.mjs`, then `python poster/measure.py ORIGINAL_HTML --run` in a private copy. Pass the printed folder's result.json to `python poster/extract.py`. |
| [Play during a draw](midplay/) | Run `python midplay/measure.py ORIGINAL_HTML --run` in a scratch copy. The test accepts a key event only if its timestamp falls inside a draw and the handler runs after the draw returns. |
| [Costume cuts](seams09/) and [wrap](wrap/) | In a scratch checkout run `python DIR/capture.py ORIGINAL_HTML PRIVATE_DIRECTORY` for each study. Use separate directories outside the checkout for viewer copies and images. |
| [In-scene BC7](scenebc/) | Set PRIVATE_WORK to an empty scratch directory, BC7_CAPTURE to the raw blocks from blocks/capture.py, ORIGINAL_HTML and LEAD_GLB to the revision 09 inputs. Run build.py then `measure.py --run` in a scratch checkout. Compare PRIVATE_WORK/result.json with scenebc/trace.json. |
| [Startup](stalls/) and [deferred diagnostics](delayed/) | Run each check.mjs with Node to verify instrumentation before measuring the private viewer. |
| [Opening frames](continuity/) | Use measure.py with the reference, delay and buffer modes, then stagger/measure.py. Give extract.py the run directories in the documented order. |
| [Foot contact](grounding/) | Run extract.mjs with the sole study’s inputs. Recompute the sampled gaps and speed in the study worker. |
| [Camera exposure](wearvis/), [static transfer](finalarm/) and [crossing length](deptharm/) | Separate visible edges from hidden surfaces. Compare the six-vertex weight edit with the original across 497 poses. |
| [Offline rendering](offarm/) | Reproduce a one-frame surface and shadow position comparison, then check a pair of 720p OpenGL renders. Patches apply to a scratch copy. |
| [Forced Final](guardarm/) | A guarded key narrows the interval before frame 298. A viewer check clears the weights at earlier poses, including after a backward seek. |
| [Camera push](travel/), [star tracks](stability/) and [sky anchor](skyfix/) | Separate the actor pose and camera, check patch stability against the source, then compare projected star counts and browser captures. |
| [Held-out face](midface/), [chin drivers](jaw/) and [weights](chinfit/) | Check Mid after fitting the endpoint cameras. Compare the local chin with the full surrounding edge set and reopen the weight trial. |
| [Try the controls](touchfix/) · [Gesture recovery](gesture/) · [Isolated taps](tapstudy/) | Compare short scrubs and immediate Play taps on a phone. |
| [Fine scrub study](precision/) · [Touch traces](precision/browser.json) | Compare direct, stepped and smooth controls on a 300-pixel rail. Run `python precision/browser.py <site-root>` to check the recorded gestures. |
| [Reset failure](touchqa/) · [Revised viewer](recovery/) | Compare the camera at frame 302 and check the audio clock after a canceled pinch. |
| [Swept clearance](layerseek/test.mjs) · [Independent check](layerseek/crosscheck.py) | Compare crossings, endpoint misses and unresolved windows after fractional seeks. Run `python layerseek/crosscheck.py` with NumPy. |
| [Shoulder clearance](hairfollow/) · [Baked motion](hairfollow/result.json) | Compare whole-lock clearance with a tip check. Use the fast lift to test motion between keys. |
| [Neck shading](neck-sanity/test.mjs) · [Control results](neck-sanity/result.json) | Compare endpoint and mapped normal differences on a synthetic seam. |
| [Hair opening](hairmark/) · [Visibility](hairpose/) · [Repair](haircap/) · [Integrated check](hairfinal/) | Follow a dark spot from first-hit geometry to a two-triangle repair under real lighting. |
| [Combined cut](assembly/) · [Orbit and resume](joinplay/) · [Integrated neck](joinview/) | Compare four edits in one viewer, then measure camera continuity and the remaining seam in build B. |
| [Head profiles](headcheck/) · [Jaw normals](chinlight/) · [Throat](throat/) | Compare matched profiles and isolate the effect of lighting on the jaw. |
| [Texture trial](texseam/) · [Neck correction](neckjoin/) · [Render check](neckview/) | Compare color and normal repairs from below. |
| [Wider jaw fit](chinshape/) and [render check](chinproof/) | Reuse the original weight inputs and compare two wider trials. Inspect the extended trial at low elevation and from both sides. |
| [Chin render](chinview/) | Use the constrained actor export in the viewer. Repeat the frame 268 comparison with shadows disabled. |
| [Moving wave](wavemotion/) | Match the held edge masks to the stencil setting, then measure callback gaps with and without a stencil buffer. |
| [Shockwave studio](pulse/) and [coverage](wave/) | Orbit a generated test beacon and compare equal-budget meshes. Run python tests/pulse.py with the site URL for controls and mobile tests. Add --ray on localhost to compare GPU depth against CPU ray intersections. |
| [Silhouette](waveseat/), [rendered rings](wavefilm/) and [rear fade](wavefade/) | Compare projected actor depth, actual RGB changes and candidate opacity masks separately. The studio uses a different subject and keeps the rings illuminated. |
| [Silhouette stencil](waveguard/) | Compare three captured views at the flash peak. The beacon demo isolates the stencil and keeps its own fixed colors. |
| [Lamp clipping](heartturn/) | Inspect the encoded RGB ceiling at eight angles and four held poses. |
| [Rear lighting](heart/) | Hold the same pose in the browser before and after removing the camera attenuation from the point light alone. |
| [Pupil pixels](island/) and [heart light](surround/) | Compare perspective eye masks against the orbit map, then sample the stationary nova lamp independently through a full turn. |
| [Orbit map](eyeview/), [fringe masks](fringe/) and [glance playback](eyetime/) | Run the lid extractor in a private working directory, then run grid.py there. Compare visible pupil fractions, first-hit material tests and callback-tagged browser captures separately. |
| [Gaze cues](eyetrack/) and [browser comparison](glance/) | Compare linear and cubic exports at eighth frames and four captured schedules, then repeat the camera and portrait captures. |
| [Lid coverage](lids/), [fringe](sight/) and [contact](seamblink/) | Trace both pupils against the lids and full portrait. Check first-hit colors and measure lid intersections separately. |
| [Insert masks](iris/) and [pigment boundary](blinkfit/) | Compare the rendered mask with the authored color boundary at full closure. |
| [Baked playback](bakeview/) | Use the 33-key GLB in a private copy of the original viewer. Compare the camera, close-up and orbit views, then measure warm playback around the switch. |
| [Browser close-up](affview/) and [morph export](bakearm/) | Compare held views, then inspect sparse morph targets and the Three.js CPU round trip. |
| [Fold correction](arcfix/) | Reproduce two local fits in the Final look and scrub 513 samples. The two-frame trial has no effect beyond the tested interval. |
| [Elbow motion](worn/) and [skinning](skin09/) | Compare body and combined mesh strain in the original r09 viewer. Separately measure displacement at 11 poses under a different skinning method. |
| [Deep bend](bend/), [visibility](exposed/) and [between frames](pose/) | Stress-test the alternate Tripo armor with transferred motion. See pose/README.md to reproduce both corrective fits. These meshes differ from the viewer. |
| [Joint loops](topology/) | Compare two original OBJ exports with rigged GLBs. Trace the loops and check edge strain at 361 poses per rig. L and R denote elbows. |
| [Transformation cuts](blind/) | Project the actor across 32 views. Compare the switch with the following sixteenth of a frame. No effects or depth ordering. |
| [Woven phase](loomphase/) · [Pixel comparisons](loomphase/result.json) | Compare three shader clock paths across 96 synthetic strip poses. |
| [Fast spins](spinclock/) · [Rotation samples](spinclock/result.json) | Compare shortest-arc interpolation with adaptive subdivision during two synthetic turns. |
| [Eyelid precision](lidprecision/) · [Measured areas](lidprecision/result.json) | Compare a coarse position grid with selective extra precision on an animated synthetic strip. Check the remaining error on the wider band. |
| [Strand rounding](strandfit/) | Switch between Angle and Joint at frame 8.625 to see how a smaller tip error can introduce contact along the strand. Run `python strandfit/browser.py` to repeat the study and check the controls locally. |
| [Strand coverage](coverage2026/) | Compare thin strands over a blinking eye. Choose Missed pixel to see where the filter leaves a gap. Run `python coverage2026/browser.py <site-root>/coverage2026/` to repeat the WebGL measurements. |
| [Clip boundaries](clipjoin/) · [Seek samples](clipjoin/result.json) | Scrub a packed ribbon across a cut. Run `python clipjoin/browser.py <site-root>` for the two-buffer worker test. |
| [Fractional resume](rafresume/) · [Callback samples](rafresume/browser.json) | Compare signed and clamped elapsed time, then run `python rafresume/browser.py <site-root>` to verify the browser controls. |
| [Full movie after early input](start/) | Run three pairs of 1080p trials. Compare gaps through frame 360 after a short or full warmup. |
| [Early Play](early/) | Measure a trusted Space press in fresh profiles. Input timing, callback coverage and the first changed image answer different questions. |
| [Reopen and reimport](reopen/) | Compare the editable mesh with its exported GLB. Scrub 257 clearance measurements around the closest approach. See study.json for the pinned input workflow. |
| [Neck correction](neck/) and [full playback](fullprime/) | Use the rigfit inputs for the neck trial. Run fullprime/measure.py against the original viewer. The ring variant is a separate fixture. |
| [Ignition](ignition/) and [ring pixels](glow/) | Use the glove inputs plus MOTION_JSON, then run ignition/measure.py. Set IGNITION_TRACE to its trace.json, ORIGINAL_HTML to the original viewer, PRIVATE_WORK outside the checkout. Run glow/build.py and glow/measure.py --run. |
| [Playback](handoff/), [opening](spark/) and [later pose](later/) | Pass PRIVATE_WORK/trial.html from the ring build to each measure.py in a private scratch checkout. Playback uses muted Chrome. |
| [Presentation](feedback/) | Run measure.py with the private viewer, first using --mode reference --run --repeats 1, then --mode buffer --run --repeats 2. Pass the two output folders to extract.py. |
| [Tripo neck fit](rigfit/) | Use the transfer09 inputs, then run measure.py and verify.py as described in the study. Keep Blender verification inputs outside the checkout. |
| [Footprint](mark/README.md) and [clock correction](slew/) | The footprint guide covers the private build. Clock replay uses a copy of the silent timestamp trace. |
| [Glove pull](pull/) | Set R06_ZIP, R09_GLB and FILM_JS to the pinned archive, Lead GLB and viewer source. Run measure.py using NumPy and SciPy. |
| [Portrait](shared/) | In a private folder run edit.py on the original r09 Blender scene. Reopen Trial.blend and run cast.py with CAST_DIRECTORY pointing to the original three GLBs. |
| [Visibility](size/) and [soles](sole/) | Use the sleeve setup for each extract.mjs. The sole study also loads the original stage and motion. |
| [Buffered response](response/) | Run reference/measure.py and measure.py in separate private scratch copies with the r09 viewer. Give extract.py the two run folders in that order. |
| [Audio clock](timestamps/) | Run capture.py in a scratch checkout. The device panel uses the same estimator on a silent graph and keeps results in the current tab. |
| [Moving ribbons](tempo/), [open strips](filaments/) and [waist](waist/) | Use the costume cut command below in separate private scratch folders. The tempo study uses a 60° orbit, while the others use held cameras. |
| [Worker](offscreen/) | Run `python offscreen/measure.py ORIGINAL_HTML --run --repeats 3` in a disposable private copy. Give the resulting private result.json to extract.py to produce the public timing trace. |
| [Housing](housing/) and [perspective](perspective/) | Use the sleeve setup for housing/extract.mjs. Set MOTION_JSON to the local camera track before running perspective/measure.py with the Blender setup below. |
| [Pivot](pivot/) and [outline](profile/) | Use the sleeve setup for pivot/extract.mjs and the falloff setup for profile/measure.py. The outline test uses orthographic projections at frame 33. |
| [Sleeve](sleeve/) | Set FILM_ROOT to DCC and THREE_VENDOR to the studies directory containing realtime and lab. Run `node sleeve/extract.mjs` in a scratch checkout. The interactive section uses the sampled collar lengths. |
| [Surface falloff](falloff/) | Run measure.py and verify.py separately in Blender 5.2 on the unmodified revision 09 master in a scratch workspace. |
| [Wing](route09/) and [nape](nape/) | Inspect extract.mjs and measure.py for geometry inputs. Public workers use only the measured samples. |
| [Rig transfer](transfer09/) | Set STUDIO_DIRECTORY to the folder with the pinned armor as 0.glb, uniform as 1.glb and corrected blend and GLB in revision2. Set LEAD_GLB and MESHOPT_LIBRARY to the matching Lead.glb and Blender 5.2 meshoptimizer library. Run `python transfer09/measure.py` then launch the matching blend with Blender in background mode using `--python transfer09/verify.py`. The measurement checks original file hashes, including the editable trial. A fresh Blender save will differ. |
| [Hair guides](guides/) | Use the taper study environment and run `node guides/extract.mjs`. |
| [Viewer allocations](resident/) | Run `python resident/measure.py ORIGINAL_HTML LEAD_GLB`. The observer tracks 2D WebGL texture calls during a fixed set of poses. |
| [BC7](blocks/) | Run `python blocks/capture.py LEAD_GLB KTX_EXE SCRATCH/capture` with KTX 4.4.2, NumPy and Pillow 13. Extract the Three.js 0.188.0 npm package under SCRATCH/package. Run `python blocks/browser.py SCRATCH` with Playwright and Chrome on a BC7-capable desktop. |

From DCC run `python PATH_TO_LAB/half/measure.py --run` in a private copy of the study. Keep all generated comparison images private.

Use **Analyze data** in the scratch site's appendix to recalculate the results. For fresh timing measurements compare the new values with the published baseline. Exact clock times will vary. The repository checks intentionally verify the committed traces.
