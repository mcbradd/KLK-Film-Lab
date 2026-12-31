from screen import *
from scipy.optimize import minimize
region=focus&(p[:,2]>2)&(p[:,1]<1464)&(w[:,1]>0)&(w[:,0]>0)
edit=np.flatnonzero(region)
slots=np.searchsorted(active,edit)
frames=np.unique(np.r_[0:1441:40,49*4,268*4,285*4,289*4])
x,y=lookup
base=points(w,frames)
head=np.zeros_like(w)
head[:,0]=1
neck=np.zeros_like(w)
neck[:,1]=1
flow=points(head,frames)-points(neck,frames)
v=np.zeros(len(active))
ref=points(q,slice(None))
def solve(rate,bonus):
    tar=np.clip((p[edit,2]-3)/30,0,1)*np.clip((48-abs(p[edit,0]+6))/24,0,1)
    cap=w[edit,1]*tar
    def cost(delta):
        v[slots]=delta
        change=flow*v[None,:,None]
        e=(base+change)[:,x]-(base+change)[:,y]
        mag=np.linalg.norm(e,axis=2)
        s=mag/length-1
        high=np.maximum(abs(s)-.12,0)
        loss=np.sum(high**4+.08*s**2)+.0004*np.sum(change**2)+bonus*np.sum((delta-cap)**2)
        df=(4*high**3*np.sign(s)+.16*s)/length/mag
        g=e*df[:,:,None]
        grad=np.bincount(x,weights=(g*flow[:,x]).sum((0,2)),minlength=len(v))-np.bincount(y,weights=(g*flow[:,y]).sum((0,2)),minlength=len(v))+.0008*(flow*change).sum((0,2))
        return loss,grad[slots]+2*bonus*(delta-cap)
    def value(z):return cost(z)[0]
    res=minimize(cost,cap*rate,jac=True,method='L-BFGS-B',bounds=[(0,z) for z in cap],options=dict(maxiter=300,ftol=1e-9))
    new=w.copy()
    new[edit,0]+=res.x
    new[edit,1]-=res.x
    return new
def report(label,weights):
    pos=points(weights,slice(None))
    s=strain(pos)
    mask=(p[active,2]>25)&(np.abs(p[active,0]+6)<40)&(p[active,1]<1480)
    screen=proj(pos[1140])
    j=np.flatnonzero(mask)[np.argmax(screen[mask,1])]
    tri=np.searchsorted(active,t[focus[t].any(1)])
    def normal(q):return np.cross(q[:,tri[:,1]]-q[:,tri[:,0]],q[:,tri[:,2]]-q[:,tri[:,0]])
    rest=normal(p[active][None])
    posed=normal(pos)
    neg=np.sum((posed*rest).sum(2)<0)
    print(label,'peak',round(s.max(),1),'p95',round(np.percentile(s.max(0),95),1),'neg',neg,'lowest',first[active[j]],round(screen[j,1],1),'8057',round(screen[np.searchsorted(active,idx[8057]),1],1),'delta',round(np.linalg.norm(pos-ref,axis=2).max(),1),'changed',np.count_nonzero(w[:,1]-weights[:,1]>1e-6))
    print('top',[(first[a[i]],first[b[i]],round(s[:,i].max(),1)) for i in np.argsort(s.max(0))[-4:]])
report('original',w)
report('con25',q)
for bonus in [30,100]:
    new=solve(.7,bonus)
    report(bonus,new)
    np.save('trial'+str(bonus),new)
