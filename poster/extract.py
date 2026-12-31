"""Keep measured callbacks, submissions and poster parity. No images or browser profiles."""
import json,sys
from pathlib import Path
source=json.loads(Path(sys.argv[1]).read_bytes())
assert not source['errors']
rows=[]
for run in source['runs']:
    trial=run['trial']
    callbacks=[r for r in run['callbacks'] if r[2]]
    renders=[r for r in trial['renders'] if r['playing']]
    assert len(callbacks)==len(renders)
    assert all(min(360,a[1])==b['frame'] for a,b in zip(callbacks,renders))
    output=dict(mode=run['mode'],interrupted=run['interruption'],readyMS=trial['readyMS'],
        prepMS=trial['finished']-trial['started'],steps=trial['steps'],
        reason=trial.get('reason'),posterParity=run['posterParity'],
        lastFrame=run['callbacks'][-1][1],playing=run['callbacks'][-1][2],
        trace=[[round(a[0],3),round(a[1],5),round(b['submitMS'],3)] for a,b in zip(callbacks,renders)])
    if run['mode']=='idle':
        output['firstRenderMS']=renders[0]['now']-trial['playMS']
    if run['interruption']:
        event=trial['keys'][0]
        output['inputDelayMS']=event['time']-event['issued']
        output['pressToRenderMS']=renders[0]['now']-event['issued']
        output['key']=event['key']
    rows.append(output)
first=source['runs'][0]
data=dict(build=source['build'],chrome=first['chrome'],renderer=first['info']['renderer'],
    resolution=[first['info']['width'],first['info']['height']],columns=['callbackMS','frame','submitMS'],runs=rows)
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
