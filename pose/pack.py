from pathlib import Path
import json,sys,numpy,scipy
root=Path('.')
runs={}
for recipe in ['constrained','outer']:
 for step in [1,8,32]:
  key=recipe+str(step)
  if step==1 and recipe=='outer':
   continue
  rows=json.loads(Path((recipe if step==1 else key)+'.json').read_text())
  runs[key]=[{k:r[k] for k in ['frame','pairs','added','removed','remaining','reversed']}|dict(before=r['before']['p95'],after=r['after']['p95'],hand=r['after']['handMM'],normalDelta=r['after']['negative']-r['before']['negative']) for r in rows]
runs['outer1']=[r for r in runs['outer8'] if r['frame']%1==0]
(root/'samples.mjs').write_text('export default '+json.dumps(runs,separators=(',',':'))+'\n')
print(sys.version.split()[0],numpy.__version__,scipy.__version__)
