from model import *
assert step in (8,32)
for recipe in ['constrained','outer']:
 delta=np.load(recipe+'.npy')
 rows,_=inspect(delta)
 Path(recipe+str(step)+'.json').write_text(json.dumps(rows,indent=2))
 print(recipe,len(rows),sum(r['added'] for r in rows),sum(r['removed'] for r in rows),sum(r['reversed'] for r in rows))
