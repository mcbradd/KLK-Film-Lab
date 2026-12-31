"""Extract a public trace with timings, resource counts and parity summaries only."""
import json,sys
from pathlib import Path
source=json.loads(Path(sys.argv[1]).read_bytes())
assert not source['errors']
rows=[]
for run in source['runs']:
    trace=run['trace']
    assert trace['parallel'] and trace['timer'] and not trace['disjoint']
    passes={}
    for phase in ('cold','warm'):
        passes[phase]=[[round(s['frame'],5),round(s['gapMS'],3) if s['gapMS'] is not None else None,
            round(s['submitMS'],3),round(s['gpuMS'],5),s['newPrograms']]
            for s in trace['samples'] if s['phase']==phase and 'callbackMS' in s]
    rows.append(dict(mode=run['mode'],readyMS=round(trace['readyMS'],3),
        warmMS=round(trace.get('warmMS',0),3),programs=trace['readyPrograms'],
        textures=trace['readyTextures'],passes=passes,parity=run['parity']))
first=source['runs'][0]
data=dict(build=first['build'],chrome=first['chrome'],renderer=first['info']['renderer'],
    resolution=[first['info']['width'],first['info']['height']],primes=first['trace']['primes'],
    columns=['frame','gapMS','submitMS','gpuMS','newPrograms'],runs=rows)
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
