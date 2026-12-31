# Play after a fast turn

Can the first tap start the film and a short drag move just four frames?

In the complete viewer drag 96 CSS pixels and tap Play after a requested wait of 0, 90, 160 or 320 ms. Check the angle, film clock and number of clicks after 550 ms, then pause. From frame 298 drag directly to 302, 294, 280 and both ends. Repeat in both orientations with and without the input change.

First taps worked in 2 of 8 original trials and all 8 revised trials. Successful taps fired once, kept the angle and paused on the next tap. The original reached 6 of 10 slider targets. The revision reached all 10. Cancel, exit and out-and-back gestures stayed inactive. Enter and mouse clicks still worked.

These are Chrome touch simulations. The revision handles Play on a cancelable touch release and calls the button programmatically. It maps touch positions to the existing slider. Other buttons retain native behavior in this trial. The public diagram demonstrates these controls with a silent clock.

Check immediate Reset after a short scrub, inspect the audio clock and compare physical phone behavior.

## Reproduction

Run `python build.py review.html` then `python measure.py review.html` with absolute paths to these scripts and the joinplay build. Requires Python Playwright and Chrome. The trace records the trusted status of each click. Revised touch clicks are programmatic.

The public replay recalculates the measurements from recorded data. A fresh render requires the original local inputs. Use a new empty working directory for each build.
