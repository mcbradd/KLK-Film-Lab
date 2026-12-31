from affine import *
from segments import segments,metrics
output={}
original=[segments(v) for v in x]
ff=tri[active]
norm0=cross(x,ff)
hand=[i for i,weights in enumerate(d['weights']) if any('LeftHand' in bones[j] for j,v in weights if v>0)]
assert hand and not set(hand).intersection(region)
for key in ['protected','revised']:
 u=np.load(key+'.npy')
 y=warp(u)
 b=strain(y)
 c=(unit(cross(y,ff))*unit(norm0)).sum(2)
 area=np.linalg.norm(cross(y,ff),axis=2)/np.linalg.norm(norm0,axis=2)
 opposed=(normal(y,ff)<0)&(ref>=0)
 rows=[]
 for t in range(len(x)):
  a0,b0=original[t],segments(y[t])
  rows.append([298+t/256,metrics(a0)['totalMM'],metrics(b0)['totalMM'],len(b0.keys()-a0.keys()),len(a0.keys()-b0.keys()),float(c[t].min()),float(area[t].min()),float(area[t].max()),float(np.percentile(s[t],95)),float(np.percentile(b[t],95)),float(s[t,visible].max()),float(b[t,visible].max()),float(np.linalg.norm(y[t]-x[t],axis=1).max()),int(opposed[t].sum()),float(np.linalg.norm(y[t,hand]-x[t,hand],axis=1).max()),float((b[t,visible]-s[t,visible]).max())])
 print(key,'agreement with original run',np.array_equal(np.array(rows)[:,:13],np.array(json.load(open(key+'.json')))) if Path(key+'.json').exists() else 'new run')
 output[key]=rows
Path('samples.mjs').write_text('export default '+json.dumps(output,separators=(',',':'))+'\n','utf8')
