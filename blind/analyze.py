from pathlib import Path
from PIL import Image
import os
import numpy as np,json
root=Path(os.environ['CUT_WORK']).resolve()
frames=root/'frames'
receipt=json.loads((frames/'receipt.json').read_text())
assert len(receipt['cases'])==36 and not receipt['errors']
rows=[]
for f in (101,155,298):
    for i,v in enumerate(['directed','rear157','rear135']):
        images={name:Image.open(frames/f'{f}-{v}-{name}.png').convert('RGB') for name in ['before','at','after','repeat']}
        pixels={name:np.asarray(im).astype(np.int16) for name,im in images.items()}
        row={'cut':f,'view':v}
        for name,a,b in [('switch','before','at'),('motion','at','after'),('repeat','at','repeat')]:
            d=np.abs(pixels[a]-pixels[b])
            peak=d.max(axis=2)
            row[name]={'mean':round(float(d.mean()),5),'over12':int((peak>12).sum()),
                       'over32':int((peak>32).sum()),'peak':int(peak.max())}
        rows.append(row)
        print(f,v,*[(k,row[k]['over12'],row[k]['over32']) for k in ['switch','motion','repeat']])

evidence=dict(rows=rows,source=receipt['source'],captures=len(receipt['cases']),width=images['at'].width,height=images['at'].height)
(Path(__file__).parent/'rendered.mjs').write_text('export default '+json.dumps(evidence,separators=(',',':'))+'\n')
