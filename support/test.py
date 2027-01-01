import json, math
from pathlib import Path

def trial(spacing):
    # Units are mm. Equal 450 mm links, hips 180 mm apart.
    x = [235*math.sin(math.pi*i/96) for i in range(193)]
    height = [865 + 18*math.cos(math.pi*i/48) for i in range(193)]
    offsets = [[p + side*(spacing/2-90) for side in (-1,1)] for p in x]
    reach = 890
    limit = [min(h, math.sqrt(reach**2-max(map(abs,d))**2)) for h,d in zip(height,offsets)]
    # A symmetric distance penalty anticipates upcoming reach limits.
    smooth = [min(v+0.09*(j-i)**2 for j,v in enumerate(limit)) for i in range(len(limit))]
    # A symmetric moving average can exceed the cap. Subtract its largest excess.
    filtered = [sum(limit[min(192,max(0,i+k))] for k in range(-6,7))/13 for i in range(193)]
    bias = max(a-b for a,b in zip(filtered,limit))
    safe = [v-bias for v in filtered]
    result = {}
    for name, y in [('clamp',height),('cap',limit),('anticipate',smooth),('average',filtered),('biased',safe)]:
        slip, lift, bends = [], [], []
        for h, pair in zip(y, offsets):
            for d in pair:
                length = math.hypot(h,d)
                scale = min(1, reach/length)
                slip.append(abs(d)*(1-scale))
                lift.append(h*(1-scale))
                bends.append(math.degrees(2*math.acos(min(length,reach)/900)))
        result[name] = dict(
            slip_mm=max(slip),lift_mm=max(lift),min_bend_deg=min(bends),
            peak_drop_mm=max(a-b for a,b in zip(height,y)),
            peak_step_mm=max(abs(a-b) for a,b in zip(y,y[1:])),
            peak_second_difference_mm=max(abs(a-2*b+c) for a,b,c in zip(y,y[1:],y[2:])),
            lateral_travel_mm=max(x)-min(x))
    return result

if __name__ == '__main__':
    output = {str(s):trial(s) for s in (420,720,1000)}
    for case in output.values():
        assert case['biased']['lift_mm'] < 1e-8
        assert case['anticipate']['slip_mm'] < 1e-8
    expected = json.loads(Path(__file__).with_name('result.json').read_text())
    for width, methods in output.items():
        for name, values in methods.items():
            for key, value in values.items():
                assert abs(value - expected[width][name][key]) <= 5.01e-7, (width, name, key)
    print('Independent Python sweep agrees to six decimal places.')
