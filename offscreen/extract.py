"""Export timing measurements without local viewer assets or profiles."""
from pathlib import Path
import sys,json
rows=json.loads(Path(sys.argv[1]).read_bytes())
data=dict(build=rows[0]['build'],chrome=rows[0]['chrome'],resolution=[1920,1080],runs=[])
for row in rows:
    trial=row['trial']
    base=trial['key']['issued']
    elapsed=lambda t:round(t-base,3)
    def stamp(frame):
        return [frame['id'],frame['phase'],round(frame['frame'],5),elapsed(frame['drawStart']),elapsed(frame['drawEnd']),frame['triangles']]
    data['runs'].append(dict(readyMS=round(trial['readyMS'],2),trusted=trial['key']['trusted'],
        handledMS=elapsed(trial['key']['handled']),firstRAFms=elapsed(trial['firstRAF']),
        hudMS=elapsed(trial['hudMS']),ackMS=elapsed(trial['ackMS']),playLabel=trial['playLabel'],
        overlay=row['overlay'],endFrame=row['final']['frame'],playing=row['final']['playing'],
        callbacks=[[round(x[0],3),round(x[1],5)] for x in trial['callbacks']],
        submissions=[stamp(f) for f in trial['frames']]))
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
