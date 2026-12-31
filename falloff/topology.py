from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from geometry import *
from collections import defaultdict
import heapq
head=objects[0]
verts=np.array([v.co[:] for v in head.data.vertices])
world=verts@np.array(head.matrix_world)[:3,:3].T
adj=defaultdict(list)
vmap=defaultdict(list)
for i,p in enumerate(verts):vmap[tuple(np.round(p,6))].append(i)
for e in head.data.edges:
 i,j=e.vertices
 d=np.linalg.norm(world[i]-world[j])*1000
 adj[i].append((j,d));adj[j].append((i,d))
for nodes in vmap.values():
 if len(nodes)>1:
  for i in nodes:
   adj[i].extend((j,0) for j in nodes if i!=j)
dist=np.full(len(verts),np.inf)
queue=[(0,6562)]
while queue:
 d,i=heapq.heappop(queue)
 if d>=dist[i]:continue
 dist[i]=d
 for j,l in adj[i]:
  if d+l<dist[j]:heapq.heappush(queue,(d+l,j))
if __name__=='__main__':
 print('component',sum(np.isfinite(dist)),[(r,sum(dist<=r)) for r in (2,3,5,7,10,15,20,30,50,75)])
 for i in np.argsort(dist)[:30]:
  print(i,round(dist[i],3),groups[0][i],len(adj[i]),np.round(world[i],5))
