"""Extract only clock and playback measurements from the local browser run."""
import json,sys
from pathlib import Path
runs=json.loads(Path(sys.argv[1]).read_bytes())
output=[]
for row in runs:
    t=row['trial']
    event,=t['keys']
    assert event['trusted'] and event['key']==' ' and event['type']=='keydown'
    frames=[v for v in row['callbacks'] if v[2]]
    output.append(dict(index=row['index'],trusted=event['trusted'],key=event['key'],
        drawStart=t['drawStart'],drawEnd=t['drawEnd'],eventMS=event['issued'],
        handlerMS=event['time'],firstSubmitMS=next(s for s in t['renders'] if s['playing'])['now'],
        hostDispatchMS=row['dispatch']['beginEpochMS']-row['origin'],
        steps=[s['frame'] for s in t['steps']],reason=t['reason'],
        overlay=row['overlay'],endFrame=row['final']['frame'],playing=row['final']['playing'],
        callbacks=[[round(v[0],3),round(v[1],5)] for v in frames]))
data=dict(build=runs[0]['build'],chrome=runs[0]['chrome'],resolution=[1920,1080],runs=output)
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
