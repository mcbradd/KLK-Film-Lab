import os
os.environ['NECK_FINE_SCAN']='1'
from measure import compute, motion, times, root, report, json

rows=[]
for k,f in enumerate(times):
    r=compute(motion(k))['all']
    rows.append(dict(frame=float(f),clearanceMM=r['minMM'],proper=r['proper'],crossings=r['crossings'],pair=r['pair']))
i=min(range(len(rows)),key=lambda k:rows[k]['clearanceMM'])
mins=[r for k,r in enumerate(rows[1:-1],1) if r['clearanceMM']<=min(rows[k-1]['clearanceMM'],rows[k+1]['clearanceMM'])]
print('minima',mins,'neighbors',rows[i-1:i+2], 'frame54',rows[128], 'crossings',sum(r['crossings'] for r in rows))
(root/'fine.json').write_text(json.dumps(dict(source=report['glb'],count=len(rows),minima=mins,rows=rows),indent=2))
