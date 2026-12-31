from screen import *
import sys

from geometry import hits,surface_gap
def contact(x,patch,candidates):
    a=x[t[patch]]
    b=x[t[candidates]]
    lo=a.min(1);hi=a.max(1)
    low=b.min(1);high=b.max(1)
    i,j=np.where(np.all((lo[:,None]<=high)&(hi[:,None]>=low),axis=2))
    i,j=patch[i],candidates[j]
    mask=((i<j)|~np.isin(j,patch))&~(t[i,:,None]==t[j,None,:]).any((1,2))
    i,j=i[mask],j[mask]
    cross=hits(x[t[i]],x[t[j]])[1]|hits(x[t[j]],x[t[i]])[1]
    return set(zip(i[cross],j[cross]))
test=np.load('trial100.npy')
patch=np.flatnonzero(np.any((w[:,1]-test[:,1]>1e-7)[t],axis=1))
shell=np.flatnonzero(np.isin(np.round(p[:,1],3),[1407,1417,1424,1432])[t].all(1))
candidates=np.flatnonzero((w[t].sum(2)>.999).all(1)&(p[t][:,:,1]>1390).any(1)&(p[t][:,:,2]>-35).any(1)&(abs(p[t][:,:,0]+6)<75).any(1))
print('patch',len(patch),'shell',len(shell),'potential',len(candidates))
assert not np.any(np.isin(patch,shell))
def positions(weights,f):
    return np.einsum('kij,vkj->vi',m[f],weights[:,:,None]*np.c_[p,np.ones(len(p))][:,None,:])
rows=[]
base=strain(points(q,slice(None))).max(0)
for name,weights in [('original',w),('con25',q),('trial30',np.load('trial30.npy')),('trial100',test)]:
    changed=np.flatnonzero(w[:,1]-weights[:,1]>1e-7)
    count=0
    stats=[]
    pos=points(weights,slice(None))
    s=strain(pos)
    ff=np.searchsorted(active,t[focus[t].any(1)])
    def normal(q):return np.cross(q[:,ff[:,1]]-q[:,ff[:,0]],q[:,ff[:,2]]-q[:,ff[:,0]])
    neg=np.sum((normal(pos)*normal(p[active][None])).sum(2)<0)
    screen=proj(pos[1140])
    mask=(p[active,2]>25)&(np.abs(p[active,0]+6)<40)&(p[active,1]<1480)
    j=np.flatnonzero(mask)[np.argmax(screen[mask,1])]
    delta=s.max(0)-base

    cross=0
    gap=[]
    for frame in [0,49,145,268,285,289,354]:
        pts=positions(weights,frame*4)
        pairs=contact(pts,patch,candidates)
        count+=len(pairs)
        if pairs:print('hits',name,frame,len(pairs))
        stats.append(dict(frame=frame,crossings=len(pairs)))
        gap.append(surface_gap(pts[t[patch]],pts[t[shell]])[0])
    print(name,'cross',count,'gaps',np.round(gap,1),'affected',len(changed),'duplicates',np.count_nonzero(np.isin(idx,changed)))
    rows.append(dict(name=name,changed=len(changed),records=int(np.count_nonzero(np.isin(idx,changed))),peakPct=float(s.max()),p95Pct=float(np.percentile(s.max(0),95)),maxRisePct=float(delta.max()),opposed=int(neg),lowest=int(first[active[j]]),screenY=float(screen[j,1]),neckWeight=float(weights[active[j],1]),shellMM=float(min(gap)),checks=stats,poses=[dict(frame=i/4,peakPct=float(s[i].max())) for i in range(len(s))]))
Path('trace.json').write_text(json.dumps(rows,separators=(',',':')))
