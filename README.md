# KLK Film Lab

[Open the live lab](https://mcbradd.github.io/KLK-Film-Lab/) · [Inspect the wing mount](https://mcbradd.github.io/KLK-Film-Lab/mechanism/) · [Orbit the trail prototype](https://mcbradd.github.io/KLK-Film-Lab/tubes/)

Investigate a 361-frame, 24 fps WebGL transformation shot with three looks and a freely moving camera. Each study includes a decision, its limitations, a next test and links to evidence. The film master is unchanged. Production approval remains open.

Choose a department in the search panel to move through related studies in test order. Open Recommendations by department for the current advice and the experiment behind it.

## Reproduce a study

Serve the checkout with `python -m http.server 8105 --bind 127.0.0.1` and open [the local lab](http://127.0.0.1:8105/). The browser runs each module in a worker. Run test computes a simulation on this device. Analyze data reuses captured traces or derived samples. Recorded data opens the baseline. CPU microbenchmarks, browser callback intervals and GPU timer queries measure different things.

To repeat a film capture, use the matching standalone 06 viewer with SHA-256 `a64607ad457fe4eada6966e177760885f6cc85e5c562a52e72448b29168154e6`. The capture scripts use Python Playwright and Chrome. The lab distributes measurements and original experiments. Re-extracting the film inputs requires the corresponding local source package. Run capture scripts in a separate working copy to preserve the baselines.

## Research paths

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
