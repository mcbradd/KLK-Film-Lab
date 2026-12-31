"""Run with the scratch directory from measure.py to repack browser captures."""
from pathlib import Path
import sys,json
root=Path(sys.argv[1])
def read(name):return json.loads((root/(name+'.json')).read_text())
runs=[]
for name in ('original','inspection'):
 for tag in ('','-fit'):
  entry=read(name+tag)
  for p in entry['passes']:
   rows=read(name+tag+'-'+p['name'])
   assert rows[-1][3]==360 and not rows[-1][6]
   if tag:assert all(r[10] for r in rows)
   runs.append(dict(build=name,sha=entry['sha256'],chrome=entry['chrome'],info=entry['info'],mode=(tag[1:]+'-' if tag else '')+p['name'],
    rows=[[round((r[0]-rows[0][0])*1000),round((r[2]-r[1])*1000),round(r[3],4),round(r[4],2),r[7],r[8],r[9]] for r in rows]))
Path(__file__).with_name('trace.json').write_text(json.dumps(runs,separators=(',',':')))
