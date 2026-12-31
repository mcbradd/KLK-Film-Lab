from PIL import Image,ImageDraw
from pathlib import Path
import json,numpy as np
rows=[]
for mode in ['clay','rake']:
 for kind,angles in [('face',[0,-45,45,-90,90]),('shoulders',[0,-90,90,180])]:
    panel=Image.new('RGB',(len(angles)*320,4*343),(28,28,29))
    draw=ImageDraw.Draw(panel)
    for i,label in enumerate(['Start','Mid','Final','Shared']):
     for j,yaw in enumerate(angles):
      img=Image.open(f'views/{label}-{mode}-{kind}-{yaw}.png').convert('RGBA')
      a=np.array(img)
      mask=a[:,:,3]>127
      vals=a[mask,:3].mean(1)
      rows.append(dict(look=label,mode=mode,kind=kind,yaw=yaw,coverage=float(mask.mean()),median=float(np.median(vals)),p95=float(np.percentile(vals,95))))
      small=img.resize((320,320))
      panel.paste(small,(320*j,343*i+23),small)
      draw.text((320*j+6,343*i+5),f'{label} {yaw:+d}',fill='white')
    panel.save(f'{kind}-{mode}.png')
    panel.resize((len(angles)*180,772)).save(f'{kind}-{mode}-preview.png')
Path('render.json').write_text(json.dumps(rows,indent=2))
print(len(rows),min(x['coverage'] for x in rows),max(x['coverage'] for x in rows))
