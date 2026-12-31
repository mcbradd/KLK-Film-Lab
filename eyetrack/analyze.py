from pathlib import Path
import ast,json,hashlib,os
import numpy as np
p=Path(os.environ['FILM_ROOT'])/'.dcc/movie/r09/eyes.py'
assert hashlib.sha256(p.read_bytes()).hexdigest()=='ec1b5284a13e91c667db236d8dd088b3f033b2309880a555ba0d53c42d179861'
tree=ast.parse(p.read_text('utf-8-sig'))
cues=next(ast.literal_eval(s.value) for s in tree.body if isinstance(s,ast.Assign) and getattr(s.targets[0],'id',None)=='CUES')
def target(f):
 a,b=next((a,b) for a,b in zip(cues,cues[1:]) if a[0]<=f<=b[0])
 t=(f-a[0])/(b[0]-a[0]);t=t*t*(3-2*t)
 x,y,c=[a[i]+t*(b[i]-a[i]) for i in (1,2,3)]
 return np.array([[x+c,y,.391*(x+c)-.07*y],[x-c,y,-.275*(x-c)-.07*y]])
data=json.loads(Path('movement.json').read_text())
f=np.arange(2881)/8
assert np.array_equal([r[0] for r in data['rows'][:2881]],f)
obs=np.array([r[1:] for r in data['rows'][:2881]])
pred=np.array([target(t) for t in f])
keyed=np.array([target(int(t))*(1-t%1)+target(int(np.ceil(t)))*(t%1) for t in f])
actual=obs[:,:,:3]
norm=lambda v:np.linalg.norm(v,axis=-1)

cubic=json.loads(Path('cubic.json').read_text())
assert data['counts']==cubic['counts']==[635,546] and data['hashes']==cubic['hashes']
assert np.array_equal([r[0] for r in cubic['rows'][:2881]],f)
v=np.array([r[1:] for r in cubic['rows'][:2881]])
candidate=v[:,:,:3]
round6=lambda x:round(float(x),7)
# Store error magnitudes and displacement steps only, excluding the source keys.
series=[]
for i,t in enumerate(f):
 series.append([t]+[round6(k) for k in [
  norm(actual[i]-pred[i]).max(),norm(candidate[i]-pred[i]).max(),norm(candidate[i]-actual[i]).max(),
  norm(actual[i]-keyed[i]).max(),norm(actual[i]-actual[max(0,i-1)]).max(),norm(candidate[i]-candidate[max(0,i-1)]).max(),
  np.abs((actual[i,0,0]-actual[i,1,0])-(pred[i,0,0]-pred[i,1,0])),
  np.abs((candidate[i,0,0]-candidate[i,1,0])-(pred[i,0,0]-pred[i,1,0]))]])
from channels import actor,out
replays=[]
start=2881
for run in json.loads(Path('trace.json').read_text())['runs']:
 count=len(run['rows'])
 end=start+count
 schedule=np.array([min(360,row[3]) for row in run['rows']])
 expected=np.array([target(t) for t in schedule])
 stats=[]
 for sample in [data,cubic]:
  rows=sample['rows'][start:end]
  assert np.array_equal([r[0] for r in rows],schedule)
  error=norm(np.array([r[1:] for r in rows])[:,:,:3]-expected).max(axis=1)
  stats.append([round6(error.max()),int((error>.1).sum()),round6(schedule[error.argmax()])])
 replays.append([count,*stats])
 start=end
assert start==len(data['rows'])==len(cubic['rows'])
result=dict(counts=data['counts'],sourceKeys=len(cues),byteChange=len(out)-len(actor),rows=series,replays=replays)
Path('samples.mjs').write_text('export default '+json.dumps(result,separators=(',',':'))+'\n','utf8')
