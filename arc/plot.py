from pathlib import Path
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

root = Path(__file__).parent
data = json.loads((root / "samples.mjs").read_text(encoding="utf8").split("default ", 1)[1])
rows = [r for r in data["rows"] if 265.4375 <= r[0] <= 266.0625]
frames = [r[0] for r in rows]
figure, (motion, contacts) = plt.subplots(
    2, 1, figsize=(10, 5), sharex=True, layout="constrained",
    gridspec_kw={"height_ratios": [2, 1]})
motion.set_title("Right foot bend during the fold", loc="left", weight="bold")
motion.plot(frames, [r[1] for r in rows], color="#227167", label="Local Y")
motion.plot(frames, [r[2] for r in rows], color="#31517f", label="Local Z")
motion.axhline(0, color="#adb5ba", linewidth=.7)
motion.set_ylabel("Midpoint offset (mm)")
motion.legend(loc="lower right", frameon=False, ncols=2)
for i, label in [(13, "Straight taper"), (12, "Curved foot")]:
    hits = [r[0] for r in rows if r[i]]
    contacts.scatter(hits, [label] * len(hits), marker="|", color="#a93422", s=130)
contacts.set_xlabel("Frame at 24 fps")
contacts.set_ylim(-.6, 1.6)
contacts.set_xlim(frames[0], frames[-1])
contacts.set_xticks([265.5, 265.625, 265.75, 265.875, 266])
contacts.set_xticklabels(["265.5", "265.625", "265.75", "265.875", "266"])
for ax in (motion, contacts):
    ax.spines[["top", "right"]].set_visible(False)
    ax.grid(axis="x", alpha=.18)
figure.savefig(root / "arc.png", dpi=160)
