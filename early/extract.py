"""Export callback and pixel distances only. Pass the private run directory."""
from pathlib import Path
import json,sys
from PIL import Image
import numpy as np
root=Path(sys.argv[1])
def crop(path):
    with Image.open(path) as image:
        assert image.size==(960,540)
        return np.asarray(image,dtype=np.float32)[90:440,130:830]
reference=crop(root/'reference/0.jpg')
data=json.loads((root/'trace.json').read_bytes())
for i,run in enumerate(data['runs']):
    del run['epoch']
    images=[]
    for path in sorted((root/f'images-{i}').glob('*.jpg')):
        time=float(path.stem[5:])
        image=crop(path)
        diff=float(np.abs(image-reference).mean())
        images.append([time,round(diff,4)])
    run['images']=images
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':')))
