from baseline import *
from scipy.optimize import minimize
k=source.names.index('mixamorig:LeftForeArm')
joint=rest[k,:3,3]
sel=np.flatnonzero(np.linalg.norm(center-joint,axis=1)<.045)
p=sides[sel]
nodes=np.unique(p)
assert set(ji[nodes][wt[nodes]>0])=={k-1,k}
weights=np.sum(wt*(ji==k),axis=1)
dist=np.linalg.norm(pos-joint,axis=1)
local=np.flatnonzero(dist<.033)
assert set(ji[local][wt[local]>0])=={k-1,k}
act=np.unique(inv[local])
wp=np.zeros(len(u))
wp[inv]=weights
assert np.max(abs(wp[inv[local]]-weights[local]))<1e-9
distU=np.linalg.norm(u-joint,axis=1)
delta=np.zeros(len(u))
bound=np.minimum(.05, .0015/np.maximum(2*distU[act],1e-10))
lo=np.maximum(-bound,-wp[act])
hi=np.minimum(bound,1-wp[act])
q=inv[p]
L=length[sel]
xyz=np.c_[u,np.ones(len(u))]
def evalPose(f):
    m=transforms[f]
    a=xyz@m[k-1].T
    b=xyz@m[k].T
    return a,b-a
def strain(points):
    return np.linalg.norm(points[q[:,0]]-points[q[:,1]],axis=1)/L-1
def summary(x):
    return dict(count=len(x),p95=float(np.percentile(abs(x),95)*100),peak=float(np.max(abs(x))*100))
a,b=evalPose(7)
r=a+wp[:,None]*b
s=strain(r)
mid=wp[q].mean(1)
blend=(a[q[:,0]]-a[q[:,1]])+mid[:,None]*(b[q[:,0]]-b[q[:,1]])
constant=np.linalg.norm(blend,axis=1)/L-1
split=np.bincount(inv)[q].max(1)>1
duplicated=np.array([Counter(map(tuple,np.sort(q,axis=1)))[tuple(sorted(row))]>1 for row in q])
unique=np.unique(np.sort(q,axis=1),axis=0,return_index=True)[1]
high=abs(s)>=.5
groups={'all':np.ones(len(p),bool),'under5mm':L<.005,'over5mm':L>=.005,'over10mm':L>=.01,'splitEndpoint':split,'unsplit':~split,'duplicate':duplicated,'high':high}
base={n:summary(s[m]) for n,m in groups.items()}
base['unique']=summary(s[unique])
base['constantWeight']=summary(constant)
base['highLengthMM']=float(L[high].sum()*1000)
base['highNonSplit']=int((high&~split).sum())
base['highOver5mm']=int((high&(L>=.005)).sum())
print(base)
def objective(x):
    delta[act]=x
    g=np.zeros(len(u))
    loss=0
    for a,b in training:
        points=a+(wp+delta)[:,None]*b
        ab=points[q[:,0]]-points[q[:,1]]
        lengths=np.linalg.norm(ab,axis=1)
        strain=lengths/L-1
        loss+=np.sum(strain**4)
        deriv=4*strain**3/(L*lengths)
        for j,sign in [(0,1),(1,-1)]:
            np.add.at(g,q[:,j],sign*deriv*np.sum(ab*b[q[:,j]],axis=1))
    return loss+10*np.dot(x,x),g[act]+20*x
training=[evalPose(f) for f in [0,7,24,37,70,154,285,360]]
res=minimize(objective,np.zeros(len(act)),jac=True,bounds=list(zip(lo,hi)),method='L-BFGS-B',options=dict(maxiter=100))
assert res.success
delta[act]=res.x
print('fit',res.fun,res.nit,len(act),abs(delta).max())
# Surface and contact probes use all incident faces and all vertices outside the adjustment.
affected=np.flatnonzero(abs(delta[inv])>1e-12)
assert np.all(dist[affected]<.033)
assert not np.any(ji[affected][wt[affected]>0]==k+1)
allFaces=tris[np.isin(tris,affected).any(axis=1)]
F=inv[allFaces]
def cross(x):
    return np.cross(x[F[:,1]]-x[F[:,0]],x[F[:,2]]-x[F[:,0]])
area=np.linalg.norm(cross(u),axis=1)
assert np.all(area>0)
hand=np.flatnonzero(np.any((ji==k+1)&(wt>0),axis=1))
assert not np.intersect1d(hand,affected).size
assert np.all(delta[inv[hand]]==0)
# Count affected surface area across all triangles centered near the elbow.
zone=tris[np.linalg.norm(pos[tris].mean(1)-joint,axis=1)<.045]
def areaOf(points):
    tri=points[inv[zone]]
    return np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)*.5
areaRest=areaOf(u)
area7=areaOf(r)
base['areaMM2']=float(areaRest.sum()*1e6)
base['areaOver50PctMM2']=float(areaRest[abs(area7/areaRest-1)>.5].sum()*1e6)
base['areaOver50PctShare']=float(base['areaOver50PctMM2']/base['areaMM2'])
base['angleDeg']=float(np.degrees(Rotation.from_matrix(transforms[7,k-1,:3,:3].T@transforms[7,k,:3,:3]).magnitude()))
base['handVertices']=len(hand)
rows=[]
for frame in times:
    a,b=evalPose(frame)
    x=a+wp[:,None]*b
    y=x+delta[:,None]*b
    sx,sy=strain(x),strain(y)
    nx,ny=cross(x),cross(y)
    ax,ay=np.linalg.norm(nx,axis=1),np.linalg.norm(ny,axis=1)
    rows.append(dict(frame=int(frame),before=summary(sx),after=summary(sy),
        driftMM=float(np.max(np.linalg.norm(y-x,axis=1))*1000),
        beforeAreaP95=float(np.percentile(abs(ax/area-1),95)*100),
        afterAreaP95=float(np.percentile(abs(ay/area-1),95)*100),
        beforeMinArea=float(np.min(ax/area)),afterMinArea=float(np.min(ay/area)),
        handDriftMM=float(np.max(np.linalg.norm(y[inv[hand]]-x[inv[hand]],axis=1))*1000),
        areaTotalChangePct=float((ay.sum()/ax.sum()-1)*100),
        flipped=int(np.count_nonzero((nx*ny).sum(1)<0))))
print('surface',base['areaMM2'],base['areaOver50PctShare'],base['handVertices'])
print('frame7',rows[7])
print('max',[(n,max(r[n] for r in rows)) for n in ['driftMM','beforeAreaP95','afterAreaP95','flipped']])
print('max strain',[(n,max(r[n]['p95'] for r in rows)) for n in ['before','after']])
print('worse',sum(r['after']['p95']>r['before']['p95'] for r in rows))
out=dict(baseline=base,pose=rows,affected=len(affected),maxWeight=float(abs(delta).max()),faces=len(F),nearestHandMM=float(np.min(dist[np.any((ji==k+1)&(wt>0),axis=1)])*1000))
(root/'weights.json').write_text(json.dumps(out,indent=2))
